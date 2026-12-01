/** Contracts shared by the world lane (data, rendering) and the game lane (player, camera, UI). */
import type { Bounds, LatLon } from "../core/coords.ts";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TerrainGrid {
  minX: number;
  minZ: number;
  cellSize: number;
  cols: number;
  rows: number;
  /** Row-major, rows along +z. */
  heights: Float32Array;
  /** True for invented heights, such as test fixtures. False for heights from an elevation model. */
  synthetic: boolean;
  /** Real terrain only: metres (CGVD2013) at the origin. Add it to a height to get elevation. */
  originElevation?: number;
}

/** In priority order. "surface-model" is the elevation surface model minus the terrain model. */
export type HeightSource = "override" | "height-tag" | "surface-model" | "levels-tag" | "default";

/** What a footprint's OSM `building` and `amenity` tags say it is. "unclassified" means they say nothing. */
export const ARCHETYPES = ["academic", "residential", "commercial", "civic", "utility", "unclassified"] as const;
/** Values of the OSM `roof:shape`, `building:material` or `material`, and `roof:material` tags. */
export const TAGGED_ROOF_SHAPES = ["flat", "gabled", "hipped", "mansard", "other"] as const;
export const TAGGED_WALLS = ["brick", "concrete", "stone", "glass", "metal", "wood", "other"] as const;
export const TAGGED_ROOFS = ["copper", "slate", "metal", "other"] as const;

export type Archetype = (typeof ARCHETYPES)[number];

/** Facade and roof facts from OSM tags only. An absent field means no tag, never a guess. */
export interface BuildingStyle {
  archetype: Archetype;
  roofShape?: (typeof TAGGED_ROOF_SHAPES)[number];
  wall?: (typeof TAGGED_WALLS)[number];
  roofMaterial?: (typeof TAGGED_ROOFS)[number];
  /** Year from `start_date`. */
  startYear?: number;
}

export interface Building {
  /** Always present in a built pack; optional so that hand-made worlds can omit it. */
  style?: BuildingStyle;
  /** Stable source id such as "way/21340756". */
  id: string;
  name?: string;
  height: number;
  heightSource: HeightSource;
  /** Non-solid footprints are drawn on the map but neither rendered as blocks nor collided. */
  solid: boolean;
  rings: Float32Array[];
}

export type WayKind = "road" | "path" | "steps";

export interface Way {
  id: string;
  kind: WayKind;
  /** Flat [x, z, ...] polyline. */
  points: Float32Array;
}

export interface Area {
  id: string;
  name?: string;
  kind: "green" | "pitch";
  rings: Float32Array[];
}

/** What a mapped barrier is. Walls and retaining walls are masonry; fences and railings are open and thin. */
export const BARRIER_KINDS = ["wall", "retaining", "fence", "railing"] as const;
export type BarrierKind = (typeof BARRIER_KINDS)[number];

/**
 * A run of a mapped wall, fence or railing that blocks walking. Openings where a mapped way or a
 * gate crosses it are already cut out by the build, so each run is solid along its whole length.
 */
export interface Barrier {
  /** Source id and run, such as "way/143856746#0". */
  id: string;
  kind: BarrierKind;
  /** Metres above the ground (a retaining wall: above the ground on its high side). */
  height: number;
  /** "tag": from the OSM `height` tag. "default": a value of ours for the kind. */
  heightSource: "tag" | "default";
  /** Flat [x, z, ...] polyline of at least two points. */
  points: Float32Array;
}

export interface WorldData {
  origin: LatLon;
  bounds: Bounds;
  terrain: TerrainGrid;
  buildings: Building[];
  ways: Way[];
  areas: Area[];
  /** Mapped walls, fences and railings. Optional: packs and hand-made worlds without them have none. */
  barriers?: Barrier[];
}

export interface SweepHit {
  /** Fraction of the requested motion at which the contact happened. */
  t: number;
  /** Nearest non-penetrating feet position at that contact. */
  position: Vec3;
  /** Horizontal contact normal, pointing away from the obstacle. */
  normal: Vec3;
}

export interface RayHit {
  distance: number;
  point: Vec3;
}

export interface WaterBody {
  surfaceHeight: number;
}

/** SPEC.md section 5.1. Positions are feet positions. */
export interface WorldCollision {
  terrainHeight(x: number, z: number): number;
  surfaceHeight(x: number, z: number, fromY?: number): number;
  ceiling(x: number, z: number, minY: number, maxY: number): number | null;
  /** Unit direction uphill where the ground is too steep to walk up, else null. Optional: omitted means no limit. */
  steepUphill?(x: number, z: number): { x: number; z: number } | null;
  sweepCapsule(from: Vec3, to: Vec3, radius: number, height: number): SweepHit[];
  /** `direction` must be normalized. */
  raycast(origin: Vec3, direction: Vec3, maxDistance: number): RayHit | null;
  waterAt(x: number, z: number): WaterBody | null;
}
