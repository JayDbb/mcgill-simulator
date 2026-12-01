/** Which places the game asks about, and where the camera stands to take each clue picture. Pure. */
import { pointInRings } from "../../core/geometry2d.ts";
import type { Pose } from "../../render/poses.ts";
import { foldText, type Place } from "../wayfinding/places.ts";

/** Roughly the middle of the campus (between the Arts Building and the library) and how far from it places are asked about. */
export const CAMPUS = { x: -150, z: -60, radius: 520 };
/** Footprints smaller than this are sheds and kiosks, too small to recognise. */
export const MIN_FOOTPRINT_M2 = 250;
/** The hand-built landmarks are asked about even when small, like the gates. */
export const MIN_HERO_FOOTPRINT_M2 = 30;
/** Two places this close are never asked in one game while others are left. */
export const MIN_SPACING = 60;
export const HERO_WEIGHT = 4;

/** Landmarks built by hand in the game: these come up more often. Folded names, substring match. */
const HEROES = [
  "arts building", "redpath museum", "leacock building", "mclennan library", "redpath library", "burnside hall",
  "roddick gates", "james administration", "macdonald engineering", "mcintyre medical", "morrice hall",
  "strathcona anatomy", "redpath hall", "lower field",
];

/** Street numbers, hotels, shops and towers: named in OpenStreetMap but not places a visitor learns. */
const NOT_A_LANDMARK =
  /^\d|hotel|apartment|\btowers?\b|^tour |wealth|ltee|consolato|institut italien|^nike|best western|^complexe|^place |chateau|^le |^la |^les |^maison |^campus1|^edifice|^bmo|student residence|^pavillion /;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function footprint(place: Pick<Place, "rings">): number {
  let total = 0;
  for (const ring of place.rings) {
    const n = ring.length / 2;
    let sum = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) sum += ring[j * 2]! * ring[i * 2 + 1]! - ring[i * 2]! * ring[j * 2 + 1]!;
    total += Math.abs(sum / 2);
  }
  return total;
}

export function isHero(place: Pick<Place, "folded">): boolean {
  return HEROES.some((hero) => place.folded.includes(hero));
}

/** Named places near the campus that are big enough to see and distinctive enough to ask about. */
export function eligiblePlaces(places: readonly Place[], centre: { x: number; z: number; radius: number } = CAMPUS): Place[] {
  return places.filter(
    (place) =>
      !NOT_A_LANDMARK.test(foldText(place.name)) &&
      footprint(place) >= (isHero(place) ? MIN_HERO_FOOTPRINT_M2 : MIN_FOOTPRINT_M2) &&
      Math.hypot(place.x - centre.x, place.z - centre.z) <= centre.radius,
  );
}

/** `count` different places, drawn with weight so that the hand-built landmarks come up more, and spread apart. */
export function pickRounds(pool: readonly Place[], rng: () => number, count = 10): Place[] {
  const left = [...pool];
  const picked: Place[] = [];
  while (picked.length < count && left.length > 0) {
    const apart = left.filter((place) => picked.every((p) => Math.hypot(p.x - place.x, p.z - place.z) >= MIN_SPACING));
    const from = apart.length > 0 ? apart : left;
    const weights = from.map((place) => (isHero(place) ? HERO_WEIGHT : 1));
    let roll = rng() * weights.reduce((a, b) => a + b, 0);
    let index = 0;
    while (index < from.length - 1 && roll >= weights[index]!) roll -= weights[index++]!;
    const choice = from[index]!;
    picked.push(choice);
    left.splice(left.indexOf(choice), 1);
  }
  return picked;
}

/**
 * Where to stand and what to look at for the clue picture: outside the place, in the open, with nothing else in the
 * way, at a distance that frames it. `rings` are all the building footprints. Null if it is walled in.
 */
export function clueView(place: Place, rings: readonly Float32Array[], rng: () => number): Pose | null {
  let radius = 0;
  for (const ring of place.rings) {
    for (let i = 0; i < ring.length; i += 2) radius = Math.max(radius, Math.hypot(ring[i]! - place.x, ring[i + 1]! - place.z));
  }
  const base = Math.min(100, Math.max(35, radius * 1.5 + 20));
  const blocked = (x: number, z: number): boolean =>
    !pointInRings(x, z, place.rings) && rings.some((ring) => pointInRings(x, z, [ring]));
  const inOpen = (x: number, z: number): boolean => !pointInRings(x, z, place.rings) && !blocked(x, z);
  const start = rng() * Math.PI * 2;
  const turn = rng() < 0.5 ? 1 : -1;
  const standing = place.kind === "area" ? 9 : 4;
  const lookAt = place.kind === "area" ? 1.5 : 8;
  let fallback: Pose | null = null;
  for (const scale of [1, 1.4, 0.8]) {
    for (let i = 0; i < 8; i++) {
      const angle = start + turn * i * (Math.PI / 4);
      const distance = base * scale;
      const x = place.x + Math.sin(angle) * distance;
      const z = place.z - Math.cos(angle) * distance;
      if (![[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([dx, dz]) => inOpen(x + dx!, z + dz!))) continue;
      const pose: Pose = { eye: { x, z, height: standing }, target: { x: place.x, z: place.z, height: lookAt } };
      const clear = [0.2, 0.4, 0.6, 0.8].every((t) => !blocked(x + (place.x - x) * t, z + (place.z - z) * t));
      if (clear) return pose;
      fallback ??= pose;
    }
  }
  return fallback;
}
