import type { Bounds } from "../../src/core/coords.ts";
import type { TerrainGrid } from "../../src/world/types.ts";

/**
 * STAND-IN ONLY. Not elevation data. A gentle invented slope rising to the north-west,
 * so slope handling is exercised until DATA-002 replaces it with a surveyed source.
 * It is 0 at the origin and uses plain arithmetic so builds are identical everywhere.
 */
export function standInHeight(x: number, z: number): number {
  const uphill = Math.max(-150, -0.6 * x - 0.8 * z);
  return uphill * 0.05;
}

export function standInTerrain(bounds: Bounds, cellSize = 4): TerrainGrid {
  const cols = Math.ceil((bounds.maxX - bounds.minX) / cellSize) + 1;
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / cellSize) + 1;
  const heights = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      heights[r * cols + c] = standInHeight(bounds.minX + c * cellSize, bounds.minZ + r * cellSize);
    }
  }
  return { minX: bounds.minX, minZ: bounds.minZ, cellSize, cols, rows, heights, synthetic: true };
}
