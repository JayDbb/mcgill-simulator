/** Snowmen and tour progress live only in this browser's localStorage, like the passport. Nothing here touches the network. */
import type { StorageGetter } from "../ui/passport/store.ts";
import { parseSnowmen, serializeSnowmen, type Snowman } from "./snowmanLogic.ts";
import { parseTour, serializeTour, TOUR_STOPS, type TourProgress, type TourStop } from "./tourLogic.ts";

export const SNOWMEN_KEY = "mcgill.snowmen.v1";
export const TOUR_KEY = "mcgill.campustour.v1";

/** Even reading `localStorage` can throw (blocked site data), so it is reached through a getter. */
export const browserStorage: StorageGetter = () => globalThis.localStorage ?? null;

export function loadSnowmen(getStorage: StorageGetter = browserStorage): Snowman[] {
  try {
    return parseSnowmen(getStorage()?.getItem(SNOWMEN_KEY) ?? null);
  } catch {
    return [];
  }
}

/** False when it could not be saved; the session still works from memory. */
export function saveSnowmen(list: readonly Snowman[], getStorage: StorageGetter = browserStorage): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(SNOWMEN_KEY, serializeSnowmen(list));
    return true;
  } catch {
    return false;
  }
}

/** `stops` are the ones that exist in this pack; progress is checked against exactly those. */
export function loadTour(getStorage: StorageGetter = browserStorage, stops: readonly TourStop[] = TOUR_STOPS): TourProgress {
  try {
    return parseTour(getStorage()?.getItem(TOUR_KEY) ?? null, stops);
  } catch {
    return parseTour(null, stops);
  }
}

export function saveTour(progress: TourProgress, getStorage: StorageGetter = browserStorage): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(TOUR_KEY, serializeTour(progress));
    return true;
  } catch {
    return false;
  }
}
