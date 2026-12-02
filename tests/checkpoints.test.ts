import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toLatLon } from "../src/core/coords.ts";
import type { TerrainGrid } from "../src/world/types.ts";
import {
  approvalProblems, evaluatePoint, expectedGround, judgePlan, planHash, sampleDisc, toleranceFor, validatePlan,
  type Checkpoint, type Plan,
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
  it("decides on the median over the disc, not on the closest spot", () => {
    // Terrain rises 0.2 m per metre across +-10 m: errors -2 .. +2 around a median of 0 (origin 49.5)
    const r = evaluatePoint(point(), sampleDisc(plane(0.2, 49.5), point().position, 10), 2);
    expect(r.min).toBeCloseTo(-2, 1);
    expect(r.max).toBeCloseTo(2, 1);
    expect(r.pass).toBe(true);
    // Shifted up 3.5 m: some spot is still only 1.5 m off (closest), but the median is 3.5 m off, so it fails.
    const shifted = evaluatePoint(point(), sampleDisc(plane(0.2, 49.5 + 3.5), point().position, 10), 2);
    expect(shifted.closest).toBeCloseTo(1.5, 1);
    expect(shifted.median).toBeCloseTo(3.5, 1);
    expect(shifted.pass).toBe(false);
    // Shifted up 1.0 m with the same slope: closest is near 0 (information only), median 1.0 passes at 1.1 m.
    const near = evaluatePoint(point(), sampleDisc(plane(0.2, 49.5 + 1.0), point().position, 10), 2);
    expect(near.closest).toBeLessThan(0.3);
    expect(near.pass).toBe(true);
  });
  it("carries the grid so fine-grid points can be reported separately", () => {
    expect(evaluatePoint(point({ grid: "outer" }), [49.5], 2).grid).toBe("outer");
  });
  it("throws when there are no samples", () => {
    expect(() => evaluatePoint(point(), [], 2)).toThrow(/no samples/);
  });
});

describe("judgePlan", () => {
  const result = (median: number, pass = true, grid: "inner" | "outer" = "outer") => ({
    id: "x", expected: 0, tolerance: 1, samples: 1, min: median, median, max: median, closest: Math.abs(median), grid, pass,
  });
  it("uses the median of the point medians, not the mean", () => {
    const v = judgePlan([0.1, -0.1, 0.2, 0.0, 0.05, 4.0].map((m) => result(m)), 0.5);
    expect(v.medianOfMedians).toBeCloseTo(0.075, 9);
    expect(v.pass).toBe(true); // one gross outlier does not move the median; the point test catches it
  });
  it("fails on a systematic bias even if every point passes", () => {
    const v = judgePlan([1.2, 1.1, 1.3, 1.1, 1.0, 1.4].map((m) => result(m)), 1.0);
    expect(v.allPointsPass).toBe(true);
    expect(v.medianPass).toBe(false);
    expect(v.pass).toBe(false);
  });
  it("fails if any point fails", () => {
    const v = judgePlan([result(0), result(0), result(0), result(0), result(0), result(0, false)], 0.5);
    expect(v.pass).toBe(false);
  });
  it("reports the fine-grid median separately with no effect on the verdict", () => {
    const v = judgePlan([result(0.6, true, "inner"), result(-0.2, true, "inner"), result(0), result(0), result(0), result(0)], 1.0);
    expect(v.fineGridMedian).toBeCloseTo(0.2, 9);
    expect(v.pass).toBe(true);
    const none = judgePlan([result(0), result(0)], 1.0);
    expect(none.fineGridMedian).toBeNull();
  });
});

describe("the committed plan and its approval gate", () => {
  const plan = JSON.parse(readFileSync("docs/provenance/height-checkpoints.json", "utf8")) as Plan;
  const copy = (): Plan => structuredClone(plan);
  it("is well formed, has six points and none is a destroyed mark", () => {
    expect(validatePlan(plan)).toEqual([]);
    expect(plan.points).toHaveLength(6);
    for (const id of ["70L1244", "70L1299", "69L558"]) expect(plan.points.map((p) => p.id)).not.toContain(id);
  });
  it("is approved and unchanged since approval", () => {
    expect(approvalProblems(plan)).toEqual([]);
  });
  it("refuses when the status is not approved", () => {
    const p = copy();
    p.status = "proposed";
    expect(approvalProblems(p).join(" ")).toMatch(/status/);
  });
  it("refuses when the hash is missing", () => {
    const p = copy();
    delete p.approvedHash;
    expect(approvalProblems(p).join(" ")).toMatch(/missing/);
  });
  it("refuses after a tolerance, a point or a position is edited", () => {
    const edits: ((p: Plan) => void)[] = [
      (p) => { p.medianToleranceMetres = 1.5; },
      (p) => { p.toleranceFactor = 3; },
      (p) => { p.points[0]!.gridSigma += 0.1; },
      (p) => { p.points[2]!.publishedHeight += 0.001; },
      (p) => { p.points[3]!.position.lat += 0.00001; },
      (p) => { p.points[4]!.radiusMetres += 1; },
      (p) => { p.points[1]!.markAboveGround += 0.1; },
    ];
    for (const edit of edits) {
      const p = copy();
      edit(p);
      expect(approvalProblems(p).join(" ")).toMatch(/changed after approval/);
    }
  });
  it("ignores free-text edits and the hash is stable", () => {
    const p = copy();
    p.points[0]!.notes += " extra";
    expect(approvalProblems(p)).toEqual([]);
    expect(planHash(plan)).toMatch(/^[0-9a-f]{64}$/);
    expect(planHash(plan)).toBe(planHash(copy()));
  });
  it("rejects a malformed plan", () => {
    const bad = { ...plan, points: plan.points.slice(1).concat({ ...plan.points[1]!, radiusMetres: 0 }) };
    expect(validatePlan(bad).join(" ")).toMatch(/unique/);
    expect(validatePlan(bad).join(" ")).toMatch(/radiusMetres/);
  });
});
