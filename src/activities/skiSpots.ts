/**
 * Ski starts on open ground of the real terrain, found by running the ski physics over the world
 * pack (clear of buildings, props, fences and water, away from mapped roads at the start and long
 * enough to be fun); `tests/ski-spots.test.ts` re-checks that and that each is reachable on foot.
 * Downhill starts face the fall line of a snowy slope; cross-country starts are flat or gently
 * rolling ground where pole pushes carry a skier a long way. These are game spots only: nothing
 * here says that skiing is allowed at the real place.
 */
import type { SkiMode } from "./ski.ts";

export interface SkiSpot {
  id: "lowerField" | "sherbrooke" | "mountain" | "fieldLoop" | "meadow";
  kind: SkiMode;
  /** Where the run starts, in local metres. */
  x: number;
  z: number;
  /** The way down, or the way along, in the player's facing convention. */
  yaw: number;
}

export const SKI_SPOTS: readonly SkiSpot[] = [
  { id: "lowerField", kind: "downhill", x: -161.7, z: -54, yaw: 1.62 },
  { id: "sherbrooke", kind: "downhill", x: -179.7, z: 6, yaw: 2.21 },
  { id: "mountain", kind: "downhill", x: -521.7, z: -102, yaw: 2.17 },
  { id: "fieldLoop", kind: "crossCountry", x: 12, z: 20, yaw: 5.5 },
  { id: "meadow", kind: "crossCountry", x: -268, z: -132, yaw: 5.5 },
];

/** How close to the start a walker has to be to put the skis on. */
export const SKI_REACH = 4;

/** The sign stands to the left of the start, out of the skier's way. */
export function skiSignPosition(spot: SkiSpot): { x: number; z: number } {
  return { x: spot.x - Math.cos(spot.yaw) * 2.4, z: spot.z - Math.sin(spot.yaw) * 2.4 };
}

export function nearestSkiSpot(x: number, z: number, reach = SKI_REACH): SkiSpot | null {
  let best: SkiSpot | null = null;
  let bestDistance = reach;
  for (const spot of SKI_SPOTS) {
    const distance = Math.hypot(x - spot.x, z - spot.z);
    if (distance <= bestDistance) {
      best = spot;
      bestDistance = distance;
    }
  }
  return best;
}
