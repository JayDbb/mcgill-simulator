/** The versioned elevation input: a window of the source stored as a TPK1 file. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { decodePack, encodePack } from "../../../src/pack/format.ts";
import type { RasterWindow } from "./raster.ts";

export const windowHash = (window: RasterWindow): string =>
  createHash("sha256").update(new Uint8Array(window.data.buffer, window.data.byteOffset, window.data.byteLength)).digest("hex");

export function encodeExtract({ data, ...georeference }: RasterWindow): Buffer {
  return gzipSync(encodePack(georeference, { elevation: data }), { level: 9 });
}

export function readExtract(path: string): RasterWindow {
  const { meta, arrays } = decodePack<Omit<RasterWindow, "data">>(new Uint8Array(gunzipSync(readFileSync(path))));
  const data = arrays.elevation;
  if (!(data instanceof Float32Array) || data.length !== meta.cols * meta.rows) throw new Error("Corrupt elevation extract");
  return { ...meta, data };
}
