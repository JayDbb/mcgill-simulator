/** Building heights from synthetic surface and terrain rasters. */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ORIGIN, toLocal } from "../src/core/coords.ts";
import { compare } from "../tools/pipeline/heightsReport.ts";
import { heightOf, normalize, type OsmElement } from "../tools/pipeline/normalize.ts";
import { toSource } from "../tools/pipeline/terrain/projection.ts";
import type { RasterWindow } from "../tools/pipeline/terrain/raster.ts";
import { estimateHeight, percentile, toWindowRings } from "../tools/pipeline/terrain/surface.ts";
import { encodeSurface, readSurface, surfaceHash, toCentimetres } from "../tools/pipeline/terrain/surfaceExtract.ts";

const SIZE = 60;
const raster = (value: (x: number, y: number) => number): RasterWindow => ({
  left: 0, top: SIZE, resX: 1, resY: 1, cols: SIZE, rows: SIZE, noData: -32767,
  data: Float32Array.from({ length: SIZE * SIZE }, (_, i) => value((i % SIZE) + 0.5, Math.floor(i / SIZE) + 0.5)),
});
const box = (x0: number, y0: number, x1: number, y1: number): number[] => [x0, y0, x1, y0, x1, y1, x0, y1];
const within = (x: number, y: number, x0: number, y0: number, x1: number, y1: number): boolean =>
  x > x0 && x < x1 && y > y0 && y < y1;

/** Sloping ground, so that only the difference of the two rasters gives the height. */
const ground = (x: number, y: number): number => 40 + x * 0.2 + y * 0.1;
const terrain = raster(ground);
const surface = (above: (x: number, y: number) => number): RasterWindow => raster((x, y) => ground(x, y) + above(x, y));

describe("surface height estimate", () => {
  const footprint = [box(10, 10, 30, 30)];

  it("measures a flat roof above sloping ground", () => {
    const estimate = estimateHeight(surface((x, y) => (within(x, y, 10, 10, 30, 30) ? 12 : 0)), terrain, footprint);
    expect(estimate.height).toBe(12);
    expect(estimate.roofShare).toBe(1);
    expect(estimate.spread).toBeCloseTo(0, 3);
  });

  it("ignores pixels near the walls, such as an overhanging taller neighbour", () => {
    const dsm = surface((x, y) => (within(x, y, 11.5, 11.5, 28.5, 28.5) ? 8 : 50));
    const estimate = estimateHeight(dsm, terrain, footprint);
    expect(estimate.height).toBe(8);
    expect(estimate.pixels).toBe(18 * 18);
  });

  it("leaves out holes and the strip around them", () => {
    const dsm = surface((x, y) => (within(x, y, 15, 15, 25, 25) ? 60 : 9));
    const estimate = estimateHeight(dsm, terrain, [footprint[0]!, box(16.5, 16.5, 23.5, 23.5)]);
    expect(estimate.height).toBe(9);
    expect(estimate.pixels).toBeLessThan(18 * 18 - 49);
  });

  it("ignores a small tall part but follows one covering over a quarter", () => {
    const tower = (width: number) => surface((x) => (x < 11 + width ? 40 : 15));
    expect(estimateHeight(tower(3), terrain, footprint).height).toBe(15);
    expect(estimateHeight(tower(9), terrain, footprint).height).toBe(40);
  });

  it("does not let ground pixels lower the percentile while most pixels are roof", () => {
    const estimate = estimateHeight(surface((x) => (x < 18 ? 0 : 14)), terrain, footprint);
    expect(estimate.height).toBe(14);
    expect(estimate.roofShare).toBeCloseTo(11 / 18, 5);
  });

  it("rejects what it cannot measure", () => {
    const flat = (h: number) => surface(() => h);
    expect(estimateHeight(surface((x) => (x < 22 ? 0 : 14)), terrain, footprint).rejected).toBe("mostly-ground");
    expect(estimateHeight(flat(10), terrain, [box(10, 10, 15, 15)])).toEqual({ height: null, rejected: "too-few-pixels", pixels: 9 });
    expect(estimateHeight(flat(2.2), terrain, footprint).rejected).toBe("implausible");
    expect(estimateHeight(flat(300), terrain, footprint).rejected).toBe("implausible");
    expect(estimateHeight(flat(10), terrain, [box(45, 10, 75, 30)]).rejected).toBe("missing-data");
    const holes = raster((x, y) => (x < 15 ? -32767 : ground(x, y) + 10));
    expect(estimateHeight(holes, terrain, footprint).rejected).toBe("missing-data");
  });

  it("interpolates percentiles between ranks", () => {
    expect(percentile([1, 2, 3, 4, 5], 75)).toBe(4);
    expect(percentile([0, 10], 75)).toBe(7.5);
    expect(percentile([7], 90)).toBe(7);
  });

  it("places local footprints on the raster, east and south of its corner", () => {
    const { e, n } = toSource(ORIGIN);
    const window = { ...terrain, left: e - 30, top: n + 20 };
    const { x, z } = toLocal(ORIGIN);
    const [ring] = toWindowRings([Float32Array.of(x, z, x, z, x, z)], window);
    expect(ring![0]).toBeCloseTo(30, 2);
    expect(ring![1]).toBeCloseTo(20, 2);
  });
});

describe("surface extract", () => {
  it("round-trips centimetres and keeps gaps missing", () => {
    const window: RasterWindow = { left: 1, top: 2, resX: 1, resY: 1, cols: 3, rows: 1, noData: -32767,
      data: Float32Array.of(12.344, -32767, 250.5) };
    const centimetres = toCentimetres(window);
    expect(Array.from(centimetres)).toEqual([1234, 65535, 25050]);
    const path = join(mkdtempSync(join(tmpdir(), "surface-")), "dsm.tpk.gz");
    writeFileSync(path, encodeSurface(window, centimetres));
    const read = readSurface(path);
    expect(read.sha256).toBe(surfaceHash(centimetres));
    expect(read.window.data[0]).toBeCloseTo(12.34, 5);
    expect(read.window.data[1]).toBeNaN();
    // Below the CGVD2013 zero (river or no-data noise) or above the uint16 range counts as missing, not an error.
    expect(Array.from(toCentimetres({ ...window, data: Float32Array.of(-3, 0, 700) }))).toEqual([65535, 0, 65535]);
  });
});

describe("height priority", () => {
  const tags = { height: "20", "building:levels": "3" };

  it("is override, height tag, surface model, levels tag, default", () => {
    expect(heightOf(tags, { override: 5, surface: 30 })).toEqual({ height: 5, source: "override" });
    expect(heightOf(tags, { surface: 30 })).toEqual({ height: 20, source: "height-tag" });
    expect(heightOf({ "building:levels": "3" }, { surface: 30 })).toEqual({ height: 30, source: "surface-model" });
    expect(heightOf({ "building:levels": "3" }, { surface: null })).toEqual({ height: 10.5, source: "levels-tag" });
    expect(heightOf({}, { surface: null })).toEqual({ height: 10, source: "default" });
  });

  it("is applied by normalize, and an override without a height keeps the measured source", () => {
    const p = (lat: number, lon: number) => ({ lat: 45.5 + lat / 1000, lon: -73.57 + lon / 1000 });
    const way = (id: number): OsmElement => ({ type: "way", id, tags: { building: "yes" },
      geometry: [p(0, 0), p(0, 1), p(1, 1), p(1, 0), p(0, 0)] });
    const { buildings } = normalize([way(1), way(2)], {
      "way/1": { height: 4, reason: "test" },
      "way/2": { solid: false, reason: "test" },
    }, () => 18.2);
    expect(buildings.map((b) => [b.height, b.heightSource])).toEqual([[4, "override"], [18.2, "surface-model"]]);
  });
});

describe("report statistics", () => {
  it("reports absolute median and p90 and the signed bias", () => {
    const stats = compare([[10, 12], [15, 12], [20, 21]]);
    expect(stats).toMatchObject({ n: 3, median: 2, bias: -1 });
    expect(stats.p90).toBeCloseTo(2.8, 5);
    expect(compare([]).n).toBe(0);
  });
});
