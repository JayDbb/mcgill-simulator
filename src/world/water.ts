/**
 * Mapped water as solid ground-plane shapes (FEAT-214). The layer that draws it and the collision
 * that blocks it both read these, so there is no invisible wall and no walking on water.
 * Fountain basins are their mapped outlines; streams are ribbons of the drawn half width.
 * The rim is not included: it stays walkable.
 */
import data from "../../data/water.json" with { type: "json" };
import { ribbonPolygons } from "../render/layers/ground/drape.ts";
import { sampleTerrain } from "./terrain.ts";
import type { TerrainGrid } from "./types.ts";

/** Assumed sizes in metres. A rim low enough to step over, since it does not block walking. */
export const WATER = { rimHeight: 0.22, rimWidth: 0.3, level: 0.15, streamHalfWidth: 0.55, streamLift: 0.05 } as const;

export interface WaterFeature {
  id: string;
  kind: string;
  name?: string;
  points: number[];
}

export const WATER_FEATURES: readonly WaterFeature[] = data.features;

/** One piece of water: a ring, the height of its surface where it is lowest and where it is highest. */
export interface WaterShape {
  id: string;
  ring: Float32Array;
  /** Highest water surface over the shape; a prism up to here (plus a little) blocks walking. */
  top: number;
  /** Lowest ground under the shape. */
  floor: number;
  /** A stream piece: mapped ways that cross it are bridges or fords, and stay walkable. */
  stream: boolean;
}

/** The pieces of water: one basin per fountain, one ribbon piece per stream segment, joint and end. */
export function waterShapes(grid: TerrainGrid, features: readonly WaterFeature[] = WATER_FEATURES): WaterShape[] {
  const shapes: WaterShape[] = [];
  for (const feature of features) {
    const rings = feature.kind === "stream"
      ? ribbonPolygons(feature.points, WATER.streamHalfWidth).map((polygon) => polygon.flat())
      : [feature.points];
    for (const flat of rings) {
      const ring = Float32Array.from(flat);
      let high = -Infinity;
      let low = Infinity;
      for (let i = 0; i < ring.length; i += 2) {
        const ground = sampleTerrain(grid, ring[i]!, ring[i + 1]!);
        high = Math.max(high, ground);
        low = Math.min(low, ground);
      }
      // A basin is level above its highest ground; a stream lies just over the ground.
      const top = feature.kind === "stream" ? high + WATER.streamLift : high + WATER.level;
      shapes.push({ id: feature.id, ring, top, floor: low, stream: feature.kind === "stream" });
    }
  }
  return shapes;
}
