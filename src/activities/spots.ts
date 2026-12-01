/**
 * Sled runs on open slopes of the real terrain, found by running the sled physics over the world
 * pack: clear of buildings and props, away from mapped roads, and long enough to be fun.
 * `tests/activities-game.test.ts` re-checks that. These are game spots only: nothing here says
 * that sledding is allowed at the real place. The Quad start moved 2 m north when mapped fences
 * became solid: OSM way 1218387362 runs through the old start.
 */
export interface SledSpot {
  id: "lowerField" | "quad" | "south";
  /** Where the run starts, in local metres. */
  x: number;
  z: number;
  /** The way down, in the player's facing convention. */
  yaw: number;
}

export const SLED_SPOTS: readonly SledSpot[] = [
  { id: "lowerField", x: -126.7, z: -48, yaw: 1.96 },
  { id: "quad", x: -156.7, z: -131, yaw: 2.23 },
  { id: "south", x: -46.7, z: 12, yaw: 0.98 },
];

/** How close to the start a walker has to be to sit on the sled. */
export const SPOT_REACH = 4;

/** The sign stands to the left of the start, out of the sled's way. */
export function signPosition(spot: SledSpot): { x: number; z: number } {
  return { x: spot.x - Math.cos(spot.yaw) * 2.4, z: spot.z - Math.sin(spot.yaw) * 2.4 };
}

export function nearestSpot(x: number, z: number, reach = SPOT_REACH): SledSpot | null {
  let best: SledSpot | null = null;
  let bestDistance = reach;
  for (const spot of SLED_SPOTS) {
    const distance = Math.hypot(x - spot.x, z - spot.z);
    if (distance <= bestDistance) {
      best = spot;
      bestDistance = distance;
    }
  }
  return best;
}
