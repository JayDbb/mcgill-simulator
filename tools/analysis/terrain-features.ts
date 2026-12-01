/**
 * DATA-002.6: where the 4 m terrain grid departs from the 1 m terrain model, and which
 * walkways, stairs and mapped walls that touches. Descriptive: there is no pass limit.
 * "Error" is grid minus 1 m model. Neither is compared with the real ground.
 * Writes data/reports/terrain-features.md. Offline.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { campusBounds, toLatLon, toLocal } from "../../src/core/coords.ts";
import { closestOnSegment, pointInRings } from "../../src/core/geometry2d.ts";
import { sampleTerrain } from "../../src/world/terrain.ts";
import type { Building, TerrainGrid } from "../../src/world/types.ts";
import { PLAYER } from "../../src/player/controller.ts";
import { buildPack } from "../pipeline/build.ts";
import { stitchRings, type OsmElement } from "../pipeline/normalize.ts";
import { PATHS } from "../pipeline/paths.ts";
import { readExtract } from "../pipeline/terrain/extract.ts";
import { terrainFromSource } from "../pipeline/terrain/grid.ts";
import { toSource } from "../pipeline/terrain/projection.ts";
import { sampleWindow } from "../pipeline/terrain/raster.ts";
import { readSurface } from "../pipeline/terrain/surfaceExtract.ts";

/** Fixed before the first run. */
const RULES = {
  /** Walkway samples are this far apart, in metres. */
  spacing: 0.5,
  /** A walkway is affected when |error| reaches the player's step height over this length. */
  errorLimit: PLAYER.stepHeight as number,
  runLength: 2,
  /** Samples closer than this to a building outline, or inside one, are skipped: the model is interpolated there. */
  buildingBuffer: 1.5,
  /** Wall-like pixels: model gradient at least this (rise per metre), farther than this from buildings. */
  steepGradient: 1,
  steepBuffer: 3,
  steepMinPixels: 5,
  steepMinRelief: 1,
  /** Wall transects: spacing along the wall and half length across it. */
  transectSpacing: 2,
  transectHalf: 3,
  /** Terrace candidates (fixed before their first run): connected open pixels no steeper than this over 4 m, at least this large. */
  flatGradient: 0.05,
  terraceMinArea: 100,
  /** A pixel side drops (or rises) if the model this far outward is at least this much lower (or higher). */
  edgeReach: 4,
  edgeChange: 1,
  /** A candidate needs at least this many dropping sides, each about 1 m long. */
  terraceMinEdge: 10,
} as const;

const CAMPUS_WAY = 19912449;
const file = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url));

const { world } = buildPack();
const grid = world.terrain;
const source = readExtract(PATHS.rawTerrain);
const bounds = campusBounds();

const surface = readSurface(PATHS.rawSurface).window;

/** Surface model minus terrain model at local coordinates, bilinear. */
function above(x: number, z: number): number | null {
  const { e, n } = toSource(toLatLon({ x, z }));
  const top = sampleWindow(surface, e, n);
  const bare = sampleWindow(source, e, n);
  return top === null || bare === null ? null : top - bare;
}

/** 1 m model height relative to the origin, bilinear, at local coordinates. */
function model(x: number, z: number): number | null {
  const { e, n } = toSource(toLatLon({ x, z }));
  const value = sampleWindow(source, e, n);
  return value === null ? null : value - grid.originElevation!;
}

const readOsm = (path: string): OsmElement[] =>
  (JSON.parse(gunzipSync(readFileSync(path)).toString("utf8")) as { elements: OsmElement[] }).elements;
const barriers = readOsm(file("data/raw/osm-barriers.json.gz"));
const barrierInfo = JSON.parse(readFileSync(file("data/raw/osm-barriers.info.json"), "utf8")) as { osmTimestamp: string };
const tags = new Map([...readOsm(PATHS.rawOsm), ...barriers].map((e) => [`${e.type}/${e.id}`, e.tags ?? {}]));

const flat = (points: { lat: number; lon: number }[]): Float32Array =>
  Float32Array.from(points.flatMap((p) => { const { x, z } = toLocal(p); return [x, z]; }));
const campusElement = barriers.find((e) => e.type === "way" && e.id === CAMPUS_WAY)
  ?? barriers.find((e) => e.type === "relation" && e.tags?.amenity === "university" && /McGill/.test(e.tags.name ?? ""));
if (!campusElement) throw new Error("McGill grounds outline not found");
const campusRings = (campusElement.type === "way"
  ? [campusElement.geometry!]
  : stitchRings((campusElement.members ?? []).map((m) => m.geometry ?? []))!).map(flat);
const onCampus = (x: number, z: number): boolean => pointInRings(x, z, campusRings);

// Spatial index of building outlines.
const CELL = 32;
const index = new Map<string, Building[]>();
for (const building of world.buildings) {
  const xs = building.rings.flatMap((r) => Array.from(r).filter((_, i) => i % 2 === 0));
  const zs = building.rings.flatMap((r) => Array.from(r).filter((_, i) => i % 2 === 1));
  for (let i = Math.floor((Math.min(...xs) - 5) / CELL); i <= Math.floor((Math.max(...xs) + 5) / CELL); i++) {
    for (let j = Math.floor((Math.min(...zs) - 5) / CELL); j <= Math.floor((Math.max(...zs) + 5) / CELL); j++) {
      const k = `${i},${j}`;
      index.set(k, [...(index.get(k) ?? []), building]);
    }
  }
}
function nearBuilding(x: number, z: number, buffer: number): boolean {
  return (index.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []).some((building) => {
    if (pointInRings(x, z, building.rings)) return true;
    return building.rings.some((ring) => {
      const n = ring.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
        if (Math.hypot(x - c.x, z - c.z) < buffer) return true;
      }
      return false;
    });
  });
}

const quantile = (sorted: number[], p: number): number => sorted[Math.round((sorted.length - 1) * p)] ?? NaN;
const f = (v: number, digits = 2): string => (Number.isFinite(v) ? v.toFixed(digits) : "-");
const pct = (v: number): string => `${(v * 100).toFixed(v < 0.01 ? 2 : 1)}%`;

// 1. Open ground on a 1 m lattice, for three grid spacings.
const grids: [string, TerrainGrid][] = [
  ["4 m (pack)", grid],
  ["2 m", terrainFromSource(source, bounds, 2)],
  ["1 m", terrainFromSource(source, bounds, 1)],
];
const lattice: { x: number; z: number; m: number; campus: boolean }[] = [];
for (let z = Math.ceil(bounds.minZ) + 0.25; z < bounds.maxZ; z += 1) {
  for (let x = Math.ceil(bounds.minX) + 0.25; x < bounds.maxX; x += 1) {
    if (nearBuilding(x, z, RULES.buildingBuffer)) continue;
    const m = model(x, z);
    if (m !== null) lattice.push({ x, z, m, campus: onCampus(x, z) });
  }
}
const gridRows = grids.flatMap(([label, g]) =>
  (["McGill grounds", "whole box"] as const).map((area) => {
    const errors = lattice
      .filter((p) => area === "whole box" || p.campus)
      .map((p) => Math.abs(sampleTerrain(g, p.x, p.z) - p.m))
      .sort((a, b) => a - b);
    const over = (limit: number): number => errors.filter((e) => e >= limit).length / errors.length;
    return `| ${label} | ${area} | ${g.cols * g.rows} | ${errors.length} | ${f(quantile(errors, 0.5))} | ${f(quantile(errors, 0.95))} | ${f(quantile(errors, 0.99))} | ${f(errors.at(-1)!)} | ${pct(over(0.25))} | ${pct(over(RULES.errorLimit))} | ${pct(over(1))} |`;
  }),
);

// 2. Broad slope and elevation range on the McGill grounds, from the 1 m model over 4 m.
const campusOpen = lattice.filter((p) => p.campus);
const heights = campusOpen.map((p) => p.m + grid.originElevation!).sort((a, b) => a - b);
const slopes: number[] = [];
for (const p of campusOpen) {
  const [e, w, n, s] = [model(p.x + 2, p.z), model(p.x - 2, p.z), model(p.x, p.z - 2), model(p.x, p.z + 2)];
  if (e !== null && w !== null && n !== null && s !== null) slopes.push(Math.hypot((e - w) / 4, (s - n) / 4));
}
const steeper = (limit: number): string => pct(slopes.filter((v) => v > limit).length / slopes.length);

// 3. Wall-like clusters in the 1 m model.
const key = (i: number, j: number): string => `${i},${j}`;
const steep = new Map<string, { x: number; z: number; m: number }>();
for (const p of lattice) {
  const [e, w, n, s] = [model(p.x + 1, p.z), model(p.x - 1, p.z), model(p.x, p.z - 1), model(p.x, p.z + 1)];
  if (e === null || w === null || n === null || s === null) continue;
  if (Math.hypot((e - w) / 2, (s - n) / 2) < RULES.steepGradient || nearBuilding(p.x, p.z, RULES.steepBuffer)) continue;
  steep.set(key(Math.floor(p.x), Math.floor(p.z)), p);
}
const mappedBarriers = barriers
  .filter((e) => e.type === "way" && (e.tags?.barrier === "retaining_wall" || e.tags?.natural === "cliff" || e.tags?.man_made === "embankment" || e.tags?.barrier === "wall"))
  .map((e) => ({ id: `way/${e.id}`, kind: e.tags!.barrier ?? e.tags!.natural ?? e.tags!.man_made!, points: flat(e.geometry!) }));
function distanceToLine(x: number, z: number, points: Float32Array): number {
  let best = Infinity;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const c = closestOnSegment(x, z, points[i]!, points[i + 1]!, points[i + 2]!, points[i + 3]!);
    best = Math.min(best, Math.hypot(x - c.x, z - c.z));
  }
  return best;
}
const seen = new Set<string>();
const clusters: { x: number; z: number; pixels: number; relief: number; error: number; campus: boolean; mapped: string | null }[] = [];
for (const [start] of steep) {
  if (seen.has(start)) continue;
  const queue = [start];
  seen.add(start);
  const members: { x: number; z: number; m: number }[] = [];
  while (queue.length) {
    const current = queue.pop()!;
    members.push(steep.get(current)!);
    const [i, j] = current.split(",").map(Number) as [number, number];
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const next = key(i + di, j + dj);
        if (steep.has(next) && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
  }
  const values = members.map((p) => p.m);
  const relief = Math.max(...values) - Math.min(...values);
  if (members.length < RULES.steepMinPixels || relief < RULES.steepMinRelief) continue;
  const x = members.reduce((n, p) => n + p.x, 0) / members.length;
  const z = members.reduce((n, p) => n + p.z, 0) / members.length;
  const mapped = mappedBarriers.find((b) => members.some((p) => distanceToLine(p.x, p.z, b.points) <= 3));
  clusters.push({
    x, z, pixels: members.length, relief,
    error: Math.max(...members.map((p) => Math.abs(sampleTerrain(grid, p.x, p.z) - p.m))),
    campus: members.some((p) => onCampus(p.x, p.z)),
    mapped: mapped?.id ?? null,
  });
}
clusters.sort((a, b) => b.relief - a.relief);
const campusClusters = clusters.filter((c) => c.campus);

// 4. Walkways.
interface Sample { x: number; z: number; d: number; m: number | null; g: number }
function walk(points: ArrayLike<number>): Sample[] {
  const out: Sample[] = [];
  let travelled = 0;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const [ax, az, bx, bz] = [points[i]!, points[i + 1]!, points[i + 2]!, points[i + 3]!];
    const length = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(length / RULES.spacing));
    for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
      const x = ax + ((bx - ax) * k) / steps;
      const z = az + ((bz - az) * k) / steps;
      const inside = x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
      const m = inside && !nearBuilding(x, z, RULES.buildingBuffer) ? model(x, z) : null;
      out.push({ x, z, d: travelled + (length * k) / steps, m, g: sampleTerrain(grid, x, z) });
    }
    travelled += length;
  }
  return out;
}
const isStructure = (t: Record<string, string>): boolean => Boolean(t.bridge && t.bridge !== "no") || Number(t.layer ?? 0) !== 0;
let structures = 0;
const walkways = world.ways.flatMap((way) => {
  const t = tags.get(way.id) ?? {};
  if (isStructure(t)) {
    structures++;
    return [];
  }
  const samples = walk(way.points);
  /** Total length and worst error of the affected runs, counting only samples that `counts` accepts. */
  const runs = (counts: (s: Sample) => boolean): { length: number; worst: number } => {
    let total = 0;
    let worst = 0;
    let run: Sample[] = [];
    const close = (): void => {
      const length = run.length ? run.at(-1)!.d - run[0]!.d : 0;
      if (length >= RULES.runLength - 1e-6) {
        total += length;
        worst = Math.max(worst, ...run.map((s) => Math.abs(s.g - s.m!)));
      }
      run = [];
    };
    for (const s of samples) {
      if (s.m !== null && Math.abs(s.g - s.m) >= RULES.errorLimit && counts(s)) run.push(s);
      else close();
    }
    close();
    return { length: total, worst };
  };
  return [{ way, t, samples, box: runs(() => true), grounds: runs((s) => onCampus(s.x, s.z)), campus: samples.some((s) => onCampus(s.x, s.z)), skipped: samples.filter((s) => s.m === null).length / samples.length }];
});
const name = (t: Record<string, string>): string => t.name ?? "";
const affectedOnGrounds = walkways.filter((w) => w.grounds.length > 0).sort((a, b) => b.grounds.worst - a.grounds.worst);
const kinds = (["path", "road", "steps"] as const).flatMap((kind) =>
  (["McGill grounds", "whole box"] as const).map((area) => {
    const all = walkways.filter((w) => w.way.kind === kind && (area === "whole box" || w.campus));
    const measure = (w: (typeof walkways)[number]) => (area === "whole box" ? w.box : w.grounds);
    const hit = all.filter((w) => measure(w).length > 0);
    return `| ${kind} | ${area} | ${all.length} | ${hit.length} | ${f(hit.reduce((n, w) => n + measure(w).length, 0), 0)} |`;
  }),
);

// 5. Stairs on the McGill grounds.
const stairs = walkways
  .filter((w) => w.way.kind === "steps" && w.campus)
  .map((w) => {
    const open = w.samples.filter((s) => s.m !== null);
    const first = open[0];
    const last = open.at(-1);
    const length = w.samples.at(-1)!.d;
    const steepest = (value: (s: Sample) => number): number => {
      let best = NaN;
      for (let i = 0; i < open.length; i++) {
        // The first sample at least 2 m on; a longer gap means samples were skipped in between.
        const far = open.slice(i + 1).find((s) => s.d - open[i]!.d >= 2 - 1e-6);
        if (!far || far.d - open[i]!.d > 2.5) continue;
        const slope = Math.abs(value(far) - value(open[i]!)) / (far.d - open[i]!.d);
        if (!(slope <= best)) best = slope;
      }
      return best;
    };
    return {
      ...w, length, open: open.length / w.samples.length,
      modelRise: first && last ? Math.abs(last.m! - first.m!) : NaN,
      gridRise: first && last ? Math.abs(last.g - first.g) : NaN,
      modelSlope: steepest((s) => s.m!),
      gridSlope: steepest((s) => s.g),
      error: open.length ? Math.max(...open.map((s) => Math.abs(s.g - s.m!))) : NaN,
    };
  })
  .sort((a, b) => (b.error || 0) - (a.error || 0));

// 6. Mapped walls, cliffs and embankments.
const measureLine = (barrier: (typeof mappedBarriers)[number]) => {
  const drops: number[] = [];
  let worst = 0;
  let modelGradient = 0;
  let gridGradient = 0;
  let campus = false;
  const line = walk(barrier.points);
  let next = RULES.transectSpacing / 2;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    if (b.d < next) continue;
    next += RULES.transectSpacing;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (!length) continue;
    const nx = -(b.z - a.z) / length;
    const nz = (b.x - a.x) / length;
    campus ||= onCampus(b.x, b.z);
    const profile: { m: number; g: number }[] = [];
    for (let o = -RULES.transectHalf; o <= RULES.transectHalf + 1e-6; o += 0.5) {
      const x = b.x + nx * o;
      const z = b.z + nz * o;
      const m = nearBuilding(x, z, 0) ? null : model(x, z);
      if (m !== null) profile.push({ m, g: sampleTerrain(grid, x, z) });
    }
    if (profile.length !== RULES.transectHalf * 4 + 1) continue;
    drops.push(Math.abs(profile.at(-1)!.m - profile[0]!.m));
    for (let k = 0; k < profile.length; k++) {
      worst = Math.max(worst, Math.abs(profile[k]!.g - profile[k]!.m));
      if (k >= 2) {
        modelGradient = Math.max(modelGradient, Math.abs(profile[k]!.m - profile[k - 2]!.m));
        gridGradient = Math.max(gridGradient, Math.abs(profile[k]!.g - profile[k - 2]!.g));
      }
    }
  }
  drops.sort((a, b) => a - b);
  campus ||= line.some((s) => onCampus(s.x, s.z));
  return { ...barrier, length: line.at(-1)?.d ?? 0, transects: drops.length, median: quantile(drops, 0.5), max: drops.at(-1) ?? NaN, worst, modelGradient, gridGradient, campus };
};
const walls = mappedBarriers.map(measureLine);
const campusWalls = walls.filter((w) => w.campus).sort((a, b) => (b.max || 0) - (a.max || 0));
const measured = campusWalls.filter((w) => w.transects > 0);

// 7. Fences and guard rails.
const fenceLines = barriers
  .filter((e) => e.type === "way" && (e.tags?.barrier === "fence" || e.tags?.barrier === "guard_rail"))
  .map((e) => ({ id: `way/${e.id}`, kind: e.tags!.barrier!, points: flat(e.geometry!) }));
const campusFences = fenceLines.map(measureLine).filter((w) => w.campus).sort((a, b) => (b.max || 0) - (a.max || 0));
const measuredFences = campusFences.filter((w) => w.transects > 0);
const stepped = (w: (typeof campusFences)[number]): boolean => w.modelGradient >= PLAYER.stepHeight;

/** Walkways (bridge and layer ones excluded) crossing mapped lines in plan, with an intersection on the grounds. */
function crossings(lines: { id: string; points: Float32Array }[]) {
  const found: { line: string; way: string; kind: string }[] = [];
  for (const line of lines) {
    for (const w of walkways) {
      const p = w.way.points;
      let hit = false;
      for (let i = 0; i + 3 < line.points.length && !hit; i += 2) {
        const [ax, az, bx, bz] = [line.points[i]!, line.points[i + 1]!, line.points[i + 2]!, line.points[i + 3]!];
        for (let j = 0; j + 3 < p.length && !hit; j += 2) {
          const [cx, cz, dx, dz] = [p[j]!, p[j + 1]!, p[j + 2]!, p[j + 3]!];
          const det = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
          if (!det) continue;
          const s = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / det;
          const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / det;
          hit = s >= 0 && s <= 1 && u >= 0 && u <= 1 && onCampus(ax + (bx - ax) * s, az + (bz - az) * s);
        }
      }
      if (hit) found.push({ line: line.id, way: w.way.id, kind: w.way.kind });
    }
  }
  return found;
}
const crossingRow = (label: string, list: ReturnType<typeof crossings>): string =>
  `| ${label} | ${list.length} | ${new Set(list.map((c) => c.line)).size} | ${(["path", "road", "steps"] as const).map((k) => list.filter((c) => c.kind === k).length).join(" / ")} |`;
const fenceCrossings = crossings(fenceLines);
const wallCrossings = crossings(mappedBarriers);
const heightTags = (list: { id: string }[]): string => {
  const counts = new Map<string, number>();
  for (const item of list) {
    const value = tags.get(item.id)?.height ?? "none";
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([value, n]) => `${value}: ${n}`).join(", ");
};

// 8. Terrace candidates: level patches of open ground with a falling edge.
const level = new Map<string, { x: number; z: number; m: number }>();
for (const p of lattice) {
  const [e, w, n, s] = [model(p.x + 2, p.z), model(p.x - 2, p.z), model(p.x, p.z - 2), model(p.x, p.z + 2)];
  if (e === null || w === null || n === null || s === null) continue;
  if (Math.hypot((e - w) / 4, (s - n) / 4) <= RULES.flatGradient) level.set(key(Math.floor(p.x), Math.floor(p.z)), p);
}
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const visited = new Set<string>();
const terraces: { x: number; z: number; area: number; low: number; high: number; drop: number; rise: number; walled: number; error: number; covered: number }[] = [];
for (const [start] of level) {
  if (visited.has(start)) continue;
  const ids = [start];
  visited.add(start);
  for (let k = 0; k < ids.length; k++) {
    const [i, j] = ids[k]!.split(",").map(Number) as [number, number];
    for (const [di, dj] of SIDES) {
      const next = key(i + di, j + dj);
      if (level.has(next) && !visited.has(next)) {
        visited.add(next);
        ids.push(next);
      }
    }
  }
  const members = ids.map((id) => level.get(id)!);
  if (members.length < RULES.terraceMinArea || members.filter((p) => onCampus(p.x, p.z)).length * 2 < members.length) continue;
  const inside = new Set(ids);
  const dropping: { x: number; z: number }[] = [];
  let rise = 0;
  let error = 0;
  members.forEach((p, k) => {
    const [i, j] = ids[k]!.split(",").map(Number) as [number, number];
    error = Math.max(error, Math.abs(sampleTerrain(grid, p.x, p.z) - p.m));
    for (const [di, dj] of SIDES) {
      if (inside.has(key(i + di, j + dj))) continue;
      const [x, z] = [p.x + di * RULES.edgeReach, p.z + dj * RULES.edgeReach];
      const out = nearBuilding(x, z, 0) ? null : model(x, z);
      if (out === null) continue;
      if (out - p.m >= RULES.edgeChange) rise++;
      if (p.m - out < RULES.edgeChange) continue;
      dropping.push({ x: p.x + di * 2, z: p.z + dj * 2 });
      // The grid's error across the falling side.
      for (let o = 1; o <= RULES.edgeReach; o++) {
        const h = model(p.x + di * o, p.z + dj * o);
        if (h !== null) error = Math.max(error, Math.abs(sampleTerrain(grid, p.x + di * o, p.z + dj * o) - h));
      }
    }
  });
  if (dropping.length < RULES.terraceMinEdge) continue;
  const values = members.map((p) => p.m + grid.originElevation!).sort((a, b) => a - b);
  const over = members.map((p) => above(p.x, p.z)).filter((v): v is number => v !== null);
  terraces.push({
    x: members.reduce((n, p) => n + p.x, 0) / members.length,
    z: members.reduce((n, p) => n + p.z, 0) / members.length,
    area: members.length, low: values[0]!, high: values.at(-1)!, drop: dropping.length, rise,
    walled: dropping.filter((p) => mappedBarriers.some((b) => distanceToLine(p.x, p.z, b.points) <= 3)).length / dropping.length,
    error, covered: over.filter((v) => v >= 2).length / over.length,
  });
}
terraces.sort((a, b) => b.drop - a.drop);
const benches = terraces.filter((c) => c.rise >= RULES.terraceMinEdge);

// 9. What stands over the mapped stairs, from the surface model.
const stairCover = stairs.map((s) => {
  const values = s.samples.filter((v) => v.m !== null).map((v) => above(v.x, v.z)).filter((v): v is number => v !== null);
  return values.length ? values.filter((v) => v >= 2).length / values.length : null;
}).filter((v): v is number => v !== null);

const where = (x: number, z: number): string => {
  const { lat, lon } = toLatLon({ x, z });
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
};
const middle = (points: ArrayLike<number>): string => {
  const i = Math.floor(points.length / 4) * 2;
  return where(points[i]!, points[i + 1]!);
};

const markdown = `# DATA-002.6 terrain features: 4 m grid against the 1 m model

Generated by \`node tools/analysis/terrain-features.ts\`. Do not edit by hand. Interpretation and recommendations: [terrain-features-notes.md](terrain-features-notes.md).

**Scope.** "Error" is the drawn 4 m grid (\`sampleTerrain\`, the same triangles as collision) minus the committed 1 m NRCan DTM sampled bilinearly. It shows what the grid loses from the model. It does **not** show how well the model matches the real ground, and a 1 m bare-earth raster cannot hold a vertical wall or single risers. Nothing here is verified on site. Points inside buildings or within ${RULES.buildingBuffer} m of an outline are skipped. "McGill grounds" is the inside of OSM way/${CAMPUS_WAY}; McGill land outside that outline is counted only in "whole box". OSM walls and grounds: \`data/raw/osm-barriers.json.gz\`, OSM data as of ${barrierInfo.osmTimestamp}.

## Open ground, error in metres (1 m sample lattice)

| Grid | Area | Grid nodes | Samples | Median abs | p95 | p99 | Max | >= 0.25 | >= ${RULES.errorLimit} | >= 1 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${gridRows.join("\n")}

The 1 m grid still differs from the model because its nodes do not coincide with source pixels and it uses flat triangles.

## Broad slope on the McGill grounds (1 m model, open ground, gradient over 4 m)

- Elevation (CGVD2013, as modelled): ${f(heights[0]!, 1)} to ${f(heights.at(-1)!, 1)} m; middle 90%: ${f(quantile(heights, 0.05), 1)} to ${f(quantile(heights, 0.95), 1)} m.
- Share of samples steeper than 5%: ${steeper(0.05)}; 8%: ${steeper(0.08)}; 20%: ${steeper(0.2)}; 50%: ${steeper(0.5)}; 100%: ${steeper(1)}.

## Wall-like places in the 1 m model

Connected pixels with gradient >= ${RULES.steepGradient} (45 degrees) over 2 m, at least ${RULES.steepBuffer} m from buildings, at least ${RULES.steepMinPixels} pixels and ${RULES.steepMinRelief} m of relief. These may be walls, banks, stair flights, ramps into garages, excavations or processing artefacts; none was checked.

- Whole box: ${clusters.length} clusters. McGill grounds: ${campusClusters.length}, of which ${campusClusters.filter((c) => c.mapped).length} lie within 3 m of a mapped wall, cliff or embankment.

| Centre (lat, lon) | Pixels | Relief m | Worst grid error m | Mapped barrier within 3 m |
|---|---:|---:|---:|---|
${campusClusters.map((c) => `| ${where(c.x, c.z)} | ${c.pixels} | ${f(c.relief, 1)} | ${f(c.error, 1)} | ${c.mapped ?? "none"} |`).join("\n")}

## Walkways

Ways from the pack, sampled every ${RULES.spacing} m. **Affected**: |error| >= ${RULES.errorLimit} m (the player's step height) over at least ${RULES.runLength} m in a row. ${structures} ways tagged as bridge or non-zero layer are left out because the bare-earth model is not their walking surface.

| Kind | Area | Ways | Affected | Affected length m |
|---|---|---:|---:|---:|
${kinds.join("\n")}

### Affected ways on the McGill grounds (length and worst error count only samples inside the outline)

| Way | Kind | Name | Affected m | Worst error m | Middle of way (lat, lon) |
|---|---|---|---:|---:|---|
${affectedOnGrounds.map((w) => `| ${w.way.id} | ${w.way.kind} | ${name(w.t)} | ${f(w.grounds.length, 0)} | ${f(w.grounds.worst, 1)} | ${middle(w.way.points)} |`).join("\n")}

## Mapped stairs on or crossing the McGill grounds

${stairs.length} OSM \`highway=steps\` ways (bridge and layer ones excluded). Rise is end to end over the samples that were not skipped. Slope is the steepest 2 m stretch, as rise per metre. "Open" is the share of samples not skipped.

| Way | Length m | Open | step_count | Model rise m | Grid rise m | Model slope | Grid slope | Worst error m |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
${stairs.map((s) => `| ${s.way.id} | ${f(s.length, 1)} | ${pct(s.open)} | ${s.t.step_count ?? ""} | ${f(s.modelRise, 1)} | ${f(s.gridRise, 1)} | ${f(s.modelSlope)} | ${f(s.gridSlope)} | ${f(s.error, 2)} |`).join("\n")}

## Mapped retaining walls, walls, cliffs and embankments on the McGill grounds

Fences, guard rails and terrace candidates have their own sections below.

Cross sections ${RULES.transectHalf * 2} m long every ${RULES.transectSpacing} m. **Drop** is the model height difference between the two ends (it includes any general slope). **Step** is the largest height change over 1 m. A section touching a building is skipped. ${campusWalls.length} features, ${measured.length} with at least one section; ${measured.filter((w) => w.max >= 1).length} reach a drop of 1 m or more, ${measured.filter((w) => w.modelGradient >= PLAYER.stepHeight && w.gridGradient < PLAYER.stepHeight).length} have a 1 m model step of at least ${PLAYER.stepHeight} m that the grid reduces below it.

| Way | Kind | Length m | Sections | Median drop m | Max drop m | Model step m per 1 m | Grid step m per 1 m | Worst error m |
|---|---|---:|---:|---:|---:|---:|---:|---:|
${measured.map((w) => `| ${w.id} | ${w.kind} | ${f(w.length, 0)} | ${w.transects} | ${f(w.median, 1)} | ${f(w.max, 1)} | ${f(w.modelGradient)} | ${f(w.gridGradient)} | ${f(w.worst, 1)} |`).join("\n")}

## Mapped fences and guard rails on the McGill grounds

${fenceLines.length} in the whole box (${fenceLines.filter((l) => l.kind === "guard_rail").length} guard rails). On or touching the grounds: ${campusFences.length}, whole-way length ${f(campusFences.reduce((n, w) => n + w.length, 0), 0)} m; ${measuredFences.length} have at least one cross section (as for walls). ${measuredFences.filter((w) => w.max >= 1).length} reach a drop of 1 m or more; ${measuredFences.filter(stepped).length} have a model change of at least ${PLAYER.stepHeight} m within 1 m somewhere in their sections, and for ${measuredFences.filter((w) => stepped(w) && w.gridGradient < PLAYER.stepHeight).length} of those the grid reduces it below that. This is a change in the ground within ${RULES.transectHalf} m of the line, not the fence's height. OSM \`height\` tags (m) as value: count. On these fences: ${heightTags(campusFences)}. On the walls above: ${heightTags(campusWalls)}.

Only fences with such a change are listed.

| Way | Kind | Length m | Sections | Median drop m | Max drop m | Model step m per 1 m | Grid step m per 1 m | Worst error m |
|---|---|---:|---:|---:|---:|---:|---:|---:|
${measuredFences.filter(stepped).map((w) => `| ${w.id} | ${w.kind} | ${f(w.length, 0)} | ${w.transects} | ${f(w.median, 1)} | ${f(w.max, 1)} | ${f(w.modelGradient)} | ${f(w.gridGradient)} | ${f(w.worst, 1)} |`).join("\n")}

## Walkways crossing mapped lines

Plan-view intersections on the McGill grounds, one count per pair of line and walkway. Gates and openings are not in the barrier extract (it holds no nodes), so a crossing may be a gap, a gate, a passage over or under, or a mapping fault.

| Lines | Line and walkway pairs | Distinct lines | Pairs by walkway: path / road / steps |
|---|---:|---:|---|
${crossingRow("Fences and guard rails", fenceCrossings)}
${crossingRow("Walls, retaining walls, cliffs", wallCrossings)}

## Terrace candidates on the McGill grounds

No feature in the barrier or campus extract is tagged as a terrace, so these come from the 1 m terrain model alone. **Candidate**: at least ${RULES.terraceMinArea} m2 of connected open pixels no steeper than ${RULES.flatGradient * 100}% over 4 m (at least half inside the grounds), with at least ${RULES.terraceMinEdge} pixel sides where the model ${RULES.edgeReach} m outward is at least ${RULES.edgeChange} m lower. A **bench** also has at least ${RULES.terraceMinEdge} sides rising as much, like a level step in a slope. The test would also pick up sports fields, car parks, roads, landings and processing artefacts: **no candidate is confirmed as a terrace**. It cannot find terraces on roofs or decks, smaller or sloping ones, or parts within ${RULES.buildingBuffer} m of a building.

${terraces.length} candidates (${f(terraces.reduce((n, c) => n + c.area, 0), 0)} m2), of which ${benches.length} are benches. "Walled" is the share of falling sides within 3 m of a mapped wall, cliff or embankment. "Surface 2 m+" is the share of the patch where the surface model is at least 2 m above the terrain (canopy or a structure). "Worst error" covers the patch and its falling sides.

| Centre (lat, lon) | Area m2 | Elevation m | Falling sides | Rising sides | Walled | Surface 2 m+ | Worst grid error m |
|---|---:|---|---:|---:|---:|---:|---:|
${terraces.map((c) => `| ${where(c.x, c.z)} | ${c.area} | ${f(c.low, 1)} to ${f(c.high, 1)} | ${c.drop} | ${c.rise} | ${pct(c.walled)} | ${pct(c.covered)} | ${f(c.error, 1)} |`).join("\n")}

## What stands over the mapped stairs

Of the ${stairCover.length} stair ways with any open sample, ${stairCover.filter((v) => v >= 0.5).length} have the surface model 2 m or more above the terrain over at least half of those samples: canopy or a structure overhead. There the surface model shows what is on top, not the stair.
`;
writeFileSync(file("data/reports/terrain-features.md"), markdown);
console.log(markdown);
