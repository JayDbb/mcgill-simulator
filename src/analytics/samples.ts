/** FEAT-308.6: coarse campus samples during active play only — area totals, never a path. */

export const CAMPUS_GRID_METERS = 40;

export function quantizeCampus(x: number, z: number, grid = CAMPUS_GRID_METERS): { areaX: number; areaZ: number } {
  return {
    areaX: Math.floor(x / grid),
    areaZ: Math.floor(z / grid),
  };
}

export type CampusSampleMode = "foot" | "bike";

/**
 * Call from the frame loop at a low rate. Returns a sample payload when due, else null.
 * Caller must only invoke while analytics.isActivePlay().
 */
export class CampusSampler {
  private readonly intervalMs: number;
  private readonly now: () => number;
  private lastAt = 0;

  constructor(options: { intervalMs?: number; now?: () => number } = {}) {
    // 15–30 s of active play between samples.
    this.intervalMs = options.intervalMs ?? 20_000;
    this.now = options.now ?? Date.now;
  }

  maybeSample(x: number, z: number, mode: CampusSampleMode): { area_x: number; area_z: number; mode: CampusSampleMode } | null {
    const at = this.now();
    if (this.lastAt !== 0 && at - this.lastAt < this.intervalMs) return null;
    this.lastAt = at;
    const { areaX, areaZ } = quantizeCampus(x, z);
    return { area_x: areaX, area_z: areaZ, mode };
  }
}
