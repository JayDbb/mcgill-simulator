/**
 * Stair treads on OSM `steps` ways. The mesh and the walking collision come from the same list.
 * Each tread is level along the walk at the height of the highest ground under it, so the ground
 * and the lift of any paving across it never poke through. It stands above the ground by about one rise, which is STAIRS.rise on gentle
 * ways and more where the slope is too steep for that at the shortest tread.
 */
import { sampleTerrain } from "../../../world/terrain.ts";
import type { Tread } from "../../../world/collision.ts";
import type { TerrainGrid } from "../../../world/types.ts";
import { planarUv, rgb, type MeshBuilder, type Point } from "./mesh.ts";
import { beside, spans, type Station } from "./walk.ts";
import type { Ribbon } from "./ways.ts";

export const STAIRS = { rise: 0.13, minTread: 0.32, maxTread: 0.6, lift: 0.04, nosing: 0.09 } as const;

const STONE = rgb("#8d8790");
const STONE_SIDE = rgb("#68636e");
const NOSING = rgb("#e4e9f5");

/** One tread: the stations at its ends and the heights of its two sides. */
export interface StairTread extends Tread {
  a: Station;
  b: Station;
}

type Hidden = (x: number, z: number) => boolean;

/** `hidden` is ground already taken, where there is no tread. */
export function treadsOf(grid: TerrainGrid, ribbon: Ribbon, hidden: Hidden = () => false): StairTread[] {
  const height = (x: number, z: number): number => sampleTerrain(grid, x, z);
  const treads: StairTread[] = [];
  for (let i = 0; i + 3 < ribbon.points.length; i += 2) {
    const segment = ribbon.points.subarray(i, i + 4);
    const ax = segment[0]!, az = segment[1]!, bx = segment[2]!, bz = segment[3]!;
    const slope = Math.abs(height(bx, bz) - height(ax, az)) / Math.max(Math.hypot(bx - ax, bz - az), 0.01);
    const depth = Math.min(STAIRS.maxTread, Math.max(STAIRS.minTread, STAIRS.rise / Math.max(slope, 1e-3)));
    for (const [a, b] of spans(segment, depth)) {
      if ([a, b].some((p) => [-1, 0, 1].some((side) => hidden(...beside(p, side * ribbon.halfWidth))))) continue;
      // The ground at the points of the tread's top: along its length and across its width.
      const lengthwise = [0, 0.25, 0.5, 0.75, 1];
      const across = [-1, -0.5, 0, 0.5, 1];
      const ground = (t: number, offset: number): number =>
        height(...beside({ ...a, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, offset * ribbon.halfWidth));
      // For each side, the highest ground along the tread's length.
      let left = Math.max(...lengthwise.map((t) => ground(t, 1))) + STAIRS.lift;
      let right = Math.max(...lengthwise.map((t) => ground(t, -1))) + STAIRS.lift;
      // The top is flat from side to side, so ground that bulges between the sides would poke
      // through it, or sit above it under the paving lift of a way across: raise it to clear both.
      const deficit = Math.max(0, ...lengthwise.flatMap((t) => across.map((w) =>
        ground(t, w) + STAIRS.lift - (right + ((left - right) * (w + 1)) / 2))));
      left += deficit;
      right += deficit;
      treads.push({ a, b, ax: a.x, az: a.z, bx: b.x, bz: b.z, halfWidth: ribbon.halfWidth, left, right });
    }
  }
  return treads;
}

export function stairs(mesh: MeshBuilder, grid: TerrainGrid, ribbon: Ribbon, hidden?: Hidden): number {
  const uv = planarUv(1.5);
  const height = (x: number, z: number): number => sampleTerrain(grid, x, z);
  const treads = treadsOf(grid, ribbon, hidden);
  for (const { a, b, left, right, halfWidth: h } of treads) {
    const climbs = height(b.x, b.z) >= height(a.x, a.z);
    const top = (p: Station, offset: number): Point => {
      const [x, z] = beside(p, offset);
      return [x, offset > 0 ? left : right, z];
    };
    const foot = (p: Station, offset: number): Point => {
      const [x, z] = beside(p, offset);
      return [x, height(x, z) - 0.06, z];
    };
    // The lighter nosing strip is on the downhill edge.
    const [low, high] = climbs ? [a, b] : [b, a];
    const downhill = climbs ? -1 : 1;
    const share = Math.min(0.45, STAIRS.nosing / Math.max(0.1, Math.hypot(b.x - a.x, b.z - a.z)));
    const edge: Station = { ...low, x: low.x + (high.x - low.x) * share, z: low.z + (high.z - low.z) * share };
    mesh.quad(top(low, h), top(edge, h), top(edge, -h), top(low, -h), [0, 1, 0], uv, NOSING);
    mesh.quad(top(edge, h), top(high, h), top(high, -h), top(edge, -h), [0, 1, 0], uv, STONE);
    mesh.quad(top(low, h), top(low, -h), foot(low, -h), foot(low, h), [downhill * a.tx, 0, downhill * a.tz], uv, STONE_SIDE);
    mesh.quad(top(high, h), top(high, -h), foot(high, -h), foot(high, h),
      [-downhill * a.tx, 0, -downhill * a.tz], uv, STONE_SIDE);
    for (const side of [1, -1]) {
      mesh.quad(top(a, side * h), top(b, side * h), foot(b, side * h), foot(a, side * h),
        [side * a.tz, 0, -side * a.tx], uv, STONE_SIDE);
    }
  }
  return treads.length;
}
