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
class EdgeIndex {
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

/** `rings` are every footprint ring that is built: OSM buildings and hand-built landmarks. */
export function pavingOf(world: WorldData, rings: readonly Float32Array[], forecourts: readonly number[][] = []): Paving {
  const edges = new EdgeIndex(rings);
  const lines: Paving["lines"] = [];
  const discs: Paving["discs"] = [];
  for (const ribbon of ribbonsOf(world)) {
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
