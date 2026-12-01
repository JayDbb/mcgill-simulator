/** Resamples the source window onto the pack's local grid. */
import { ORIGIN, toLatLon, type Bounds } from "../../../src/core/coords.ts";
import type { TerrainGrid } from "../../../src/world/types.ts";
import { toSource } from "./projection.ts";
import { sampleWindow, type RasterWindow } from "./raster.ts";

export const CELL_SIZE = 4;

export function gridShape(bounds: Bounds, cellSize = CELL_SIZE): { cols: number; rows: number } {
  return {
    cols: Math.ceil((bounds.maxX - bounds.minX) / cellSize) + 1,
    rows: Math.ceil((bounds.maxZ - bounds.minZ) / cellSize) + 1,
  };
}

/**
 * Projection maths can differ in the last bits between machines, which would make the pack
 * look stale elsewhere. Millimetres are far finer than the source's accuracy. Adding 0 turns -0 into 0.
 */
const toMillimetre = (metres: number): number => Math.round(metres * 1000) / 1000 + 0;

export function terrainFromSource(source: RasterWindow, bounds: Bounds, cellSize = CELL_SIZE): TerrainGrid {
  const sample = (x: number, z: number): number => {
    const { e, n } = toSource(toLatLon({ x, z }));
    const value = sampleWindow(source, e, n);
    if (value === null) throw new Error(`No elevation data at x=${x.toFixed(1)} z=${z.toFixed(1)}`);
    return value;
  };
  const origin = toSource(ORIGIN);
  const originSample = sampleWindow(source, origin.e, origin.n);
  if (originSample === null) throw new Error("No elevation data at the origin");
  const originElevation = toMillimetre(originSample);
  const { cols, rows } = gridShape(bounds, cellSize);
  const heights = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      heights[r * cols + c] = toMillimetre(sample(bounds.minX + c * cellSize, bounds.minZ + r * cellSize) - originElevation);
    }
  }
  return { minX: bounds.minX, minZ: bounds.minZ, cellSize, cols, rows, heights, synthetic: false, originElevation };
}
