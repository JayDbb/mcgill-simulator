import { toLocal } from "../core/coords.ts";

const ARTS = toLocal({ lat: 45.505233, lon: -73.577635 });
/** Roddick Gates entrance pose (same spot as `?pose=gates`), on Sherbrooke pavement. */
const GATES = toLocal({ lat: 45.50362, lon: -73.57443 });
/**
 * Nudge from the gates camera eye onto walkable paving just outside the drive, clear of
 * the colonnade columns and the street basins.
 */
const SPAWN_NUDGE = { x: -6.5, z: -8.5 };

/**
 * New players (guests and new sessions) spawn at the Roddick Gates entrance on Sherbrooke
 * (SPEC §4.2), on the walkable pavement just outside the gates, facing up the avenue toward
 * the Arts Building.
 */
export const PLAY_SPAWN = {
  x: GATES.x + SPAWN_NUDGE.x,
  z: GATES.z + SPAWN_NUDGE.z,
  facing: Math.atan2(ARTS.x - (GATES.x + SPAWN_NUDGE.x), -(ARTS.z - (GATES.z + SPAWN_NUDGE.z))),
} as const;

/** Short eased cut from the title camera into Explore (SPEC §4.2). */
export const TITLE_TRANSITION_SECONDS = 0.85;

export function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
}
