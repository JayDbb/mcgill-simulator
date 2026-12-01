/**
 * Lays flat shapes onto the terrain. Every shape is cut at the grid lines and cell diagonals, so
 * each output triangle lies inside one terrain triangle and sits exactly `lift` above it.
 */
import { sampleTerrain } from "../../../world/terrain.ts";
import type { TerrainGrid } from "../../../world/types.ts";
import type { MeshBuilder, Point } from "./mesh.ts";

/** A convex polygon in the ground plane: [x, z] pairs. */
export type Polygon = [number, number][];

/** Keeps the part of a convex polygon where `side` is not negative. */
function clip(polygon: Polygon, side: (x: number, z: number) => number): Polygon {
  const out: Polygon = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    const sa = side(a[0], a[1]);
    const sb = side(b[0], b[1]);
    if (sa >= 0) out.push(a);
    if ((sa > 0 && sb < 0) || (sa < 0 && sb > 0)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** Twice the signed area; its sign gives the winding in (x, z). */
function winding(polygon: Polygon): number {
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum;
}

export const area = (polygon: Polygon): number => Math.abs(winding(polygon)) / 2;

/** The pieces of a convex polygon, one per terrain triangle it overlaps. Parts off the grid are dropped. */
export function splitByTerrain(grid: TerrainGrid, polygon: Polygon): Polygon[] {
  const { minX, minZ, cellSize, cols, rows } = grid;
  // Work in cell units, where grid lines are integers and diagonals are x + z = integer.
  const local: Polygon = polygon.map(([x, z]) => [(x - minX) / cellSize, (z - minZ) / cellSize]);
  const xs = local.map((p) => p[0]);
  const zs = local.map((p) => p[1]);
  const pieces: Polygon[] = [];
  for (let c = Math.max(0, Math.floor(Math.min(...xs))); c <= Math.min(cols - 2, Math.floor(Math.max(...xs))); c++) {
    const column = clip(clip(local, (x) => x - c), (x) => c + 1 - x);
    if (column.length < 3) continue;
    for (let r = Math.max(0, Math.floor(Math.min(...zs))); r <= Math.min(rows - 2, Math.floor(Math.max(...zs))); r++) {
      const cell = clip(clip(column, (_, z) => z - r), (_, z) => r + 1 - z);
      if (cell.length < 3) continue;
      for (const half of [1, -1]) {
        const piece = clip(cell, (x, z) => half * (c + r + 1 - x - z));
        if (piece.length >= 3 && area(piece) > 1e-7) {
          pieces.push(piece.map(([x, z]) => [minX + x * cellSize, minZ + z * cellSize]));
        }
      }
    }
  }
  return pieces;
}

/** A smooth normal from the ground's slopes, so draped surfaces are lit like the terrain. */
function normalAt(grid: TerrainGrid, x: number, z: number): Point {
  const e = grid.cellSize / 2;
  const dx = (sampleTerrain(grid, x + e, z) - sampleTerrain(grid, x - e, z)) / (2 * e);
  const dz = (sampleTerrain(grid, x, z + e) - sampleTerrain(grid, x, z - e)) / (2 * e);
  const length = Math.hypot(dx, 1, dz);
  return [-dx / length, 1 / length, -dz / length];
}

export function drape(
  mesh: MeshBuilder, grid: TerrainGrid, polygon: Polygon, lift: number, uv: (p: Point) => [number, number],
): void {
  for (const piece of splitByTerrain(grid, polygon)) {
    // Seen from above (+y), front faces have negative winding in (x, z).
    if (winding(piece) > 0) piece.reverse();
    const points = piece.map(([x, z]): Point => [x, sampleTerrain(grid, x, z) + lift, z]);
    const normals = points.map((p) => normalAt(grid, p[0], p[2]));
    for (let i = 1; i + 1 < points.length; i++) {
      for (const k of [0, i, i + 1]) mesh.vertex(points[k]!, normals[k]!, ...uv(points[k]!));
    }
  }
}

/** A polyline widened to a ribbon: one quad per segment, filled joints and rounded ends. */
export function ribbonPolygons(points: ArrayLike<number>, halfWidth: number): Polygon[] {
  const line: Polygon = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    const last = line.at(-1);
    if (!last || Math.hypot(points[i]! - last[0], points[i + 1]! - last[1]) > 0.01) line.push([points[i]!, points[i + 1]!]);
  }
  const polygons: Polygon[] = [];
  const heading = (i: number): number => Math.atan2(line[i + 1]![1] - line[i]![1], line[i + 1]![0] - line[i]![0]);
  const fan = ([x, z]: [number, number], from: number, sweep: number): void => {
    const steps = Math.ceil(Math.abs(sweep) / (Math.PI / 4));
    for (let s = 0; s < steps; s++) {
      const a = from + (sweep * s) / steps;
      const b = from + (sweep * (s + 1)) / steps;
      polygons.push([[x, z], [x + Math.cos(a) * halfWidth, z + Math.sin(a) * halfWidth],
        [x + Math.cos(b) * halfWidth, z + Math.sin(b) * halfWidth]]);
    }
  };
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i]!;
    const [bx, bz] = line[i + 1]!;
    const angle = heading(i);
    const nx = -Math.sin(angle) * halfWidth;
    const nz = Math.cos(angle) * halfWidth;
    polygons.push([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]);
    if (i === 0) continue;
    let turn = angle - heading(i - 1);
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(turn) < 0.03) continue;
    // Fill the wedge that opens on the outside of the bend.
    fan(line[i]!, heading(i - 1) - (Math.sign(turn) * Math.PI) / 2, turn);
  }
  if (line.length > 1) {
    fan(line[0]!, heading(0) + Math.PI / 2, Math.PI);
    fan(line.at(-1)!, heading(line.length - 2) - Math.PI / 2, Math.PI);
  }
  return polygons;
}
