/**
 * The campus tour as data and rules (FEAT-225): an ordered list of stops, each tied to a feature in the pack
 * by its way id (so the places come from the map data, not from numbers typed here), and the progress kept
 * in this browser. No DOM; unit tested. The card text lives in strings.ts.
 */
import type { WorldData } from "../world/types.ts";
import { interiorPoint, foldText, type Place } from "../ui/wayfinding/places.ts";
import type { WinterMessage } from "./strings.ts";

export interface TourStop {
  /** Stable, stored with the progress. */
  id: string;
  /** The pack feature the stop stands at (building or area). */
  way: string;
  title: WinterMessage;
  text: WinterMessage;
}

/**
 * The walk, in order. Ids are the pack's own: Roddick Gates and Arts Building, Redpath Museum and the pumping
 * station are buildings; Lower Field and Percival Molson Stadium are areas; the tennis pitch block is an
 * unnamed pitch (way/30176609, `docs/provenance/tennis-courts.md`).
 */
export const TOUR_STOPS: readonly TourStop[] = [
  { id: "gates", way: "way/143798969", title: "tourS1T", text: "tourS1B" },
  { id: "lower-field", way: "way/19912775", title: "tourS2T", text: "tourS2B" },
  { id: "redpath", way: "way/20168831", title: "tourS3T", text: "tourS3B" },
  { id: "arts", way: "way/21340756", title: "tourS4T", text: "tourS4B" },
  { id: "pumping-station", way: "way/21340755", title: "tourS5T", text: "tourS5B" },
  { id: "leacock", way: "way/19912994", title: "tourS12T", text: "tourS12B" },
  { id: "redpath-library", way: "way/20168923", title: "tourS9T", text: "tourS9B" },
  { id: "mclennan", way: "way/19912993", title: "tourS10T", text: "tourS10B" },
  { id: "burnside", way: "way/20168777", title: "tourS11T", text: "tourS11B" },
  { id: "mcintyre", way: "way/1434436103", title: "tourS6T", text: "tourS6B" },
  { id: "tennis", way: "way/30176609", title: "tourS7T", text: "tourS7B" },
  { id: "stadium", way: "way/165265805", title: "tourS8T", text: "tourS8B" },
];

export interface TourProgress {
  /** Stop ids visited, in the order the tour lists them (never out of order, never twice). */
  visited: string[];
  /** The player pressed Start; arriving at the next stop opens its card only after that. */
  started: boolean;
}

export const TOUR_SCHEMA = 1;

export const freshTour = (): TourProgress => ({ visited: [], started: false });

/** The stop the tour wants next, or null when all are done. */
export function nextStop(progress: TourProgress, stops: readonly TourStop[] = TOUR_STOPS): TourStop | null {
  return stops[progress.visited.length] ?? null;
}

export function isComplete(progress: TourProgress, stops: readonly TourStop[] = TOUR_STOPS): boolean {
  return progress.visited.length >= stops.length;
}

export function hasVisited(progress: TourProgress, id: string): boolean {
  return progress.visited.includes(id);
}

/** Marks the next stop done when `id` is it; any other id changes nothing. */
export function arriveAt(progress: TourProgress, id: string, stops: readonly TourStop[] = TOUR_STOPS): TourProgress {
  const next = nextStop(progress, stops);
  if (!next || next.id !== id) return progress;
  return { ...progress, visited: [...progress.visited, id] };
}

export function startTour(progress: TourProgress): TourProgress {
  return progress.started ? progress : { ...progress, started: true };
}

export function serializeTour(progress: TourProgress): string {
  return JSON.stringify({ v: TOUR_SCHEMA, visited: progress.visited, started: progress.started });
}

/** Progress from stored text. Only a prefix of `stops` (the ones that resolve in the pack, as the tour uses) is kept, so odd data cannot skip ahead. */
export function parseTour(raw: string | null, stops: readonly TourStop[] = TOUR_STOPS): TourProgress {
  if (!raw) return freshTour();
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null || Array.isArray(data)) return freshTour();
    const record = data as { v?: unknown; visited?: unknown; started?: unknown };
    if (record.v !== TOUR_SCHEMA || !Array.isArray(record.visited)) return freshTour();
    const visited: string[] = [];
    for (const item of record.visited) {
      if (item !== stops[visited.length]?.id) break;
      visited.push(item);
    }
    return { visited, started: record.started === true || visited.length > 0 };
  } catch {
    return freshTour();
  }
}

export interface TourPlace extends Place {
  stop: TourStop;
}

/** The stops that exist in this pack, as places the wayfinding marker and arrival test understand. `name` is filled by the caller per language. */
export function tourPlaces(world: WorldData, stops: readonly TourStop[] = TOUR_STOPS): TourPlace[] {
  const features = [...world.buildings, ...world.areas];
  const out: TourPlace[] = [];
  for (const stop of stops) {
    const feature = features.find((f) => f.id === stop.way);
    if (!feature || feature.rings.length === 0) continue;
    const { x, z } = interiorPoint(feature.rings);
    out.push({
      id: stop.way,
      name: stop.id,
      folded: foldText(stop.id),
      kind: world.buildings.some((b) => b.id === stop.way) ?"building" : "area",
      x,
      z,
      rings: feature.rings,
      stop,
    });
  }
  return out;
}
