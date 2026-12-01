/**
 * Building heights from the surface model (DSM) minus the terrain model (DTM),
 * both on the same 1 m grid. The constants below were fixed before any estimate
 * was compared with OSM tags; do not tune them to improve that comparison.
 */
import { toLatLon } from "../../../src/core/coords.ts";
import { closestOnSegment, pointInRings, type Ring } from "../../../src/core/geometry2d.ts";
import { toSource } from "./projection.ts";
import type { RasterWindow } from "./raster.ts";

export const SURFACE_RULES = {
  /** Pixel centres this close to any wall, outer or hole, are ignored: mixed pixels and the 1-2 m datum offset. */
  edgeShrink: 1.5,
  /** Fewer remaining pixels than this give no estimate. */
  minPixels: 20,
  /** Both rasters must have data for at least this share of those pixels. */
  minValidShare: 0.9,
  /** Pixels lower than this above the ground are not counted as roof. */
  minRoof: 2,
  /** At least this share must be roof; otherwise the footprint is mostly open ground in the survey. */
  minRoofShare: 0.5,
  /** The height is this percentile of the roof pixels: it ignores spires, plant rooms and some overhanging canopy. */
  percentile: 75,
  /** Estimates outside this range are rejected, in metres. */
  minHeight: 2.5,
  maxHeight: 220,
  /** A building is listed for review (not rejected) when (p75 - p25) / p75 exceeds this. */
  reviewSpread: 0.5,
} as const;

export type SurfaceRejection = "too-few-pixels" | "missing-data" | "mostly-ground" | "implausible";

export interface SurfaceEstimate {
  /** Metres to 0.1, or null when rejected. */
  height: number | null;
  rejected?: SurfaceRejection;
  /** Pixel centres left after shrinking the footprint. */
  pixels: number;
  /** Share of pixels with data that are at least minRoof above the ground. */
  roofShare?: number;
  /** (p75 - p25) / p75 of the roof pixels. A large value suggests mixed roof levels or trees. */
  spread?: number;
}

/** Linear interpolation between closest ranks; `sorted` must be ascending and non-empty. */
export function percentile(sorted: ArrayLike<number>, p: number): number {
  const at = ((sorted.length - 1) * p) / 100;
  const low = Math.floor(at);
  const high = Math.min(low + 1, sorted.length - 1);
  return sorted[low]! + (sorted[high]! - sorted[low]!) * (at - low);
}

const toMillimetre = (metres: number): number => Math.round(metres * 1000) / 1000 + 0;

/**
 * Footprint rings in metres east and south of the window's upper-left corner.
 * Rounded to millimetres so that every machine selects the same pixels.
 */
export function toWindowRings(rings: readonly Float32Array[], window: RasterWindow): number[][] {
  return rings.map((ring) => {
    const out: number[] = [];
    for (let i = 0; i < ring.length; i += 2) {
      const { e, n } = toSource(toLatLon({ x: ring[i]!, z: ring[i + 1]! }));
      out.push(toMillimetre(e - window.left), toMillimetre(window.top - n));
    }
    return out;
  });
}

function nearWall(x: number, y: number, rings: readonly Ring[], distance: number): boolean {
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const c = closestOnSegment(x, y, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
      if ((x - c.x) ** 2 + (y - c.z) ** 2 < distance ** 2) return true;
    }
  }
  return false;
}

/**
 * `rings` come from toWindowRings. Holes are excluded by the even-odd rule.
 * Pixels outside the window count as missing data.
 */
export function estimateHeight(dsm: RasterWindow, dtm: RasterWindow, rings: readonly Ring[]): SurfaceEstimate {
  const { resX, resY, cols, rows } = dtm;
  const xs = rings.flatMap((r) => Array.from(r).filter((_, i) => i % 2 === 0));
  const ys = rings.flatMap((r) => Array.from(r).filter((_, i) => i % 2 === 1));
  const valid = (window: RasterWindow, index: number): number | null => {
    const value = window.data[index]!;
    return Number.isFinite(value) && value !== window.noData ? value : null;
  };

  let pixels = 0;
  const above: number[] = [];
  for (let r = Math.floor(Math.min(...ys) / resY); r <= Math.floor(Math.max(...ys) / resY); r++) {
    for (let c = Math.floor(Math.min(...xs) / resX); c <= Math.floor(Math.max(...xs) / resX); c++) {
      const x = (c + 0.5) * resX;
      const y = (r + 0.5) * resY;
      if (!pointInRings(x, y, rings) || nearWall(x, y, rings, SURFACE_RULES.edgeShrink)) continue;
      pixels++;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const top = valid(dsm, r * cols + c);
      const ground = valid(dtm, r * cols + c);
      if (top !== null && ground !== null) above.push(top - ground);
    }
  }
  const reject = (rejected: SurfaceRejection, roofShare?: number): SurfaceEstimate =>
    ({ height: null, rejected, pixels, ...(roofShare === undefined ? {} : { roofShare }) });
  if (pixels < SURFACE_RULES.minPixels) return reject("too-few-pixels");
  if (above.length < pixels * SURFACE_RULES.minValidShare) return reject("missing-data");
  const roof = above.filter((h) => h >= SURFACE_RULES.minRoof).sort((a, b) => a - b);
  const roofShare = roof.length / above.length;
  if (roofShare < SURFACE_RULES.minRoofShare) return reject("mostly-ground", roofShare);
  const top = percentile(roof, SURFACE_RULES.percentile);
  const height = Math.round(top * 10) / 10;
  if (height < SURFACE_RULES.minHeight || height > SURFACE_RULES.maxHeight) return reject("implausible", roofShare);
  return { height, pixels, roofShare, spread: (top - percentile(roof, 25)) / top };
}
