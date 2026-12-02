/**
 * The versioned surface input: the same window as the terrain extract, stored as
 * whole centimetres, which is smaller than floats and finer than the source's accuracy.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { decodePack, encodePack } from "../../../src/pack/format.ts";
import type { RasterWindow } from "./raster.ts";

const MISSING = 0xffff;

export const surfaceHash = (centimetres: Uint16Array): string =>
  createHash("sha256").update(new Uint8Array(centimetres.buffer, centimetres.byteOffset, centimetres.byteLength)).digest("hex");

export function toCentimetres({ data, noData }: RasterWindow): Uint16Array {
  return Uint16Array.from(data, (value) => {
    if (!Number.isFinite(value) || value === noData) return MISSING;
    const cm = Math.round(value * 100);
    // Below the CGVD2013 zero (river / no-data noise) or above the uint16 range: treat as missing.
    if (cm < 0 || cm >= MISSING) return MISSING;
    return cm;
  });
}

export function encodeSurface({ cols, rows, left, top, resX, resY }: RasterWindow, centimetres: Uint16Array): Buffer {
  return gzipSync(encodePack({ cols, rows, left, top, resX, resY }, { surfaceCm: centimetres }), { level: 9 });
}

export function readSurface(path: string): { window: RasterWindow; sha256: string } {
  const { meta, arrays } = decodePack<Omit<RasterWindow, "data" | "noData">>(new Uint8Array(gunzipSync(readFileSync(path))));
  const cm = arrays.surfaceCm;
  if (!(cm instanceof Uint16Array) || cm.length !== meta.cols * meta.rows) throw new Error("Corrupt surface extract");
  return {
    window: { ...meta, noData: null, data: Float32Array.from(cm, (v) => (v === MISSING ? NaN : v / 100)) },
    sha256: surfaceHash(cm),
  };
}
