import { pointInRings, type Ring } from "../../core/geometry2d.ts";
import type { WorldData } from "../../world/types.ts";

export interface Place {
  /** Source id in the pack (e.g. "way/21340756"), when the feature has one. */
  id?: string;
  /** Name exactly as in the OSM data. */
  name: string;
  folded: string;
  kind: "building" | "area";
  /** A point inside the footprint, used for the bearing and the marker. */
  x: number;
  z: number;
  rings: readonly Float32Array[];
}

/** Lower case, accents and ligatures removed, spaces collapsed, so "Bibliothèque" matches "bibliotheque". */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function ringArea(ring: Ring): number {
  let sum = 0;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    sum += ring[j * 2]! * ring[i * 2 + 1]! - ring[i * 2]! * ring[j * 2 + 1]!;
  }
  return sum / 2;
}

/** Centroid of the biggest ring if it lies inside the footprint, else the middle of the widest span at that height. */
export function interiorPoint(rings: readonly Float32Array[]): { x: number; z: number } {
  let big = rings[0]!;
  for (const ring of rings) if (Math.abs(ringArea(ring)) > Math.abs(ringArea(big))) big = ring;
  const area = ringArea(big);
  const n = big.length / 2;
  let cx = 0;
  let cz = 0;
  if (Math.abs(area) > 1e-6) {
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const cross = big[j * 2]! * big[i * 2 + 1]! - big[i * 2]! * big[j * 2 + 1]!;
      cx += (big[j * 2]! + big[i * 2]!) * cross;
      cz += (big[j * 2 + 1]! + big[i * 2 + 1]!) * cross;
    }
    cx /= 6 * area;
    cz /= 6 * area;
  } else {
    for (let i = 0; i < n; i++) {
      cx += big[i * 2]! / n;
      cz += big[i * 2 + 1]! / n;
    }
  }
  if (pointInRings(cx, cz, rings)) return { x: cx, z: cz };
  const xs: number[] = [];
  for (const ring of rings) {
    const m = ring.length / 2;
    for (let i = 0, j = m - 1; i < m; j = i++) {
      const zi = ring[i * 2 + 1]!;
      const zj = ring[j * 2 + 1]!;
      if (zi > cz !== zj > cz) {
        xs.push(ring[i * 2]! + ((cz - zi) * (ring[j * 2]! - ring[i * 2]!)) / (zj - zi));
      }
    }
  }
  xs.sort((a, b) => a - b);
  let best = { x: cx, z: cz };
  let width = -1;
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1]! - xs[i]! > width) {
      width = xs[i + 1]! - xs[i]!;
      best = { x: (xs[i]! + xs[i + 1]!) / 2, z: cz };
    }
  }
  return best;
}

/** Named buildings and named areas (parks, pitches) from the pack: one entry per name and kind, the largest footprint. */
export function buildPlaces(world: WorldData): Place[] {
  const byKey = new Map<string, { place: Place; area: number }>();
  for (const [features, kind] of [[world.buildings, "building"], [world.areas, "area"]] as const) {
    for (const feature of features) {
      const name = feature.name?.trim();
      if (!name || feature.rings.length === 0) continue;
      const area = feature.rings.reduce((sum, ring) => sum + Math.abs(ringArea(ring)), 0);
      const key = `${kind}:${foldText(name)}`;
      const held = byKey.get(key);
      if (held && held.area >= area) continue;
      const { x, z } = interiorPoint(feature.rings);
      byKey.set(key, { area, place: { id: feature.id, name, folded: foldText(name), kind, x, z, rings: feature.rings } });
    }
  }
  return [...byKey.values()].map((entry) => entry.place).sort((a, b) => a.name.localeCompare(b.name));
}

/** Places whose names contain every word of the query (accents and case ignored), best matches first. */
export function filterPlaces(places: readonly Place[], query: string, limit = 8): Place[] {
  const folded = foldText(query);
  if (!folded) return [];
  const words = folded.split(" ");
  const ranked: { place: Place; rank: number }[] = [];
  for (const place of places) {
    if (!words.every((word) => place.folded.includes(word))) continue;
    const rank = place.folded.startsWith(folded) ? 0 : place.folded.split(" ").some((w) => w.startsWith(words[0]!)) ? 1 : 2;
    ranked.push({ place, rank });
  }
  ranked.sort((a, b) => a.rank - b.rank || a.place.name.localeCompare(b.place.name));
  return ranked.slice(0, limit).map((entry) => entry.place);
}
