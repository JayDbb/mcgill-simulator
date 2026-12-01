/** The text clue: built from the pack's own data, for anyone who cannot use the picture. Pure; strings are added in whereis.ts. */
import { bearingTo } from "../wayfinding/navigation.ts";
import type { Place } from "../wayfinding/places.ts";

export type Compass = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
export const COMPASS: readonly Compass[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
/** Within this many metres of the campus centre, "the middle of the campus" says more than a direction. */
export const MIDDLE_METRES = 60;
export const NEAR_METRES = 150;

export interface HintParts {
  kind: Place["kind"];
  /** Longest side of the footprint, to the nearest 10 m. */
  size: number;
  where: Compass | "centre";
  /** The closest other place, how far from it and in which direction the answer lies. */
  near: { name: string; distance: number; dir: Compass } | null;
}

const tens = (metres: number): number => Math.max(10, Math.round(metres / 10) * 10);

export function compassOf(fromX: number, fromZ: number, toX: number, toZ: number): Compass {
  const turn = (bearingTo(fromX, fromZ, toX, toZ) + 2 * Math.PI) % (2 * Math.PI);
  return COMPASS[Math.round(turn / (Math.PI / 4)) % 8]!;
}

export function hintParts(place: Place, others: readonly Place[], centre: { x: number; z: number }): HintParts {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const ring of place.rings) {
    for (let i = 0; i < ring.length; i += 2) {
      minX = Math.min(minX, ring[i]!);
      maxX = Math.max(maxX, ring[i]!);
      minZ = Math.min(minZ, ring[i + 1]!);
      maxZ = Math.max(maxZ, ring[i + 1]!);
    }
  }
  const away = Math.hypot(place.x - centre.x, place.z - centre.z);
  let near: HintParts["near"] = null;
  let best = NEAR_METRES;
  for (const other of others) {
    if (other === place || other.name === place.name) continue;
    const d = Math.hypot(other.x - place.x, other.z - place.z);
    if (d <= best) {
      best = d;
      near = { name: other.name, distance: tens(d), dir: compassOf(other.x, other.z, place.x, place.z) };
    }
  }
  return {
    kind: place.kind,
    size: tens(Math.max(maxX - minX, maxZ - minZ)),
    where: away < MIDDLE_METRES ? "centre" : compassOf(centre.x, centre.z, place.x, place.z),
    near,
  };
}
