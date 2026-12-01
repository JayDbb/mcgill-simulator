/**
 * Per-building facade style: an override entry wins, then OSM tags, then a seeded
 * choice. Everything depends only on the building and its inputs, never on order.
 * Materials of real buildings are guesses unless an OSM tag says otherwise.
 */
import type { Building } from "../../world/types.ts";
import { hashString, unit } from "./hash.ts";

export const WALL_MATERIALS = ["limestone", "brick", "concrete"] as const;
export const WINDOW_STYLES = ["sash", "arched", "ribbon", "grid", "curtain"] as const;
export const ROOF_MATERIALS = ["copper", "slate", "flat"] as const;
export const ROOF_SHAPES = ["flat", "gable", "hip", "mansard"] as const;

export type WallMaterial = (typeof WALL_MATERIALS)[number];
export type WindowStyle = (typeof WINDOW_STYLES)[number];
export type RoofMaterial = (typeof ROOF_MATERIALS)[number];
export type RoofShape = (typeof ROOF_SHAPES)[number];

export interface OsmStyleTags {
  building?: string;
  "building:material"?: string;
  "roof:shape"?: string;
  "roof:material"?: string;
  start_date?: string;
  amenity?: string;
}

export interface FacadeOverride {
  wall?: WallMaterial;
  windows?: WindowStyle;
  roof?: RoofMaterial;
  /** A pitched shape is still only drawn where the footprint allows it. */
  roofShape?: RoofShape;
  shopfront?: boolean;
  /** "artistic-choice" claims nothing about the real building. "osm-tag" needs the tag in `note`. */
  basis: "artistic-choice" | "osm-tag";
  note: string;
}

export interface FacadeStyle {
  wall: WallMaterial;
  windows: WindowStyle;
  roof: RoofMaterial;
  roofShape: RoofShape;
  shopfront: boolean;
  /** Target storey height and bay width in metres; both are fitted to the real wall. */
  floorHeight: number;
  bayWidth: number;
  /** Share of windows lit at dusk. */
  litFraction: number;
  /** Brightness multiplier for the wall, close to 1. */
  tint: number;
  seed: number;
}

const HOMES = new Set(["house", "detached", "apartments", "residential", "dormitory", "terrace"]);
const COMMERCE = new Set(["retail", "office", "commercial", "hotel"]);

function pick<T>(roll: number, choices: readonly (readonly [T, number])[]): T {
  const total = choices.reduce((sum, [, weight]) => sum + weight, 0);
  let left = roll * total;
  for (const [value, weight] of choices) {
    left -= weight;
    if (left < 0) return value;
  }
  return choices.at(-1)![0];
}

const WALL_TAGS: Record<string, WallMaterial> = {
  brick: "brick", concrete: "concrete", glass: "concrete", metal: "concrete",
  stone: "limestone", limestone: "limestone", sandstone: "limestone",
};
const ROOF_TAGS: Record<string, RoofMaterial> = { copper: "copper", slate: "slate" };
const SHAPE_TAGS: Record<string, RoofShape> = { flat: "flat", gabled: "gable", hipped: "hip", mansard: "mansard" };

export function facadeStyle(building: Building, tags: OsmStyleTags = {}, override?: FacadeOverride): FacadeStyle {
  const seed = hashString(building.id);
  const roll = (label: string): number => unit(seed, label);
  const use = tags.building ?? "yes";
  const year = Number.parseInt(tags.start_date ?? "", 10);
  const tall = building.height > 30;
  const modern = year >= 1950 || tall;
  const academic = use === "university" || use === "college" || tags.amenity === "university";

  let wall: WallMaterial;
  if (modern) wall = pick(roll("wall"), [["concrete", 8], ["limestone", 1], ["brick", 1]]);
  else if (academic) wall = pick(roll("wall"), [["limestone", 6], ["brick", 3], ["concrete", 1]]);
  else if (HOMES.has(use)) wall = pick(roll("wall"), [["brick", 6], ["limestone", 4]]);
  else if (COMMERCE.has(use)) wall = pick(roll("wall"), [["brick", 4], ["limestone", 3], ["concrete", 3]]);
  else wall = pick(roll("wall"), [["brick", 5], ["limestone", 4], ["concrete", 1]]);
  wall = override?.wall ?? WALL_TAGS[tags["building:material"] ?? ""] ?? wall;

  let windows: WindowStyle;
  if (tags["building:material"] === "glass") windows = "curtain";
  else if (wall === "concrete") {
    windows = tall
      ? pick(roll("windows"), [["grid", 4], ["ribbon", 4], ["curtain", 2]])
      : pick(roll("windows"), [["ribbon", 6], ["grid", 4]]);
  } else if (tall) windows = "grid";
  else if (wall === "limestone" && academic) windows = pick(roll("windows"), [["sash", 6], ["arched", 4]]);
  else windows = pick(roll("windows"), [["sash", 9], ["arched", 1]]);
  windows = override?.windows ?? windows;

  // Pitched roofs only on low, older-looking blocks; geometry.ts also checks the footprint.
  const pitchable = wall !== "concrete" && building.height <= 18;
  const roofShape: RoofShape = override?.roofShape ?? SHAPE_TAGS[tags["roof:shape"] ?? ""] ??
    (pitchable ? pick(roll("shape"), [["gable", 3], ["hip", 3], ["mansard", 3], ["flat", 2]]) : "flat");
  const roof: RoofMaterial = override?.roof ?? ROOF_TAGS[tags["roof:material"] ?? ""] ??
    (roofShape === "flat" ? "flat" : pick(roll("roof"), [["slate", 6], ["copper", 4]]));

  const shopfront = override?.shopfront ?? (use === "retail" || (use === "commercial" && !tall));
  const litBase = HOMES.has(use) || use === "hotel" ? 0.42 : academic ? 0.36 : 0.3;

  return {
    wall, windows, roof, roofShape, shopfront,
    floorHeight: 3.2 + roll("floor") * 0.4,
    bayWidth: windows === "ribbon" || windows === "curtain" ? 3.6 : windows === "grid" ? 2.6 : 2.5 + roll("bay") * 0.7,
    litFraction: litBase + (roll("lit") - 0.5) * 0.16,
    tint: 0.9 + roll("tint") * 0.2,
    seed,
  };
}
