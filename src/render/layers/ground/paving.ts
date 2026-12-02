/**
 * Where unmapped ground beside a building is hard, not lawn (plazas, forecourts, parking aprons).
 * OSM maps few of these as areas, so the rule is read from what it does map, and everything on it
 * is a guess of ours, not a mapped fact:
 *  - a footpath, sidewalk or step that ends at a building face is an entrance, and the ground
 *    around that end is a paved forecourt (`ENTRANCE_RADIUS`);
 *  - a strip of ground beside a mapped path close to a building is its paved verge (`PATH_MARGIN`);
 *  - a service lane near a building is a lane or parking apron, and gets a wider strip, and a
 *    street beside a building has a sidewalk apron;
 *  - a landmark can mark its own forecourt (`kit.paved`), which is paved with a margin round it;
 *  - none of it on a slope (`MAX_SLOPE`): a bank stays lawn however close the door is.
 * Mapped lawn (OSM green areas) is painted after this and still wins.
 */
import { closestOnSegment } from "../../../core/geometry2d.ts";
import { boxOf, type Box } from "../../../core/progressive.ts";
import { sampleTerrain } from "../../../world/terrain.ts";
import type { TerrainGrid, WorldData } from "../../../world/types.ts";
import { osmTags, ribbonsOf } from "./ways.ts";

/** A path end this close to a footprint is an entrance. */
export const ENTRANCE_REACH = 5;
export const ENTRANCE_RADIUS = 9;
/** Paving is only drawn beside paths this close to a footprint edge. */
export const PATH_NEAR = 12;
export const PATH_MARGIN = 2.5;
export const SERVICE_NEAR = 28;
export const SERVICE_MARGIN = 7;
export const STREET_MARGIN = 4;
export const FORECOURT_MARGIN = 3;
/** Rise over run of a terrain cell above which ground is a bank, not a plaza. */
export const MAX_SLOPE = 0.14;

export interface Paving {
  /** Strokes (metres), with round joins and caps. */
  lines: { points: number[]; width: number }[];
  discs: { x: number; z: number; radius: number }[];
  /** Flat [x, z, ...] rings, filled and stroked `FORECOURT_MARGIN` metres wide beyond the edge. */
  polys: number[][];
}

const CELL = 16;
const key = (c: number, r: number): number => c * 100_000 + r;

/** Distance to the nearest footprint edge, over a coarse grid of edges. */
export class EdgeIndex {
  private readonly cells = new Map<number, number[]>();

  constructor(rings: readonly Float32Array[]) {
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const edge = [ring[j]!, ring[j + 1]!, ring[i]!, ring[i + 1]!];
        const [x0, x1] = [Math.min(edge[0]!, edge[2]!), Math.max(edge[0]!, edge[2]!)];
        const [z0, z1] = [Math.min(edge[1]!, edge[3]!), Math.max(edge[1]!, edge[3]!)];
        for (let c = Math.floor(x0 / CELL); c <= Math.floor(x1 / CELL); c++) {
          for (let r = Math.floor(z0 / CELL); r <= Math.floor(z1 / CELL); r++) {
            const list = this.cells.get(key(c, r));
            if (list) list.push(...edge);
            else this.cells.set(key(c, r), edge.slice());
          }
        }
      }
    }
  }

  /** True if an edge lies within `reach` metres (at most CELL) of the point. */
  within(x: number, z: number, reach: number): boolean {
    const c0 = Math.floor(x / CELL), r0 = Math.floor(z / CELL);
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      for (let r = r0 - 1; r <= r0 + 1; r++) {
        const list = this.cells.get(key(c, r));
        if (!list) continue;
        for (let k = 0; k < list.length; k += 4) {
          const p = closestOnSegment(x, z, list[k]!, list[k + 1]!, list[k + 2]!, list[k + 3]!);
          if (Math.hypot(x - p.x, z - p.z) <= reach) return true;
        }
      }
    }
    return false;
  }
}

/** How far from a ribbon its paving can reach: its half width, the widest margin and the nearest footprint it looks for. */
const PAVING_REACH = 60;

/**
 * `rings` are every footprint ring that is built: OSM buildings and hand-built landmarks. With `region`
 * only the ribbons that can reach it are walked (a ring of the progressive load); every footprint still counts.
 */
export function pavingOf(
  world: WorldData, rings: readonly Float32Array[], forecourts: readonly number[][] = [], region?: Box,
  edges: EdgeIndex = new EdgeIndex(rings),
): Paving {
  const lines: Paving["lines"] = [];
  const discs: Paving["discs"] = [];
  for (const ribbon of ribbonsOf(world)) {
    if (region) {
      const box = boxOf([ribbon.points]);
      if (box.maxX + PAVING_REACH < region.minX || box.minX - PAVING_REACH > region.maxX ||
        box.maxZ + PAVING_REACH < region.minZ || box.minZ - PAVING_REACH > region.maxZ) continue;
    }
    const service = ribbon.role === "road" && osmTags(ribbon.id).highway === "service";
    const street = ribbon.role === "road" && !service;
    const walk = ribbon.role === "path" || ribbon.role === "sidewalk" || ribbon.role === "steps";
    if (!service && !walk && !street) continue;
    const near = service ? SERVICE_NEAR : PATH_NEAR;
    const width = (ribbon.halfWidth + (service ? SERVICE_MARGIN : street ? STREET_MARGIN : PATH_MARGIN)) * 2;
    const p = ribbon.points;
    let run: number[] = [];
    const flush = (): void => {
      if (run.length >= 4) lines.push({ points: run, width });
      run = [];
    };
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
      for (let s = 0; s < steps; s++) {
        const [x0, z0] = [ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps];
        const [x1, z1] = [ax + ((bx - ax) * (s + 1)) / steps, az + ((bz - az) * (s + 1)) / steps];
        if (edges.within((x0 + x1) / 2, (z0 + z1) / 2, near)) {
          if (run.length === 0) run.push(x0, z0);
          run.push(x1, z1);
        } else flush();
      }
    }
    flush();
    if (walk) {
      for (const [x, z] of [[p[0]!, p[1]!], [p[p.length - 2]!, p[p.length - 1]!]] as const) {
        if (edges.within(x, z, ENTRANCE_REACH)) discs.push({ x, z, radius: ENTRANCE_RADIUS });
      }
    }
  }
  return { lines, discs, polys: forecourts.filter((ring) => ring.length >= 6) as number[][] };
}

/** Rise over run of the terrain at a point, over 4 m so that it does not follow the grid's cells. */
export function slopeAt(grid: TerrainGrid, x: number, z: number): number {
  const dx = sampleTerrain(grid, x + 2, z) - sampleTerrain(grid, x - 2, z);
  const dz = sampleTerrain(grid, x, z + 2) - sampleTerrain(grid, x, z - 2);
  return Math.hypot(dx, dz) / 4;
}

/** Width of a tile of the paving mask that is read back, in texels. */
export const MASK_TILE = 128;

/**
 * The tiles (`MASK_TILE` wide, `band` rows high) of a mask of `width` by `height` texels that any of the
 * paving's strokes or fills can touch, as `band index -> tile flags`. A tile outside them has no painted
 * pixel, so the steep-ground clearing skips it (PERF-506: reading back the whole 150 MB mask was 0.6 s of
 * every load). Boxes are widened by two texels for anti-aliasing, so the result is a superset.
 */
export function paintedTiles(
  paving: Paving, minX: number, minZ: number, texel: number, width: number, height: number, band: number,
): Map<number, Uint8Array> {
  const tilesAcross = Math.ceil(width / MASK_TILE);
  const bands = new Map<number, Uint8Array>();
  const mark = (x0: number, z0: number, x1: number, z1: number, reach: number): void => {
    const left = Math.max(0, Math.floor((x0 - minX - reach) / texel) - 2);
    const right = Math.min(width - 1, Math.ceil((x1 - minX + reach) / texel) + 2);
    const top = Math.max(0, Math.floor((z0 - minZ - reach) / texel) - 2);
    const bottom = Math.min(height - 1, Math.ceil((z1 - minZ + reach) / texel) + 2);
    if (left > right || top > bottom) return;
    for (let b = Math.floor(top / band); b <= Math.floor(bottom / band); b++) {
      let flags = bands.get(b);
      if (!flags) bands.set(b, (flags = new Uint8Array(tilesAcross)));
      for (let t = Math.floor(left / MASK_TILE); t <= Math.floor(right / MASK_TILE); t++) flags[t] = 1;
    }
  };
  const ring = (points: ArrayLike<number>, reach: number): void => {
    // A long way is marked in short pieces, so that a diagonal does not flag its whole bounding box.
    for (let i = 0; i + 1 < points.length; i += 2) {
      const [ax, az] = [points[i]!, points[i + 1]!];
      const [bx, bz] = i + 3 < points.length ? [points[i + 2]!, points[i + 3]!] : [ax, az];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (MASK_TILE * texel / 2)));
      for (let k = 0; k < steps; k++) {
        const [px, pz] = [ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps];
        const [qx, qz] = [ax + ((bx - ax) * (k + 1)) / steps, az + ((bz - az) * (k + 1)) / steps];
        mark(Math.min(px, qx), Math.min(pz, qz), Math.max(px, qx), Math.max(pz, qz), reach);
      }
    }
  };
  for (const line of paving.lines) ring(line.points, line.width / 2);
  for (const disc of paving.discs) mark(disc.x, disc.z, disc.x, disc.z, disc.radius);
  // A filled polygon covers its inside as well as its edge: its whole box.
  for (const poly of paving.polys) {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < poly.length; i += 2) {
      x0 = Math.min(x0, poly[i]!);
      x1 = Math.max(x1, poly[i]!);
      z0 = Math.min(z0, poly[i + 1]!);
      z1 = Math.max(z1, poly[i + 1]!);
    }
    mark(x0, z0, x1, z1, FORECOURT_MARGIN);
  }
  return bands;
}
