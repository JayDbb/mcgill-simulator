import { distanceToPlace } from "../wayfinding/navigation.ts";
import type { Place } from "../wayfinding/places.ts";

/** Seconds the player must stay at a place for it to count. */
export const DWELL_SECONDS = 2.5;
/**
 * Buildings are solid, so the player stands beside them: inside the footprint or within this many metres of it.
 * Areas (parks, fields) use a wider margin.
 */
export const BUILDING_MARGIN = 5;
export const AREA_MARGIN = 10;

/** Same key as one entry per name and kind in `buildPlaces`. */
export function placeKey(place: Pick<Place, "kind" | "folded">): string {
  return `${place.kind}:${place.folded}`;
}

function margin(place: Pick<Place, "kind">): number {
  return place.kind === "area" ? AREA_MARGIN : BUILDING_MARGIN;
}

export function isAtPlace(place: Pick<Place, "kind" | "rings">, x: number, z: number): boolean {
  return distanceToPlace(place, x, z) <= margin(place);
}

interface Entry {
  place: Place;
  key: string;
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** Tracks time spent at each named place and reports the ones newly visited. Pure: no clock, no storage. */
export class VisitTracker {
  private readonly entries: Entry[];
  private readonly visited: Set<string>;
  private readonly dwell = new Map<string, number>();

  constructor(places: readonly Place[], visited: Iterable<string>) {
    this.visited = new Set(visited);
    this.entries = places.map((place) => {
      let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
      for (const ring of place.rings) {
        for (let i = 0; i + 1 < ring.length; i += 2) {
          minX = Math.min(minX, ring[i]!); maxX = Math.max(maxX, ring[i]!);
          minZ = Math.min(minZ, ring[i + 1]!); maxZ = Math.max(maxZ, ring[i + 1]!);
        }
      }
      return { place, key: placeKey(place), minX, minZ, maxX, maxZ };
    });
  }

  /** Advance `seconds` with the player at (x, z); returns places that just reached the dwell time. */
  update(x: number, z: number, seconds: number): Place[] {
    const dt = Math.max(seconds, 0);
    const fresh: Place[] = [];
    for (const entry of this.entries) {
      if (this.visited.has(entry.key)) continue;
      const m = margin(entry.place);
      const near =
        x >= entry.minX - m && x <= entry.maxX + m && z >= entry.minZ - m && z <= entry.maxZ + m &&
        isAtPlace(entry.place, x, z);
      if (!near) {
        this.dwell.delete(entry.key);
        continue;
      }
      const total = (this.dwell.get(entry.key) ?? 0) + dt;
      if (total >= DWELL_SECONDS) {
        this.visited.add(entry.key);
        this.dwell.delete(entry.key);
        fresh.push(entry.place);
      } else {
        this.dwell.set(entry.key, total);
      }
    }
    return fresh;
  }

  has(key: string): boolean {
    return this.visited.has(key);
  }

  visitedKeys(): string[] {
    return [...this.visited];
  }

  reset(): void {
    this.visited.clear();
    this.dwell.clear();
  }
}
