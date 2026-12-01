import { closestOnSegment, pointInRings } from "../../core/geometry2d.ts";
import type { Place } from "./places.ts";

/** Within this many metres of the footprint (or inside it) the player has arrived. */
export const ARRIVE_METRES = 15;

/** Heading from (ax, az) to (bx, bz) in the game's convention: 0 faces north (-z), clockwise positive. */
export function bearingTo(ax: number, az: number, bx: number, bz: number): number {
  return Math.atan2(bx - ax, -(bz - az));
}

/** Turn needed from `heading` to face `bearing`, in (-pi, pi]; positive is clockwise (to the right). */
export function relativeBearing(bearing: number, heading: number): number {
  let delta = (bearing - heading) % (2 * Math.PI);
  if (delta > Math.PI) delta -= 2 * Math.PI;
  else if (delta <= -Math.PI) delta += 2 * Math.PI;
  return delta;
}

/** Straight-line metres from a point to the nearest part of the footprint, 0 inside it. */
export function distanceToPlace(place: Pick<Place, "rings">, x: number, z: number): number {
  if (pointInRings(x, z, place.rings)) return 0;
  let best = Infinity;
  for (const ring of place.rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
      best = Math.min(best, Math.hypot(x - c.x, z - c.z));
    }
  }
  return best;
}

export function arrived(place: Pick<Place, "rings">, x: number, z: number): boolean {
  return distanceToPlace(place, x, z) <= ARRIVE_METRES;
}

export function formatDistance(metres: number): string {
  return metres < 999.5 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;
}
