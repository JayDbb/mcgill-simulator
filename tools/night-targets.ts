/**
 * ART-117: what "readable at night" means, in 0-255 Rec. 709 luma of the screenshot pixels
 * (960x540, headless Chrome, pixel pass on). Measured by tools/night-luma.ts. Dusk at the same
 * poses reads 33 to 135 for the ground, so night stays clearly darker while the ground never
 * falls near the black floor (about 5 before the fix).
 */
export const NIGHT_TARGETS = {
  /** Mean luma of the ground strip (lowest 28 percent of the frame, avatar excluded). */
  minGroundMean: 24,
  /** 5th percentile of the same pixels: deep shadow may be dark, not black. */
  minGroundP5: 9,
  /** Mean luma of the avatar. */
  minAvatarMean: 60,
  /** The avatar must differ from the ground right around it by this much, lighter or darker. */
  minAvatarContrast: 10,
  /** CPU light model (tests/night-readable.test.ts): linear luma of the light on an upward floor, and on a vertical face. */
  minFloorLight: 0.12,
  minFaceLight: 0.04,
} as const;

interface Stat { mean: number; p5: number; n: number }
export interface LumaRow { time: string; season: string; weather: string; spot: string; ground: Stat; avatar: Stat; ring: Stat }

/** What a row misses, as readable lines. */
export function violations(row: LumaRow): string[] {
  const at = `${row.time} ${row.season} ${row.weather} ${row.spot}`;
  const out: string[] = [];
  if (row.ground.mean < NIGHT_TARGETS.minGroundMean) out.push(`${at}: ground mean ${row.ground.mean.toFixed(1)} < ${NIGHT_TARGETS.minGroundMean}`);
  if (row.ground.p5 < NIGHT_TARGETS.minGroundP5) out.push(`${at}: ground p5 ${row.ground.p5.toFixed(1)} < ${NIGHT_TARGETS.minGroundP5}`);
  if (row.avatar.mean < NIGHT_TARGETS.minAvatarMean) out.push(`${at}: avatar mean ${row.avatar.mean.toFixed(1)} < ${NIGHT_TARGETS.minAvatarMean}`);
  const contrast = Math.abs(row.avatar.mean - row.ring.mean);
  if (contrast < NIGHT_TARGETS.minAvatarContrast) out.push(`${at}: avatar contrast ${contrast.toFixed(1)} < ${NIGHT_TARGETS.minAvatarContrast}`);
  return out;
}
