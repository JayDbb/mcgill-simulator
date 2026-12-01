import type { TerrainGrid } from "./types.ts";

/** Bilinear sample, clamped to the grid edges. */
export function sampleTerrain(grid: TerrainGrid, x: number, z: number): number {
  const { minX, minZ, cellSize, cols, rows, heights } = grid;
  const gx = Math.max(0, Math.min(cols - 1, (x - minX) / cellSize));
  const gz = Math.max(0, Math.min(rows - 1, (z - minZ) / cellSize));
  const c = Math.min(cols - 2, Math.floor(gx));
  const r = Math.min(rows - 2, Math.floor(gz));
  const fx = gx - c;
  const fz = gz - r;
  const at = (row: number, col: number): number => heights[row * cols + col]!;
  const north = at(r, c) * (1 - fx) + at(r, c + 1) * fx;
  const south = at(r + 1, c) * (1 - fx) + at(r + 1, c + 1) * fx;
  return north * (1 - fz) + south * fz;
}
