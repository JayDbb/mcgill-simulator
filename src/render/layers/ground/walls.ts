/**
 * Stone faces where the terrain is steep. Visual only: the faces are the terrain triangles
 * themselves, re-textured, so collision and walkability are unchanged. They are not mapped walls;
 * a steep spot in the elevation grid may in reality be a planted bank.
 */
import { finish, type Steps } from "../../../core/slice.ts";
import type { TerrainGrid } from "../../../world/types.ts";
import type { BuildingIndex } from "./lookup.ts";
import { rgb, type MeshBuilder, type Point } from "./mesh.ts";
import { PALETTE } from "../../tokens.ts";

/** Rise over run above which a terrain triangle is faced with stone (about 42 degrees). */
export const WALL_SLOPE = 0.9;
/** The other half of a steep cell joins it above this, which keeps the outline from sawtoothing. */
export const WALL_EDGE_SLOPE = 0.5;
const MIN_PATCH = 4;
export const WALL_LIFT = 0.012;

interface Triangle {
  corners: [number, number, number];
  gx: number;
  gz: number;
}

/** Triangles of steep cells (see the two thresholds) outside buildings, indexed like `terrainGeometry`. */
export function steepTriangles(grid: TerrainGrid, buildings: BuildingIndex): Triangle[] {
  return finish(steepTriangleSteps(grid, buildings));
}

/** The same scan in steps of a few rows, for `sliced`. */
export function* steepTriangleSteps(
  grid: TerrainGrid, buildings: BuildingIndex, keepClear?: (x: number, z: number) => boolean,
): Steps<Triangle[]> {
  const { cols, rows, cellSize, heights, minX, minZ } = grid;
  const steep: Triangle[] = [];
  for (let r = 0; r < rows - 1; r++) {
    if (r % 6 === 5) yield;
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const halves: Triangle[] = [
        { corners: [a, a + cols, a + 1], gx: (heights[a + 1]! - heights[a]!) / cellSize,
          gz: (heights[a + cols]! - heights[a]!) / cellSize },
        { corners: [a + 1, a + cols, a + cols + 1], gx: (heights[a + cols + 1]! - heights[a + cols]!) / cellSize,
          gz: (heights[a + cols + 1]! - heights[a + 1]!) / cellSize },
      ];
      const slopes = halves.map((t) => Math.hypot(t.gx, t.gz));
      if (Math.max(...slopes) <= WALL_SLOPE) continue;
      for (const [half, triangle] of halves.entries()) {
        if (slopes[half]! <= WALL_EDGE_SLOPE) continue;
        const x = triangle.corners.reduce((sum, i) => sum + minX + (i % cols) * cellSize, 0) / 3;
        const z = triangle.corners.reduce((sum, i) => sum + minZ + Math.floor(i / cols) * cellSize, 0) / 3;
        if (!buildings.inside(x, z) && !keepClear?.(x, z)) steep.push(triangle);
      }
    }
  }
  return steep;
}

const edgeKey = (a: number, b: number): string => (a < b ? `${a}_${b}` : `${b}_${a}`);
const edgesOf = (t: Triangle): string[] => [0, 1, 2].map((i) => edgeKey(t.corners[i]!, t.corners[(i + 1) % 3]!));

/** Connected groups of steep triangles; very small ones are noise and stay as ground. */
function patches(triangles: Triangle[]): Triangle[][] {
  const byEdge = new Map<string, number[]>();
  triangles.forEach((t, index) => edgesOf(t).forEach((e) => byEdge.set(e, [...(byEdge.get(e) ?? []), index])));
  const seen = new Set<number>();
  const groups: Triangle[][] = [];
  for (let start = 0; start < triangles.length; start++) {
    if (seen.has(start)) continue;
    const group: Triangle[] = [];
    const queue = [start];
    seen.add(start);
    while (queue.length) {
      const current = triangles[queue.pop()!]!;
      group.push(current);
      for (const next of edgesOf(current).flatMap((e) => byEdge.get(e)!)) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    if (group.length >= MIN_PATCH) groups.push(group);
  }
  return groups;
}

const COPING = rgb(PALETTE.snowLight);
const COPING_FACE = rgb(PALETTE.limestone);

export function retainingWalls(
  faces: MeshBuilder, coping: MeshBuilder, grid: TerrainGrid, buildings: BuildingIndex,
  keepClear?: (x: number, z: number) => boolean,
): number {
  return finish(retainingWallSteps(faces, coping, grid, buildings, keepClear));
}

/** The same build in steps (the scan, then a few patches at a time), for `sliced`. */
export function* retainingWallSteps(
  faces: MeshBuilder, coping: MeshBuilder, grid: TerrainGrid, buildings: BuildingIndex,
  keepClear?: (x: number, z: number) => boolean,
): Steps<number> {
  const { cols, cellSize, heights, minX, minZ } = grid;
  const point = (i: number, lift: number): Point =>
    [minX + (i % cols) * cellSize, heights[i]! + lift, minZ + Math.floor(i / cols) * cellSize];
  let count = 0;
  const steep = yield* steepTriangleSteps(grid, buildings, keepClear);
  yield;
  const found = patches(steep);
  yield;
  for (const patch of found) {
    yield;
    const uses = new Map<string, number>();
    for (const key of patch.flatMap(edgesOf)) uses.set(key, (uses.get(key) ?? 0) + 1);
    for (const triangle of patch) {
      count++;
      const [a, b, c] = triangle.corners.map((i) => point(i, WALL_LIFT)) as [Point, Point, Point];
      // Courses stay horizontal: u runs along whichever axis follows the wall, v is height.
      const alongX = Math.abs(triangle.gz) > Math.abs(triangle.gx);
      faces.face(a, b, c, [0, 1, 0], (p) => [(alongX ? p[0] : p[2]) / 2.4, p[1] / 1.2]);
      // A snow-topped coping stone on the edges along the top of the patch.
      for (let i = 0; i < 3; i++) {
        const ia = triangle.corners[i]!;
        const ib = triangle.corners[(i + 1) % 3]!;
        const other = triangle.corners[(i + 2) % 3]!;
        if (uses.get(edgeKey(ia, ib)) !== 1) continue;
        // Only nearly level edges with the face falling away below them.
        if (Math.abs(heights[ia]! - heights[ib]!) > cellSize / 2) continue;
        if (heights[other]! > (heights[ia]! + heights[ib]!) / 2 - 1.5) continue;
        const p = point(ia, 0.16), q = point(ib, 0.16);
        const below = point(ia, -0.12), belowQ = point(ib, -0.12);
        // Towards the wall's third corner, which is downhill.
        const down = point(other, 0);
        const toward: Point = [down[0] - (p[0] + q[0]) / 2, 0, down[2] - (p[2] + q[2]) / 2];
        const length = Math.hypot(toward[0], toward[2]) || 1;
        const shift = (v: Point, by: number): Point => [v[0] + (toward[0] / length) * by, v[1], v[2] + (toward[2] / length) * by];
        const uv = (v: Point): [number, number] => [v[0], v[2]];
        coping.quad(shift(p, -0.15), shift(q, -0.15), shift(q, 0.2), shift(p, 0.2), [0, 1, 0], uv, COPING);
        coping.quad(shift(p, 0.2), shift(q, 0.2), shift(belowQ, 0.2), shift(below, 0.2), toward, uv, COPING_FACE);
      }
    }
  }
  return count;
}
