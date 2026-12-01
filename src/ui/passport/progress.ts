import type { Place } from "../wayfinding/places.ts";
import { placeKey } from "./visits.ts";

export interface Progress {
  total: number;
  count: number;
  visited: Place[];
  remaining: Place[];
}

/** A hero landmark is a place the game models by hand (its pack id is in `heroIds`). */
export function isHero(place: Pick<Place, "id">, heroIds: ReadonlySet<string>): boolean {
  return place.id !== undefined && heroIds.has(place.id);
}

/** Visited keys that are no longer in the pack are ignored. Heroes first, then by name. */
export function progress(places: readonly Place[], visitedKeys: ReadonlySet<string>, heroIds: ReadonlySet<string>): Progress {
  const order = (a: Place, b: Place): number =>
    Number(isHero(b, heroIds)) - Number(isHero(a, heroIds)) || a.name.localeCompare(b.name);
  const visited: Place[] = [];
  const remaining: Place[] = [];
  for (const place of places) (visitedKeys.has(placeKey(place)) ? visited : remaining).push(place);
  visited.sort(order);
  remaining.sort(order);
  return { total: places.length, count: visited.length, visited, remaining };
}
