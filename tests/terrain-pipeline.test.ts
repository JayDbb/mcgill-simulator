import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ORIGIN, toLatLon } from "../src/core/coords.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import { encodeExtract, readExtract } from "../tools/pipeline/terrain/extract.ts";
import { terrainFromSource } from "../tools/pipeline/terrain/grid.ts";
import { judge } from "../tools/pipeline/terrain/judge.ts";
import { toSource } from "../tools/pipeline/terrain/projection.ts";
import { sampleWindow, type RasterWindow } from "../tools/pipeline/terrain/raster.ts";

/** Snyder, "Map Projections: A Working Manual", ellipsoidal Lambert conformal conic. Independent of proj4. */
function snyderLcc(lat: number, lon: number): [number, number] {
  const rad = Math.PI / 180;
  const a = 6378137;
  const f = 1 / 298.257222101;
  const e = Math.sqrt(2 * f - f * f);
  const m = (p: number) => Math.cos(p) / Math.sqrt(1 - (e * Math.sin(p)) ** 2);
  const t = (p: number) => Math.tan(Math.PI / 4 - p / 2) / ((1 - e * Math.sin(p)) / (1 + e * Math.sin(p))) ** (e / 2);
  const [p0, p1, p2] = [49 * rad, 49 * rad, 77 * rad];
  const n = (Math.log(m(p1)) - Math.log(m(p2))) / (Math.log(t(p1)) - Math.log(t(p2)));
  const F = m(p1) / (n * t(p1) ** n);
  const rho = a * F * t(lat * rad) ** n;
  const rho0 = a * F * t(p0) ** n;
  const theta = n * (lon + 95) * rad;
  return [rho * Math.sin(theta), rho0 - rho * Math.cos(theta)];
}

/** A tilted plane in source coordinates, covering a box around the origin. */
function planeWindow(height: (e: number, n: number) => number, half = 400, res = 1): RasterWindow {
  const centre = toSource(ORIGIN);
  const left = Math.floor(centre.e) - half;
  const top = Math.floor(centre.n) + half;
  const cols = (2 * half) / res;
  const data = new Float32Array(cols * cols);
  for (let r = 0; r < cols; r++) {
    for (let c = 0; c < cols; c++) data[r * cols + c] = height(left + (c + 0.5) * res, top - (r + 0.5) * res);
  }
  return { left, top, resX: res, resY: res, cols, rows: cols, noData: -32767, data };
}

describe("source projection", () => {
  it("matches the published LCC formulas to under a millimetre", () => {
    for (const [lat, lon] of [[49, -95], [45.50376, -73.57551], [45.5005, -73.585], [45.5095, -73.571], [45.52, -73.56]] as const) {
      const [e, n] = snyderLcc(lat, lon);
      const projected = toSource({ lat, lon });
      expect(Math.abs(projected.e - e)).toBeLessThan(0.001);
      expect(Math.abs(projected.n - n)).toBeLessThan(0.001);
    }
  });
});

describe("window sampling", () => {
  const window: RasterWindow = { left: 100, top: 200, resX: 2, resY: 2, cols: 3, rows: 3, noData: -32767,
    data: Float32Array.of(0, 10, 20, 30, 40, 50, 60, 70, -32767) };

  it("treats values as pixel centres and interpolates between them", () => {
    expect(sampleWindow(window, 101, 199)).toBe(0);
    expect(sampleWindow(window, 102, 199)).toBe(5);
    expect(sampleWindow(window, 101, 198)).toBe(15);
    expect(sampleWindow(window, 102, 198)).toBe(20);
  });

  it("never fills gaps or extrapolates", () => {
    expect(sampleWindow(window, 104, 196)).toBeNull();
    expect(sampleWindow(window, 100.5, 199)).toBeNull();
    expect(sampleWindow(window, 106, 199)).toBeNull();
  });

  it("round-trips through the stored extract", () => {
    const path = join(mkdtempSync(join(tmpdir(), "extract-")), "e.gz");
    writeFileSync(path, encodeExtract(window));
    expect(readExtract(path)).toEqual(window);
  });
});

describe("local terrain grid", () => {
  const plane = (e: number, n: number) => 50 + (e - toSource(ORIGIN).e) * 0.05 + (n - toSource(ORIGIN).n) * 0.02;
  const bounds = { minX: -200, minZ: -200, maxX: 200, maxZ: 200 };

  it("is relative to the source height at the origin and keeps positions aligned", () => {
    const grid = terrainFromSource(planeWindow(plane), bounds);
    expect(grid.synthetic).toBe(false);
    expect(grid.originElevation).toBeCloseTo(50, 3);
    expect(sampleTerrain(grid, 0, 0)).toBeCloseTo(0, 2);
    for (const [x, z] of [[120, -80], [-150, 130], [60, 60]] as const) {
      const { e, n } = toSource(toLatLon({ x, z }));
      expect(sampleTerrain(grid, x, z) + grid.originElevation!).toBeCloseTo(plane(e, n), 2);
    }
  });

  it("stores whole millimetres, so tiny maths differences between machines cannot change the pack", () => {
    const clean = terrainFromSource(planeWindow(plane), bounds);
    const noisy = terrainFromSource(planeWindow((e, n) => plane(e, n) + 1e-9), bounds);
    expect(noisy.heights).toEqual(clean.heights);
    expect(clean.heights.every((h) => h === Math.fround(Math.round(h * 1000) / 1000) && !Object.is(h, -0))).toBe(true);
  });

  it("fails rather than invent heights where the source has none", () => {
    expect(() => terrainFromSource(planeWindow(plane, 100), bounds)).toThrow("No elevation data");
  });
});

describe("height pass rule", () => {
  it("needs every point within the limit and a small median bias", () => {
    expect(judge([0.1, -0.1, 0.05, -0.5, 0.5], 0.5, 0.2).pass).toBe(true);
    expect(judge([0.1, -0.1, 0.05, 0, 0.5001], 0.5, 0.2).pass).toBe(false);
    // A constant bias passes each point but not the median.
    expect(judge([0.3, 0.3, 0.3, 0.3, 0.3], 0.5, 0.2).pass).toBe(false);
    expect(judge([0.1, 0.1, null, 0.1, 0.1], 0.5, 0.2).pass).toBe(false);
    expect(judge([], 0.5, 0.2).pass).toBe(false);
  });
});
