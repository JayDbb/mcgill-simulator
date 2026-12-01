/**
 * The coarse terrain around the campus, shipped as its own pack so the world pack
 * does not grow for readers that do not draw it. See docs/data-format.md.
 */
import type { TerrainGrid } from "../world/types.ts";
import { decodePack, encodePack } from "./format.ts";
import { openBytes } from "./openPack.ts";
import { SCHEMA_VERSION, type Manifest } from "./schema.ts";

type OuterMeta = Omit<TerrainGrid, "heights"> & { schema: number };

export function encodeOuter({ heights, ...grid }: TerrainGrid): Uint8Array {
  return encodePack({ schema: SCHEMA_VERSION, ...grid }, { terrainHeights: heights });
}

export function decodeOuter(bytes: Uint8Array): TerrainGrid {
  const { meta, arrays } = decodePack<OuterMeta>(bytes);
  const { schema, ...grid } = meta;
  if (schema !== SCHEMA_VERSION) throw new Error(`Unsupported outer terrain schema ${schema}`);
  const heights = arrays.terrainHeights;
  if (!(heights instanceof Float32Array)) throw new Error('Pack is missing array "terrainHeights" of the expected type');
  return { ...grid, heights };
}

export function validateOuter(outer: TerrainGrid, manifest: Manifest): string[] {
  const errors: string[] = [];
  const { minX, minZ, cellSize, cols, rows, heights } = outer;
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 2 || rows < 2 || !(cellSize > 0)) {
    errors.push("outer terrain grid is degenerate");
  }
  if (heights.length !== cols * rows) errors.push("outer terrain size does not match cols x rows");
  if (heights.some((h) => !Number.isFinite(h))) errors.push("outer terrain has non-finite heights");
  // Wider than the campus, so Mount Royal's slope is in range; beyond this means wrong units or NoData.
  if (heights.some((h) => Math.abs(h) > 400)) errors.push("outer terrain heights are implausible");
  const { bounds } = manifest;
  if (
    !(minX < bounds.minX && minZ < bounds.minZ &&
      minX + (cols - 1) * cellSize > bounds.maxX && minZ + (rows - 1) * cellSize > bounds.maxZ)
  ) errors.push("outer terrain does not surround the bounds");
  if (outer.synthetic !== manifest.terrainSynthetic) errors.push("manifest and outer terrain disagree on synthetic terrain");
  if (!outer.synthetic && !Number.isFinite(outer.originElevation)) errors.push("real outer terrain has no origin elevation");
  const info = manifest.outerTerrain;
  if (info.cols !== cols || info.rows !== rows || info.cellSize !== cellSize) {
    errors.push("manifest and outer terrain disagree on the grid");
  }
  return errors;
}

/** Verifies, decodes and validates the downloaded outer terrain. */
export async function openOuter(bytes: Uint8Array, manifest: Manifest): Promise<TerrainGrid> {
  const outer = decodeOuter(await openBytes(bytes, manifest.outerTerrain.pack));
  const errors = validateOuter(outer, manifest);
  if (errors.length) throw new Error(`Invalid outer terrain: ${errors.slice(0, 5).join("; ")}`);
  return outer;
}
