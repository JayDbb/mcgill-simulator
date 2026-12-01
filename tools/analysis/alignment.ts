/**
 * DATA-002.5: horizontal registration of OSM footprints against HRDEM surface minus terrain.
 * Implements data/reports/alignment-method.md, which was committed before the first run.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { campusBounds, ORIGIN } from "../../src/core/coords.ts";
import { closestOnSegment, groupRings, pointInRings } from "../../src/core/geometry2d.ts";
import { normalize, type OsmElement, type Overrides } from "../pipeline/normalize.ts";
import { PATHS } from "../pipeline/paths.ts";
import { readExtract } from "../pipeline/terrain/extract.ts";
import { toSource } from "../pipeline/terrain/projection.ts";
import type { RasterWindow } from "../pipeline/terrain/raster.ts";
import { SURFACE_RULES, toWindowRings } from "../pipeline/terrain/surface.ts";
import { readSurface } from "../pipeline/terrain/surfaceExtract.ts";

export const RULES = {
  threshold: SURFACE_RULES.minHeight as number,
  band: 5,
  minArea: 100,
  margin: 20,
  search: 10,
  coarse: 0.5,
  fine: 0.1,
  minRegionBuildings: 30,
  minRegions: 3,
  minRegionShare: 0.5,
  injections: [[4.3, -2.7], [-5.4, 2.2]] as [number, number][],
  perBuildingMinArea: 400,
};

/** Elevated indicator per pixel: 1, 0 or NaN when either raster is missing. */
export function elevatedMask(dsm: RasterWindow, dtm: RasterWindow, threshold: number): Float32Array {
  const bad = (w: RasterWindow, v: number): boolean => !Number.isFinite(v) || v === w.noData;
  return Float32Array.from(dtm.data, (ground, i) => {
    const top = dsm.data[i]!;
    return bad(dsm, top) || bad(dtm, ground) ? NaN : top - ground >= threshold ? 1 : 0;
  });
}

/** Footprint rings in window metres: x east, y south of the upper-left corner. */
export interface Footprint {
  id: string;
  rings: number[][];
}

/** [x, y, inside] triples, in window metres. */
export type Samples = Float64Array;

function bbox(rings: number[][]): [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) {
      x0 = Math.min(x0, ring[i]!);
      x1 = Math.max(x1, ring[i]!);
      y0 = Math.min(y0, ring[i + 1]!);
      y1 = Math.max(y1, ring[i + 1]!);
    }
  }
  return [x0, y0, x1, y1];
}

function outlineDistance(x: number, y: number, rings: number[][]): number {
  let best = Infinity;
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const c = closestOnSegment(x, y, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
      best = Math.min(best, Math.hypot(x - c.x, y - c.z));
    }
  }
  return best;
}

/** Deterministic value in [0, 1) for a lattice cell: a 32-bit integer mix. */
export function jitter(c: number, r: number, axis: 0 | 1): number {
  let h = Math.imul(c, 0x27d4eb2d) ^ Math.imul(r, 0x165667b1) ^ (axis ? 0x5bd1e995 : 0);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

export function sampleFootprint(target: Footprint, all: readonly Footprint[], band: number): Samples {
  const [x0, y0, x1, y1] = bbox(target.rings);
  const near = all.filter((other) => {
    if (other.id === target.id) return false;
    const [a0, b0, a1, b1] = bbox(other.rings);
    return a1 >= x0 - band && a0 <= x1 + band && b1 >= y0 - band && b0 <= y1 + band;
  });
  const out: number[] = [];
  for (let r = Math.floor(y0 - band) - 1; r <= Math.ceil(y1 + band); r++) {
    for (let c = Math.floor(x0 - band) - 1; c <= Math.ceil(x1 + band); c++) {
      // One point per 1 m cell, jittered so that sample phases cover the whole pixel.
      // With every point at the same phase, bilinear reads would lock the peak to whole metres.
      const x = c + jitter(c, r, 0);
      const y = r + jitter(c, r, 1);
      const inside = pointInRings(x, y, target.rings);
      if (outlineDistance(x, y, target.rings) > band) continue;
      if (!inside && near.some((o) => pointInRings(x, y, o.rings))) continue;
      out.push(x, y, inside ? 1 : 0);
    }
  }
  return Float64Array.from(out);
}

/** Pooled score at a trial offset, with east and north in raster grid metres. */
export function score(
  mask: Float32Array, cols: number, rows: number, group: readonly Samples[], east: number, north: number,
): number {
  let inSum = 0, inCount = 0, outSum = 0, outCount = 0;
  for (const points of group) {
    for (let k = 0; k < points.length; k += 3) {
      // Raster rows grow southward, so moving north subtracts.
      const px = points[k]! + east - 0.5;
      const py = points[k + 1]! - north - 0.5;
      const c = Math.floor(px);
      const r = Math.floor(py);
      if (c < 0 || r < 0 || c + 1 >= cols || r + 1 >= rows) continue;
      const fx = px - c;
      const fy = py - r;
      const i = r * cols + c;
      const value =
        (mask[i]! * (1 - fx) + mask[i + 1]! * fx) * (1 - fy) + (mask[i + cols]! * (1 - fx) + mask[i + cols + 1]! * fx) * fy;
      if (Number.isNaN(value)) continue;
      if (points[k + 2]) {
        inSum += value;
        inCount++;
      } else {
        outSum += value;
        outCount++;
      }
    }
  }
  return inCount && outCount ? inSum / inCount - outSum / outCount : NaN;
}

export interface Estimate {
  east: number;
  north: number;
  best: number;
  atZero: number;
  /** Best coarse offset lies on the search window's edge. */
  onEdge: boolean;
  /** Best score minus the best coarse score 5 m or more away. */
  distinct: number;
}

const tenth = (v: number): number => Math.round(v * 10) / 10 + 0;

export function search(mask: Float32Array, cols: number, rows: number, group: readonly Samples[]): Estimate {
  const at = (east: number, north: number): number => score(mask, cols, rows, group, east, north);
  const better = (s: number, e: number, n: number, b: { s: number; e: number; n: number }): boolean =>
    s > b.s + 1e-12 || (Math.abs(s - b.s) <= 1e-12 && Math.hypot(e, n) < Math.hypot(b.e, b.n));
  const coarse: { s: number; e: number; n: number }[] = [];
  let best = { s: -Infinity, e: 0, n: 0 };
  const steps = Math.round(RULES.search / RULES.coarse);
  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      const e = i * RULES.coarse;
      const n = j * RULES.coarse;
      const s = at(e, n);
      coarse.push({ s, e, n });
      if (better(s, e, n, best)) best = { s, e, n };
    }
  }
  const centre = best;
  const onEdge = Math.max(Math.abs(centre.e), Math.abs(centre.n)) >= RULES.search - 1e-9;
  const around = Math.round(RULES.coarse / RULES.fine);
  for (let i = -around; i <= around; i++) {
    for (let j = -around; j <= around; j++) {
      const e = tenth(centre.e + i * RULES.fine);
      const n = tenth(centre.n + j * RULES.fine);
      const s = at(e, n);
      if (better(s, e, n, best)) best = { s, e, n };
    }
  }
  const far = Math.max(...coarse.filter((c) => Math.hypot(c.e - best.e, c.n - best.n) >= 5).map((c) => c.s));
  return { east: best.e, north: best.n, best: best.s, atZero: at(0, 0), onEdge, distinct: best.s - far };
}

export const shifted = (f: Footprint, east: number, north: number): Footprint => ({
  ...f,
  rings: f.rings.map((ring) => ring.map((v, i) => (i % 2 === 0 ? v + east : v - north))),
});

const ringArea = (ring: ArrayLike<number>): number => {
  let sum = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    sum += ring[i * 2]! * ring[j * 2 + 1]! - ring[j * 2]! * ring[i * 2 + 1]!;
  }
  return Math.abs(sum) / 2;
};

export const footprintArea = (rings: Float32Array[]): number =>
  groupRings(rings).reduce((sum, g) => sum + ringArea(g.outer) - g.holes.reduce((h, r) => h + ringArea(r), 0), 0);

function run(): void {
  const osm = JSON.parse(gunzipSync(readFileSync(PATHS.rawOsm)).toString("utf8")) as { elements: OsmElement[] };
  const overrides = JSON.parse(readFileSync(PATHS.overrides, "utf8")) as Overrides;
  const dtm = readExtract(PATHS.rawTerrain);
  const dsm = readSurface(PATHS.rawSurface).window;
  const { cols, rows } = dtm;
  if ((["cols", "rows", "left", "top", "resX", "resY"] as const).some((k) => dtm[k] !== dsm[k]) || dtm.resX !== 1 || dtm.resY !== 1) {
    throw new Error("DTM and DSM are not on the same 1 m grid");
  }
  const { buildings } = normalize(osm.elements, overrides);
  const bounds = campusBounds();

  const footprints = buildings.map((b) => ({ id: b.id, rings: toWindowRings(b.rings, dtm) }));
  const selected = buildings
    .map((b, i) => ({ b, f: footprints[i]!, area: footprintArea(b.rings) }))
    .filter(({ b, f, area }) => {
      const [x0, y0, x1, y1] = bbox(f.rings);
      const m = RULES.margin;
      return b.solid && area >= RULES.minArea && x0 >= m && y0 >= m && x1 <= cols * dtm.resX - m && y1 <= rows * dtm.resY - m;
    })
    .sort((a, b) => a.b.id.localeCompare(b.b.id));

  const sample = (band: number, all: Footprint[] = footprints): Samples[] => {
    const byId = new Map(all.map((f) => [f.id, f]));
    return selected.map(({ f }) => sampleFootprint(byId.get(f.id)!, all, band));
  };
  const mask = elevatedMask(dsm, dtm, RULES.threshold);
  const samples = sample(RULES.band);
  const est = (group: Samples[], m = mask): Estimate => search(m, cols, rows, group);

  // Grid-to-true rotation at the origin, from the pipeline projection.
  const o = toSource(ORIGIN);
  const up = toSource({ lat: ORIGIN.lat + 0.001, lon: ORIGIN.lon });
  const len = Math.hypot(up.e - o.e, up.n - o.n);
  const north = { e: (up.e - o.e) / len, n: (up.n - o.n) / len };
  const toTrue = (v: { east: number; north: number }) => ({
    east: v.east * north.n - v.north * north.e,
    north: v.east * north.e + v.north * north.n,
  });
  const f1 = (v: number): string => (Math.round(v * 10) / 10 + 0).toFixed(1);
  const f3 = (v: number): string => v.toFixed(3);
  const length = (v: { east: number; north: number }): number => Math.hypot(v.east, v.north);
  const row = (label: string, count: number, e: Estimate): string => {
    const t = toTrue(e);
    return `| ${label} | ${count} | ${f1(e.east)} | ${f1(e.north)} | ${f1(t.east)} | ${f1(t.north)} | ${length(e).toFixed(2)} | ${f3(e.atZero)} | ${f3(e.best)} |`;
  };

  const pooled = est(samples);

  const cellOf = (rings: Float32Array[]): [number, number] => {
    const ring = groupRings(rings)[0]!.outer;
    let x = 0, z = 0;
    for (let i = 0; i < ring.length; i += 2) {
      x += ring[i]!;
      z += ring[i + 1]!;
    }
    const clamp = (v: number): number => Math.max(0, Math.min(2, Math.floor(v * 3)));
    return [
      clamp((x / (ring.length / 2) - bounds.minX) / (bounds.maxX - bounds.minX)),
      clamp((z / (ring.length / 2) - bounds.minZ) / (bounds.maxZ - bounds.minZ)),
    ];
  };
  const cells = selected.map(({ b }) => cellOf(b.rings));
  const regions: { label: string; count: number; estimate: Estimate | null }[] = [];
  for (const [zi, zName] of ["north", "middle", "south"].entries()) {
    for (const [xi, xName] of ["west", "centre", "east"].entries()) {
      const group = samples.filter((_, i) => cells[i]![0] === xi && cells[i]![1] === zi);
      const estimate = group.length >= RULES.minRegionBuildings ? est(group) : null;
      regions.push({ label: `${zName}-${xName}`, count: group.length, estimate });
    }
  }

  const halves = [0, 1].map((h) => est(samples.filter((_, i) => i % 2 === h)));

  const injections = RULES.injections.map(([e, n]) => {
    const moved = est(sample(RULES.band, footprints.map((f) => shifted(f, e, n))));
    const error = Math.hypot(moved.east - (pooled.east - e), moved.north - (pooled.north - n));
    return { e, n, error };
  });

  const variants: [string, Estimate][] = [
    ["threshold 2.0 m", est(samples, elevatedMask(dsm, dtm, 2))],
    ["threshold 4.0 m", est(samples, elevatedMask(dsm, dtm, 4))],
    ["band 3 m", est(sample(3))],
    ["band 8 m", est(sample(8))],
  ];

  const gap = (a: Estimate, b: Estimate): number => Math.hypot(a.east - b.east, a.north - b.north);
  // A hair of tolerance so that a value exactly on a limit is not failed by floating point.
  const within = (v: number, limit: number): boolean => v <= limit + 1e-9;
  const checks = {
    C1: injections.every((i) => within(i.error, 0.3)),
    C2: within(gap(halves[0]!, halves[1]!), 0.5),
    C3: !pooled.onEdge && pooled.distinct >= 0.03,
    C4: variants.every(([, v]) => within(gap(v, pooled), 0.75)),
  };
  const a1 = within(length(pooled), 1.5);
  const largestRegion = Math.max(...regions.map((r) => (r.estimate ? length(r.estimate) : 0)));
  const qualifying = regions.filter((r) => r.estimate);
  const covered = qualifying.reduce((n, r) => n + r.count, 0) / selected.length;
  const regionsUsable =
    qualifying.length >= RULES.minRegions &&
    covered >= RULES.minRegionShare &&
    qualifying.every((r) => !r.estimate!.onEdge && Number.isFinite(r.estimate!.best));
  const a2 = within(largestRegion, 2.5);
  const valid = Object.values(checks).every(Boolean) && regionsUsable;
  const verdict = !valid ? "INCONCLUSIVE" : a1 && a2 ? "PASS" : "FAIL";
  const mark = (ok: boolean): string => (ok ? "pass" : "FAIL");

  const individual = selected
    .map((s, i) => ({ ...s, i }))
    .filter((s) => s.area >= RULES.perBuildingMinArea)
    .map((s) => ({ ...s, estimate: est([samples[s.i]!]) }));
  const interior = individual.filter((s) => !s.estimate.onEdge && Number.isFinite(s.estimate.best));
  const lengths = interior.map((s) => length(s.estimate)).sort((a, b) => a - b);
  const quantile = (p: number): number => lengths[Math.round((lengths.length - 1) * p)]!;
  const outliers = interior.filter((s) => length(s.estimate) > 3).sort((a, b) => length(b.estimate) - length(a.estimate));

  const header =
    "| Group | Buildings | Grid E | Grid N | True E | True N | Length m | Score at 0 | Best score |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|";
  const markdown = `# DATA-002.5 alignment result

Generated by \`node tools/analysis/alignment.ts\`. Do not edit by hand. Method and limits: [alignment-method.md](alignment-method.md), committed before the first run. Interpretation: [alignment-notes.md](alignment-notes.md).

**Result against the limits: ${verdict}. Status of the check: UNVERIFIED**, because the independence of OSM footprint positions from the survey is not established (AGENT.md). Relative registration only. Absolute position and height accuracy remain unverified.

An offset is how far the OSM footprints must move to best match the raster, in metres.

## Pooled and regions

${header}
${row("pooled", selected.length, pooled)}
${regions.map((r) => (r.estimate ? row(r.label, r.count, r.estimate) : `| ${r.label} | ${r.count} | not qualifying | | | | | | |`)).join("\n")}

Inputs (sha256 of the committed files): ${[PATHS.rawOsm, PATHS.rawTerrain, PATHS.rawSurface].map((p) => `${p.slice(p.lastIndexOf("/") + 1)} ${createHash("sha256").update(readFileSync(p)).digest("hex")}`).join("; ")}.

Pooled sample points: ${samples.reduce((n, s) => n + s.length / 3, 0)}. In grid coordinates, true north at the origin has a bearing of ${((Math.atan2(north.e, north.n) * 180) / Math.PI).toFixed(1)} degrees (clockwise from grid north).

## Acceptance

| Limit | Value | Result |
|---|---|---|
| A1 pooled length <= 1.5 m | ${length(pooled).toFixed(2)} m | ${mark(a1)} |
| A2 every qualifying region <= 2.5 m | largest ${largestRegion.toFixed(2)} m | ${mark(a2)} |

Region coverage: ${qualifying.length} qualifying regions holding ${(covered * 100).toFixed(0)}% of selected buildings; usable for A2: ${regionsUsable ? "yes" : "NO"}.

## Validity checks

| Check | Values | Result |
|---|---|---|
| C1 injected offsets recovered within 0.3 m | ${injections.map((i) => `(${i.e}, ${i.n}): error ${i.error.toFixed(2)} m`).join("; ")} | ${mark(checks.C1)} |
| C2 halves differ <= 0.5 m | (${f1(halves[0]!.east)}, ${f1(halves[0]!.north)}) and (${f1(halves[1]!.east)}, ${f1(halves[1]!.north)}): ${gap(halves[0]!, halves[1]!).toFixed(2)} m | ${mark(checks.C2)} |
| C3 distinct interior peak | margin ${f3(pooled.distinct)}, on edge: ${pooled.onEdge} | ${mark(checks.C3)} |
| C4 variants within 0.75 m | ${variants.map(([name, v]) => `${name}: (${f1(v.east)}, ${f1(v.north)}), ${gap(v, pooled).toFixed(2)} m`).join("; ")} | ${mark(checks.C4)} |

## Per building (not gated)

${individual.length} buildings of at least ${RULES.perBuildingMinArea} m2; ${individual.length - interior.length} have no interior peak and are left out. Offset length of the rest: median ${quantile(0.5).toFixed(1)} m, 90th percentile ${quantile(0.9).toFixed(1)} m; ${outliers.length} exceed 3 m. A single building's estimate is weak where neighbours or trees touch it, so an entry below is a prompt to look, not a proven error.

| Building | Grid E | Grid N | Length m | Score at 0 | Best score |
|---|---:|---:|---:|---:|---:|
${outliers.map((s) => `| ${s.b.name ? `${s.b.name} ` : ""}(${s.b.id}) | ${f1(s.estimate.east)} | ${f1(s.estimate.north)} | ${length(s.estimate).toFixed(1)} | ${f3(s.estimate.atZero)} | ${f3(s.estimate.best)} |`).join("\n")}
`;
  writeFileSync(fileURLToPath(new URL("../../data/reports/alignment.md", import.meta.url)), markdown);
  console.log(markdown);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) run();
