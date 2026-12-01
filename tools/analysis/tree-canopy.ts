/**
 * DATA-101.6: samples the HRDEM surface model minus the terrain model at mapped OSM trees,
 * and checks whether the terrain model carries any of the canopy. Descriptive: there is no
 * pass limit, and nothing is compared with a measured tree. Writes data/reports/tree-canopy.md.
 * Offline: reads only committed inputs.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { campusBounds, toLocal } from "../../src/core/coords.ts";
import { closestOnSegment, pointInRings } from "../../src/core/geometry2d.ts";
import { buildPack } from "../pipeline/build.ts";
import type { OsmElement } from "../pipeline/normalize.ts";
import { PATHS } from "../pipeline/paths.ts";
import { PROPS_PATHS } from "../pipeline/props/paths.ts";
import { readExtract } from "../pipeline/terrain/extract.ts";
import { percentile, toWindowRings } from "../pipeline/terrain/surface.ts";
import { readSurface } from "../pipeline/terrain/surfaceExtract.ts";

/** Fixed before the first run. */
const RULES = {
  /** Points inside a building outline or closer than this to one are skipped: roofs would count as canopy. */
  buildingBuffer: 3,
  /** Canopy height at a point is the highest surface-minus-terrain pixel centre within this radius. */
  radius: 2,
  /** At least this high counts as canopy (the same as the lowest roof pixel in surface.ts). */
  canopy: 2,
  /** Control points: this lattice spacing, at least this far from every mapped tree. */
  controlSpacing: 7,
  controlTreeGap: 8,
  /** Offsets tried to see whether canopy is centred on the mapped positions. */
  shifts: [-8, -4, -2, -1, 0, 1, 2, 4, 8],
  /** Terrain bump: mean within `core` of the point, minus a plane fitted to the ring. */
  core: 1.5,
  ringInner: 5,
  ringOuter: 8,
  /** Control points for the bump test have a canopy height below this. */
  openLimit: 0.5,
} as const;

const file = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const { world } = buildPack();
const dtm = readExtract(PATHS.rawTerrain);
const dsm = readSurface(PATHS.rawSurface).window;
if (dsm.cols !== dtm.cols || dsm.rows !== dtm.rows || dsm.left !== dtm.left || dsm.top !== dtm.top) {
  throw new Error("Surface and terrain windows differ");
}
const bounds = campusBounds();

interface TreeElement extends OsmElement { lat?: number; lon?: number }
const trees = (JSON.parse(gunzipSync(readFileSync(PROPS_PATHS.raw)).toString("utf8")) as { elements: TreeElement[] }).elements
  .filter((e) => e.type === "node" && e.tags?.natural === "tree")
  .map((e) => ({ id: `node/${e.id}`, tags: e.tags!, ...toLocal({ lat: e.lat!, lon: e.lon! }) }));

const outlines = world.buildings.map((b) => {
  const xs = b.rings.flatMap((r) => Array.from(r).filter((_, i) => i % 2 === 0));
  const zs = b.rings.flatMap((r) => Array.from(r).filter((_, i) => i % 2 === 1));
  return { rings: b.rings, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as const };
});
function nearBuilding(x: number, z: number): boolean {
  const d = RULES.buildingBuffer;
  return outlines.some(({ rings, box }) => x >= box[0] - d && x <= box[2] + d && z >= box[1] - d && z <= box[3] + d && (
    pointInRings(x, z, rings) || rings.some((ring) => {
      const n = ring.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
        if (Math.hypot(x - c.x, z - c.z) < d) return true;
      }
      return false;
    })
  ));
}
const usable = (x: number, z: number): boolean =>
  x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ && !nearBuilding(x, z);

/** Pixel centres within `radius` of a point given in window metres (east, south), as offsets from it. */
function pixels(px: number, py: number, radius: number): { index: number; dx: number; dy: number }[] {
  const out: { index: number; dx: number; dy: number }[] = [];
  for (let r = Math.floor((py - radius) / dtm.resY); r <= Math.floor((py + radius) / dtm.resY); r++) {
    for (let c = Math.floor((px - radius) / dtm.resX); c <= Math.floor((px + radius) / dtm.resX); c++) {
      const dx = (c + 0.5) * dtm.resX - px;
      const dy = (r + 0.5) * dtm.resY - py;
      if (c >= 0 && r >= 0 && c < dtm.cols && r < dtm.rows && Math.hypot(dx, dy) <= radius) out.push({ index: r * dtm.cols + c, dx, dy });
    }
  }
  return out;
}
const ground = (i: number): number => (dtm.data[i] === dtm.noData ? NaN : dtm.data[i]!);
const windowPoint = (x: number, z: number): [number, number] => {
  const [px, py] = toWindowRings([Float32Array.of(x, z)], dtm)[0]!;
  return [px!, py!];
};

/** Offsets are in the source raster's axes (EPSG:3979), which are rotated against true north here. */
function canopyAt([px, py]: [number, number], east = 0, south = 0): number | null {
  const values = pixels(px + east, py + south, RULES.radius).map((p) => dsm.data[p.index]! - ground(p.index)).filter(Number.isFinite);
  return values.length ? Math.max(...values) : null;
}

function bumpAt([px, py]: [number, number]): number | null {
  const core = pixels(px, py, RULES.core).map((p) => ground(p.index)).filter(Number.isFinite);
  const ring = pixels(px, py, RULES.ringOuter)
    .filter((p) => Math.hypot(p.dx, p.dy) >= RULES.ringInner)
    .map((p) => ({ ...p, h: ground(p.index) }))
    .filter((p) => Number.isFinite(p.h));
  if (!core.length || ring.length < 20) return null;
  // Least-squares plane about the ring's own centroid; its value at the point is the expected ground.
  const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;
  const [mx, my, mh] = [mean(ring.map((p) => p.dx)), mean(ring.map((p) => p.dy)), mean(ring.map((p) => p.h))];
  let [xx, xy, yy, xh, yh] = [0, 0, 0, 0, 0];
  for (const p of ring) {
    const [x, y, h] = [p.dx - mx, p.dy - my, p.h - mh];
    xx += x * x; xy += x * y; yy += y * y; xh += x * h; yh += y * h;
  }
  const det = xx * yy - xy * xy;
  const a = (xh * yy - yh * xy) / det;
  const b = (yh * xx - xh * xy) / det;
  return mean(core) - (mh - a * mx - b * my);
}

const sampled = trees.filter((t) => usable(t.x, t.z)).flatMap((t) => {
  const at = windowPoint(t.x, t.z);
  const height = canopyAt(at);
  return height === null ? [] : [{ ...t, at, height, bump: bumpAt(at) }];
});

const cells = new Set(trees.map((t) => `${Math.floor(t.x / RULES.controlTreeGap)},${Math.floor(t.z / RULES.controlTreeGap)}`));
const byCell = new Map<string, typeof trees>([...cells].map((k) => [k, []]));
for (const t of trees) byCell.get(`${Math.floor(t.x / RULES.controlTreeGap)},${Math.floor(t.z / RULES.controlTreeGap)}`)!.push(t);
function nearTree(x: number, z: number): boolean {
  const [i, j] = [Math.floor(x / RULES.controlTreeGap), Math.floor(z / RULES.controlTreeGap)];
  return [-1, 0, 1].some((di) => [-1, 0, 1].some((dj) =>
    (byCell.get(`${i + di},${j + dj}`) ?? []).some((t) => Math.hypot(t.x - x, t.z - z) < RULES.controlTreeGap)));
}
const controls: { height: number; bump: number | null }[] = [];
for (let z = bounds.minZ + RULES.controlSpacing / 2; z < bounds.maxZ; z += RULES.controlSpacing) {
  for (let x = bounds.minX + RULES.controlSpacing / 2; x < bounds.maxX; x += RULES.controlSpacing) {
    if (!usable(x, z) || nearTree(x, z)) continue;
    const at = windowPoint(x, z);
    const height = canopyAt(at);
    if (height !== null) controls.push({ height, bump: bumpAt(at) });
  }
}

const sorted = (values: number[]): number[] => [...values].sort((a, b) => a - b);
const share = (part: number, whole: number): string => `${((100 * part) / whole).toFixed(1)}%`;
const q = (values: number[], p: number, digits = 1): string => percentile(sorted(values), p).toFixed(digits);

const heightRow = (label: string, list: { height: number }[]): string => {
  const all = list.map((s) => s.height);
  const tall = all.filter((h) => h >= RULES.canopy);
  return `| ${label} | ${all.length} | ${share(tall.length, all.length)} | ${q(all, 50)} | ${q(tall, 10)} | ${q(tall, 50)} | ${q(tall, 90)} | ${Math.max(...all).toFixed(1)} |`;
};
const leaf = (value: string | undefined) => sampled.filter((s) => s.tags.leaf_type === value);

const shiftRows = (["east", "south"] as const).map((axis) => `| ${axis} | ${RULES.shifts.map((d) => {
  const values = sampled.map((s) => canopyAt(s.at, axis === "east" ? d : 0, axis === "south" ? d : 0)).filter((v): v is number => v !== null);
  return share(values.filter((v) => v >= RULES.canopy).length, values.length);
}).join(" | ")} |`);

const bumpRow = (label: string, list: { bump: number | null }[]): string => {
  const values = list.map((s) => s.bump).filter((v): v is number => v !== null);
  const size = values.map(Math.abs);
  return `| ${label} | ${values.length} | ${q(values, 50, 3)} | ${q(values, 5, 2)} | ${q(values, 95, 2)} | ${q(size, 50, 3)} | ${share(size.filter((v) => v >= 0.5).length, size.length)} |`;
};
function correlation(pairs: [number, number][]): number {
  const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;
  const [ma, mb] = [mean(pairs.map((p) => p[0])), mean(pairs.map((p) => p[1]))];
  const sum = (fn: (a: number, b: number) => number): number => pairs.reduce((n, [a, b]) => n + fn(a - ma, b - mb), 0);
  return sum((a, b) => a * b) / Math.sqrt(sum((a) => a * a) * sum((_, b) => b * b));
}
const withBump = sampled.filter((s) => s.bump !== null);

const tagged = trees.filter((t) => t.tags.height !== undefined).map((t) => {
  const found = sampled.find((s) => s.id === t.id);
  return `| ${t.id} | ${t.tags.leaf_type ?? ""} | ${t.tags.height} | ${found ? found.height.toFixed(1) : "skipped"} |`;
});

const info = JSON.parse(readFileSync(PROPS_PATHS.rawInfo, "utf8")) as { osmTimestamp: string };
const markdown = `# DATA-101.6 canopy and ground at mapped trees

Generated by \`node tools/analysis/tree-canopy.ts\`. Do not edit by hand. Interpretation: [tree-canopy-notes.md](tree-canopy-notes.md).

**Inputs (committed, offline).** NRCan HRDEM 1 m surface (DSM) and terrain (DTM), the same pixel grid (OGL-Canada-2.0; survey over campus late 2023, see [terrain-sources.md](terrain-sources.md)). Tree positions: OSM \`natural=tree\` nodes as mapped, before the pack moves any (© OpenStreetMap contributors, ODbL; data as of ${info.osmTimestamp}). No datum or time correction. Nothing was compared with a measured tree.

**Canopy height** is the highest DSM minus DTM pixel centre within ${RULES.radius} m of a point. It is whatever stands there: the tree, a neighbour's crown, a pole or a vehicle. Points inside a building or within ${RULES.buildingBuffer} m of an outline are skipped. **Controls** are a ${RULES.controlSpacing} m lattice over the whole box, with the same building rule, at least ${RULES.controlTreeGap} m from every mapped tree. Controls may stand under unmapped trees.

## Canopy height, m

${trees.length} mapped tree nodes; ${sampled.length} sampled. Percentiles 10, 50 and 90 of "canopy only" use points of at least ${RULES.canopy} m.

| Set | Points | At least ${RULES.canopy} m | Median, all | p10 canopy only | p50 canopy only | p90 canopy only | Max |
|---|---:|---:|---:|---:|---:|---:|---:|
${[
  heightRow("Mapped trees", sampled),
  heightRow("tagged broadleaved", leaf("broadleaved")),
  heightRow("tagged needleleaved", leaf("needleleaved")),
  heightRow("no leaf_type", leaf(undefined)),
  heightRow("Controls", controls),
].join("\n")}

Above 30 m, unlikely for a street or campus tree: ${sampled.filter((s) => s.height > 30).length} mapped trees. DSM below DTM by more than 0.1 m anywhere in the window: ${dsm.data.reduce((n, v, i) => n + (v - ground(i) < -0.1 ? 1 : 0), 0)} of ${dsm.data.length} pixels.

## Is the canopy where the trees are mapped?

Share of tree points with at least ${RULES.canopy} m when every position is shifted. Axes are those of the source raster (EPSG:3979), rotated against true north.

| Shift toward, m | ${RULES.shifts.join(" | ")} |
|---|${RULES.shifts.map(() => "---:").join("|")}|
${shiftRows.join("\n")}

## Does the terrain model carry the canopy?

**Bump** is the mean DTM within ${RULES.core} m of a point, minus a plane fitted to the DTM ${RULES.ringInner} to ${RULES.ringOuter} m away. If crowns had leaked into the terrain model, points under high canopy would sit above their surroundings compared with open points.

| Set | Points | Median bump m | p5 m | p95 m | Median abs m | abs >= 0.5 m |
|---|---:|---:|---:|---:|---:|---:|
${[
  bumpRow(`Trees with canopy >= ${RULES.canopy} m`, sampled.filter((s) => s.height >= RULES.canopy)),
  bumpRow(`Trees below ${RULES.canopy} m`, sampled.filter((s) => s.height < RULES.canopy)),
  bumpRow(`Controls below ${RULES.openLimit} m`, controls.filter((c) => c.height < RULES.openLimit)),
].join("\n")}

Correlation between canopy height and bump over ${withBump.length} sampled trees (Pearson): ${correlation(withBump.map((s) => [s.height, s.bump!])).toFixed(3)}.

## Trees with an OSM height tag

| Node | leaf_type | OSM height m | Canopy height here m |
|---|---|---:|---:|
${tagged.join("\n")}
`;
writeFileSync(file("data/reports/tree-canopy.md"), markdown);
console.log(markdown);
