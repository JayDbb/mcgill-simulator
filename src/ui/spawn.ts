import { toLocal } from "../core/coords.ts";

const ARTS = toLocal({ lat: 45.505233, lon: -73.577635 });
const RODDICK = toLocal({ lat: 45.50337, lon: -73.57468 });

/**
 * New players spawn on Lower Field near Roddick Gates (SPEC §4.2),
 * facing the Arts Building. A building starts just south-east of here: the spot leaves the
 * Explore camera its full distance behind the player.
 */
export const PLAY_SPAWN = {
  x: RODDICK.x - 24,
  z: RODDICK.z + 6,
  facing: Math.atan2(ARTS.x - (RODDICK.x - 24), -(ARTS.z - (RODDICK.z + 6))),
} as const;

/** Short eased cut from the title camera into Explore (SPEC §4.2). */
export const TITLE_TRANSITION_SECONDS = 0.85;

export function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
}
