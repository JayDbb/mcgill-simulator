/**
 * The coarse terrain beyond the campus: the same HRDEM 1 m DTM as the inner grid,
 * averaged over blocks when fetched so that the versioned input stays small.
 */
import type { Bounds } from "../../../src/core/coords.ts";
import type { TerrainGrid } from "../../../src/world/types.ts";
import { sampleTerrain } from "../../../src/world/terrain.ts";
import type { RasterWindow } from "./raster.ts";

/** Metres the outer grid reaches past each campus edge. A multiple of both cell sizes. */
export const OUTER_MARGIN = 1536;
export const OUTER_CELL_SIZE = 16;
/** Source pixels (1 m) averaged into one pixel of the versioned input, along each axis. */
export const OUTER_BLOCK = 8;

export const outerBounds = ({ minX, minZ, maxX, maxZ }: Bounds): Bounds => ({
  minX: minX - OUTER_MARGIN, minZ: minZ - OUTER_MARGIN, maxX: maxX + OUTER_MARGIN, maxZ: maxZ + OUTER_MARGIN,
});

/** Mean of each `block` x `block` square. A block with any missing pixel is missing: gaps are never filled. */
export function blockMean(source: RasterWindow, block: number): RasterWindow {
  const cols = source.cols / block;
  const rows = source.rows / block;
  if (!Number.isInteger(cols) || !Number.isInteger(rows)) throw new Error("The window is not a whole number of blocks");
  const data = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let y = r * block; y < (r + 1) * block; y++) {
        for (let x = c * block; x < (c + 1) * block; x++) {
          const value = source.data[y * source.cols + x]!;
          sum += value === source.noData ? NaN : value;
        }
      }
      data[r * cols + c] = sum / (block * block);
    }
  }
  return { ...source, cols, rows, resX: source.resX * block, resY: source.resY * block, noData: null, data };
}

/** Height differences, outer minus inner, at every inner node on the edge of the inner grid. */
export function seamDifferences(inner: TerrainGrid, outer: TerrainGrid): number[] {
  const out: number[] = [];
  for (let r = 0; r < inner.rows; r++) {
    for (let c = 0; c < inner.cols; c++) {
      if (r !== 0 && r !== inner.rows - 1 && c !== 0 && c !== inner.cols - 1) continue;
      const x = inner.minX + c * inner.cellSize;
      const z = inner.minZ + r * inner.cellSize;
      out.push(sampleTerrain(outer, x, z) - inner.heights[r * inner.cols + c]!);
    }
  }
  return out;
}
