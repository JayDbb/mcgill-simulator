/**
 * Pure logic of the DATA-002.2 height check against surveyed marks: plan validation, the
 * tolerance rule, sampling the terrain inside each placement radius and the verdict.
 * No file or network access, so tests/checkpoints.test.ts can run it on synthetic terrain.
 * The runner is tools/check-checkpoints.ts. Method and reasoning: docs/provenance/height-checkpoints.md.
 */
import { toLocal, type LatLon } from "../src/core/coords.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import type { TerrainGrid } from "../src/world/types.ts";

export interface Checkpoint {
  id: string;
  sourceUrl: string;
  /** ISO date the station page was read. */
  retrievedAt: string;
  /** Published orthometric height of the mark, CGVD2013, metres. */
  publishedHeight: number;
  /** What the page says about accuracy; text, because the pages give no number. */
  accuracy: string;
  /** Where the mark was placed from its written description: the centre of the uncertainty disc. */
  position: LatLon;
  radiusMetres: number;
  /** Which terrain grid is sampled: the 4 m campus grid or the 16 m outer grid. */
  grid: "inner" | "outer";
  /** Nominal height of the mark above the ground beside it; negative when the mark is below ground. */
  markAboveGround: number;
  /** One-sigma uncertainty of that offset. */
  markAboveGroundSigma: number;
  /** One-sigma uncertainty of the published height itself. */
  heightSigma: number;
  /** One-sigma allowance for what the terrain grid cannot represent (smoothing, walls, terraces). */
  gridSigma: number;
  notes: string;
}

export interface Plan {
  /** Measuring is refused unless this starts with "approved". */
  status: string;
  /** Multiple of the combined one-sigma used for each point's tolerance. */
  toleranceFactor: number;
  medianToleranceMetres: number;
  points: Checkpoint[];
}

/** Ground height the terrain should have at the mark, CGVD2013. */
export const expectedGround = (p: Checkpoint): number => p.publishedHeight - p.markAboveGround;

/** The point's own tolerance in metres: factor times the root sum of squares of its uncertainties, up to 0.1 m. */
export function toleranceFor(p: Checkpoint, factor: number): number {
  const sigma = Math.hypot(p.heightSigma, p.markAboveGroundSigma, p.gridSigma);
  return Math.ceil(factor * sigma * 10 - 1e-9) / 10;
}

export function validatePlan(plan: Plan): string[] {
  const errors: string[] = [];
  if (plan.points.length !== 5) errors.push("exactly five checkpoints are required");
  if (new Set(plan.points.map((p) => p.id)).size !== plan.points.length) errors.push("checkpoint ids must be unique");
  if (!(plan.toleranceFactor > 0)) errors.push("toleranceFactor must be positive");
  if (!(plan.medianToleranceMetres > 0)) errors.push("medianToleranceMetres must be positive");
  for (const p of plan.points) {
    const finite = [p.publishedHeight, p.position.lat, p.position.lon, p.markAboveGround];
    if (!finite.every(Number.isFinite)) errors.push(`${p.id}: a number is missing or not finite`);
    for (const [name, v] of [["radiusMetres", p.radiusMetres], ["markAboveGroundSigma", p.markAboveGroundSigma],
      ["heightSigma", p.heightSigma], ["gridSigma", p.gridSigma]] as const) {
      if (!(v > 0)) errors.push(`${p.id}: ${name} must be positive`);
    }
    if (p.grid !== "inner" && p.grid !== "outer") errors.push(`${p.id}: grid must be "inner" or "outer"`);
    if (!/^https:\/\/\S+$/.test(p.sourceUrl) || !/^\d{4}-\d{2}-\d{2}$/.test(p.retrievedAt)) {
      errors.push(`${p.id}: sourceUrl and retrievedAt (YYYY-MM-DD) are required`);
    }
  }
  return errors;
}

/**
 * Elevations (CGVD2013, metres) of the terrain at lattice points inside the disc, `step` metres apart.
 * Throws when the disc leaves the grid, because sampling clamps at the edge and would invent heights.
 */
export function sampleDisc(grid: TerrainGrid, centre: LatLon, radius: number, step = 2): number[] {
  if (grid.originElevation === undefined) throw new Error("the grid has no origin elevation (synthetic terrain)");
  const c = toLocal(centre);
  const maxX = grid.minX + (grid.cols - 1) * grid.cellSize;
  const maxZ = grid.minZ + (grid.rows - 1) * grid.cellSize;
  if (c.x - radius < grid.minX || c.x + radius > maxX || c.z - radius < grid.minZ || c.z + radius > maxZ) {
    throw new Error("the placement disc is not inside the terrain grid");
  }
  const out: number[] = [];
  const n = Math.ceil(radius / step);
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const dx = i * step;
      const dz = j * step;
      if (dx * dx + dz * dz <= radius * radius) out.push(sampleTerrain(grid, c.x + dx, c.z + dz) + grid.originElevation);
    }
  }
  return out;
}

const median = (sorted: number[]): number => {
  const m = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[m]! : (sorted[m - 1]! + sorted[m]!) / 2;
};

export interface PointResult {
  id: string;
  expected: number;
  tolerance: number;
  samples: number;
  /** Signed errors, terrain minus expected ground, over the disc. */
  min: number;
  median: number;
  max: number;
  /** Smallest absolute error over the disc: is the reference consistent with some place the mark may be? */
  closest: number;
  pass: boolean;
}

/**
 * A point passes when some place inside its disc has terrain within the tolerance of the expected ground:
 * the position is only known to the radius, so the mark may be anywhere in it. The median signed error
 * (the centre-of-disc estimate) feeds the overall median test.
 */
export function evaluatePoint(p: Checkpoint, elevations: number[], factor: number): PointResult {
  if (!elevations.length) throw new Error(`${p.id}: no samples inside the disc`);
  const expected = expectedGround(p);
  const errors = elevations.map((h) => h - expected).sort((a, b) => a - b);
  const closest = Math.min(...errors.map(Math.abs));
  const tolerance = toleranceFor(p, factor);
  return {
    id: p.id, expected, tolerance, samples: errors.length,
    min: errors[0]!, median: median(errors), max: errors[errors.length - 1]!,
    closest, pass: closest <= tolerance,
  };
}

export interface Verdict {
  medianOfMedians: number;
  medianPass: boolean;
  allPointsPass: boolean;
  pass: boolean;
}

export function judgePlan(results: PointResult[], medianTolerance: number): Verdict {
  const medianOfMedians = median(results.map((r) => r.median).sort((a, b) => a - b));
  const medianPass = Math.abs(medianOfMedians) <= medianTolerance;
  const allPointsPass = results.every((r) => r.pass);
  return { medianOfMedians, medianPass, allPointsPass, pass: medianPass && allPointsPass };
}
