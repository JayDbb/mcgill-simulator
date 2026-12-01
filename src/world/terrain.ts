import type { TerrainGrid } from "./types.ts";

/** Rise per metre of the triangle under the point, as a vector pointing uphill. Zero outside the grid. */
export function terrainGradient(grid: TerrainGrid, x: number, z: number): { x: number; z: number } {
  const { minX, minZ, cellSize, cols, rows, heights } = grid;
  const gx = (x - minX) / cellSize;
  const gz = (z - minZ) / cellSize;
  if (gx < 0 || gz < 0 || gx > cols - 1 || gz > rows - 1) return { x: 0, z: 0 };
  const c = Math.min(cols - 2, Math.floor(gx));
  const r = Math.min(rows - 2, Math.floor(gz));
  const at = (row: number, col: number): number => heights[row * cols + col]!;
  const [east, south] = gx - c + (gz - r) <= 1
    ? [at(r, c + 1) - at(r, c), at(r + 1, c) - at(r, c)]
    : [at(r + 1, c + 1) - at(r + 1, c), at(r + 1, c + 1) - at(r, c + 1)];
  return { x: east! / cellSize, z: south! / cellSize };
}

/**
 * Height on the drawn surface, clamped to the grid edges. Each cell is two flat triangles
 * split from its south-west to its north-east corner, matching `terrainGeometry`.
 */
export function sampleTerrain(grid: TerrainGrid, x: number, z: number): number {
  const { minX, minZ, cellSize, cols, rows, heights } = grid;
  const gx = Math.max(0, Math.min(cols - 1, (x - minX) / cellSize));
  const gz = Math.max(0, Math.min(rows - 1, (z - minZ) / cellSize));
  const c = Math.min(cols - 2, Math.floor(gx));
  const r = Math.min(rows - 2, Math.floor(gz));
  const fx = gx - c;
  const fz = gz - r;
  const at = (row: number, col: number): number => heights[row * cols + col]!;
  const northEast = at(r, c + 1);
  const southWest = at(r + 1, c);
  if (fx + fz <= 1) {
    const northWest = at(r, c);
    return northWest + (northEast - northWest) * fx + (southWest - northWest) * fz;
  }
  const southEast = at(r + 1, c + 1);
  return southEast + (southWest - southEast) * (1 - fx) + (northEast - southEast) * (1 - fz);
}
