/**
 * How each OSM way is drawn. Which surface, how many lanes and whether a crossing is painted come
 * from OSM tags (wayTags.json). Widths without a `width` tag are assumed, as are paint colours
 * and where lane dividers sit across a road.
 */
import type { Way, WorldData } from "../../../world/types.ts";
import tagData from "./wayTags.json" with { type: "json" };

export type Tags = Partial<Record<string, string>>;
export type Role = "road" | "sidewalk" | "path" | "crossing" | "steps";
export type Surface = "asphalt" | "concrete" | "pavers" | "wood";
export type CrossingPaint = "zebra" | "lines";

export interface Ribbon {
  id: string;
  role: Role;
  surface: Surface;
  halfWidth: number;
  points: Float32Array;
  /** City streets get raised curbs. Service lanes do not. */
  curbed: boolean;
  /** Tagged lane count, only when OSM gives two or more and does not say they are unmarked. */
  lanes: number;
  oneway: boolean;
  /** Set only where OSM says the crossing is painted. */
  paint: CrossingPaint | null;
}

const ROAD_WIDTHS: Tags = {
  primary: "11", secondary: "10", tertiary: "9", residential: "7.5", unclassified: "7", living_street: "5.5", service: "4.5",
};
const PATH_WIDTHS: Tags = { pedestrian: "5", footway: "2.2", path: "1.8", cycleway: "2" };
const CURBED = new Set(["primary", "secondary", "tertiary", "residential", "unclassified"]);
const PAINTED: Partial<Record<string, CrossingPaint>> = { zebra: "zebra", lines: "lines", yes: "lines", pictograms: "lines" };

export function osmTags(id: string): Tags {
  const index = (tagData.ways as Partial<Record<string, number>>)[id];
  return index === undefined ? {} : (tagData.sets[index] as Tags);
}

/** `crossing:markings` decides; without it only an explicit `crossing=marked` counts. */
export function crossingPaint(tags: Tags): CrossingPaint | null {
  if (tags.footway !== "crossing") return null;
  const markings = tags["crossing:markings"];
  if (markings !== undefined) return PAINTED[markings] ?? null;
  return tags.crossing === "marked" ? "lines" : null;
}

function surfaceOf(tags: Tags, road: boolean): Surface {
  const surface = tags.surface ?? "";
  if (surface === "wood") return "wood";
  if (["paving_stones", "sett", "pebblestone", "unhewn_cobblestone"].includes(surface)) return "pavers";
  if (road || surface === "asphalt") return "asphalt";
  return "concrete";
}

/**
 * FEAT-215.11: Rue McTavish on campus is granite pavers (Promenade Fleuve-Montagne), but several
 * OSM segments still say asphalt. Force those corridor ways to pavers so the street reads as stone.
 * Widths are our guess for the rebuilt promenade, not a surveyed measure.
 */
const MCTAVISH_PAVERS = new Set([
  "way/19912779",
  "way/34227404",
  "way/34227405",
]);

export function ribbonOf(way: Way, tags: Tags = osmTags(way.id)): Ribbon {
  const highway = tags.highway ?? "";
  const crossing = way.kind === "path" && tags.footway === "crossing";
  const role: Role = way.kind === "road" ? "road" : way.kind === "steps" ? "steps"
    : crossing ? "crossing" : tags.footway === "sidewalk" ? "sidewalk" : "path";
  const lanes = Number(tags.lanes ?? 0);
  const tagged = Number.parseFloat(tags.width ?? "");
  let width: number;
  if (tagged > 0.5 && tagged < 30) width = tagged;
  else if (way.kind === "road") {
    const fallback = Number(ROAD_WIDTHS[highway] ?? 6);
    width = lanes >= 1 && CURBED.has(highway) ? Math.max(fallback, lanes * 3.2) : fallback;
  } else if (way.kind === "steps") width = 2.4;
  else width = crossing ? 3 : Number(PATH_WIDTHS[highway] ?? 2.2);
  if (MCTAVISH_PAVERS.has(way.id)) width = Math.max(width, 7);
  const surface = MCTAVISH_PAVERS.has(way.id) ? "pavers" : surfaceOf(tags, way.kind === "road");
  return {
    id: way.id,
    role,
    surface,
    halfWidth: width / 2,
    points: way.points,
    curbed: way.kind === "road" && CURBED.has(highway),
    lanes: way.kind === "road" && lanes >= 2 && tags.lane_markings !== "no" ? Math.floor(lanes) : 0,
    oneway: tags.oneway === "yes",
    paint: way.kind === "path" ? crossingPaint(tags) : null,
  };
}

const cache = new WeakMap<WorldData, Ribbon[]>();
export function ribbonsOf(world: WorldData): Ribbon[] {
  let ribbons = cache.get(world);
  if (!ribbons) cache.set(world, (ribbons = world.ways.map((way) => ribbonOf(way))));
  return ribbons;
}
