import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toLatLon } from "../src/core/coords.ts";
import type { TerrainGrid } from "../src/world/types.ts";
import {
  evaluatePoint, expectedGround, judgePlan, sampleDisc, toleranceFor, validatePlan, type Checkpoint, type Plan,
} from "../tools/checkpoints.ts";

/** Synthetic terrain: 4 m cells over +-200 m, heights = slope * x (east rise) relative to an origin elevation. */
function plane(slope: number, originElevation: number, cellSize = 4, half = 200): TerrainGrid {
  const cols = (2 * half) / cellSize + 1;
  const heights = new Float32Array(cols * cols);
  for (let r = 0; r < cols; r++) for (let c = 0; c < cols; c++) heights[r * cols + c] = slope * (-half + c * cellSize);
  return { minX: -half, minZ: -half, cellSize, cols, rows: cols, heights, synthetic: false, originElevation };
}

const point = (over: Partial<Checkpoint> = {}): Checkpoint => ({
  id: "T1", sourceUrl: "https://example.org/a", retrievedAt: "2026-12-02", publishedHeight: 50.0,
  accuracy: "test", position: toLatLon({ x: 0, z: 0 }), radiusMetres: 10, grid: "inner",
  markAboveGround: 0.5, markAboveGroundSigma: 0.3, heightSigma: 0.1, gridSigma: 0.4, notes: "", ...over,
});

describe("expected ground and tolerance", () => {
  it("subtracts the mark height above ground, and adds the depth of a mark below it", () => {
    expect(expectedGround(point())).toBeCloseTo(49.5, 9);
    expect(expectedGround(point({ markAboveGround: -1.5 }))).toBeCloseTo(51.5, 9);
  });
  it("is the factor times the root sum of squares, rounded up to 0.1 m", () => {
    // hypot(0.1, 0.3, 0.4) = 0.5099, times 2 = 1.0198 -> 1.1
    expect(toleranceFor(point(), 2)).toBe(1.1);
    // hypot(0.3, 0.4, 0) = 0.5 exactly, times 2 = 1.0 must not round up to 1.1
    expect(toleranceFor(point({ heightSigma: 1e-12, markAboveGroundSigma: 0.3, gridSigma: 0.4 }), 2)).toBe(1);
  });
});

describe("sampleDisc", () => {
  it("adds the origin elevation and covers the disc symmetrically", () => {
    const h = sampleDisc(plane(0, 30), toLatLon({ x: 0, z: 0 }), 10);
    expect(h.length).toBeGreaterThan(70);
    expect(h.every((v) => Math.abs(v - 30) < 1e-4)).toBe(true);
  });
  it("sees the slope inside the radius", () => {
    const h = sampleDisc(plane(0.1, 30), toLatLon({ x: 0, z: 0 }), 10);
    expect(Math.min(...h)).toBeCloseTo(29, 1);
    expect(Math.max(...h)).toBeCloseTo(31, 1);
  });
  it("refuses a disc that leaves the grid or terrain without an origin elevation", () => {
    expect(() => sampleDisc(plane(0, 30), toLatLon({ x: 195, z: 0 }), 10)).toThrow(/not inside/);
    const synthetic = { ...plane(0, 30), originElevation: undefined };
    expect(() => sampleDisc(synthetic, toLatLon({ x: 0, z: 0 }), 10)).toThrow(/origin elevation/);
  });
});

describe("evaluatePoint", () => {
  it("passes a terrain equal to the expected ground, with zero errors", () => {
    const r = evaluatePoint(point(), sampleDisc(plane(0, 49.5), point().position, 10), 2);
    expect(r.pass).toBe(true);
    expect(Math.abs(r.median)).toBeLessThan(1e-4);
    expect(r.closest).toBeLessThan(1e-4);
  });
  it("reports signed errors: terrain above the expected ground is positive", () => {
    const r = evaluatePoint(point(), sampleDisc(plane(0, 52.0), point().position, 10), 2);
    expect(r.min).toBeCloseTo(2.5, 3);
    expect(r.median).toBeCloseTo(2.5, 3);
    expect(r.max).toBeCloseTo(2.5, 3);
    expect(r.pass).toBe(false); // 2.5 m > 1.1 m
  });
  it("detects a datum-sized shift beyond the tolerance and ignores one inside it", () => {
    const flat = (origin: number) => evaluatePoint(point(), sampleDisc(plane(0, origin), point().position, 10), 2);
    expect(flat(49.5 + 1.0).pass).toBe(true);
    expect(flat(49.5 + 1.2).pass).toBe(false);
    expect(flat(49.5 - 1.2).pass).toBe(false);
  });
  it("accepts a sloping terrain when the reference matches some place in the disc, but the median shows the offset", () => {
    // Terrain rises 0.2 m per metre across +-10 m: heights 47.5 .. 51.5 around 49.5 (origin 49.5)
    const r = evaluatePoint(point(), sampleDisc(plane(0.2, 49.5), point().position, 10), 2);
    expect(r.min).toBeCloseTo(-2, 1);
    expect(r.max).toBeCloseTo(2, 1);
    expect(r.pass).toBe(true);
    const shifted = evaluatePoint(point(), sampleDisc(plane(0.2, 49.5 + 3.5), point().position, 10), 2);
    expect(shifted.min).toBeCloseTo(1.5, 1); // closest is still 1.5 m off
    expect(shifted.pass).toBe(false);
  });
  it("throws when there are no samples", () => {
    expect(() => evaluatePoint(point(), [], 2)).toThrow(/no samples/);
  });
});

describe("judgePlan", () => {
  const result = (median: number, pass = true) => ({
    id: "x", expected: 0, tolerance: 1, samples: 1, min: median, median, max: median, closest: Math.abs(median), pass,
  });
  it("uses the median of the point medians, not the mean", () => {
    const v = judgePlan([result(0.1), result(-0.1), result(0.2), result(0.0), result(4.0)], 0.5);
    expect(v.medianOfMedians).toBeCloseTo(0.1, 9);
    expect(v.pass).toBe(true); // one gross outlier does not move the median; the point test catches it
  });
  it("fails on a systematic bias even if every point passes", () => {
    const v = judgePlan([0.9, 0.8, 0.9, 0.7, 0.95].map((m) => result(m)), 0.5);
    expect(v.allPointsPass).toBe(true);
    expect(v.medianPass).toBe(false);
    expect(v.pass).toBe(false);
  });
  it("fails if any point fails", () => {
    const v = judgePlan([result(0), result(0), result(0), result(0), result(0, false)], 0.5);
    expect(v.pass).toBe(false);
  });
});

describe("the committed plan", () => {
  const plan = JSON.parse(readFileSync("docs/provenance/height-checkpoints.json", "utf8")) as Plan;
  it("is well formed and not yet approved", () => {
    expect(validatePlan(plan)).toEqual([]);
    expect(plan.status.startsWith("approved")).toBe(false);
  });
  it("does not duplicate a mark or use a destroyed one", () => {
    expect(plan.points.map((p) => p.id)).not.toContain("70L1244");
  });
  it("rejects a malformed plan", () => {
    const bad = { ...plan, points: plan.points.slice(1).concat({ ...plan.points[1]!, radiusMetres: 0 }) };
    expect(validatePlan(bad).join(" ")).toMatch(/unique/);
    expect(validatePlan(bad).join(" ")).toMatch(/radiusMetres/);
  });
});
