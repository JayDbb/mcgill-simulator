/**
 * Builds every registered landmark: one geometry in the facade kit's vertex layout, the
 * collision prisms that match it, and the ids of the generic buildings it replaces.
 */
import type * as THREE from "three";
import type { SolidOverrides } from "../../world/collision.ts";
import type { WorldData } from "../../world/types.ts";
import { Kit } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { LANDMARKS } from "./registry.ts";

export interface LandmarkRange {
  name: string;
  /** Vertices of this landmark in the geometry, and its prisms in `solids`. */
  start: number;
  count: number;
  solidStart: number;
  solidCount: number;
  datum: number;
}

export interface BuiltLandmarks extends SolidOverrides {
  geometry: THREE.BufferGeometry;
  ranges: LandmarkRange[];
}

export function buildLandmarks(world: WorldData, landmarks: readonly Landmark[] = LANDMARKS): BuiltLandmarks {
  const kit = new Kit(world);
  const present = new Set(world.buildings.map((building) => building.id));
  const replaced = new Set<string>();
  const ranges: LandmarkRange[] = [];
  for (const landmark of landmarks) {
    if (!landmark.replaces.every((id) => present.has(id))) continue;
    const start = kit.out.count;
    const solidStart = kit.solids.length;
    landmark.build(kit);
    for (const id of landmark.replaces) replaced.add(id);
    ranges.push({
      name: landmark.name, start, count: kit.out.count - start,
      solidStart, solidCount: kit.solids.length - solidStart, datum: kit.datum,
    });
  }
  const geometry = kit.out.geometry();
  geometry.computeBoundingSphere();
  return { geometry, solids: kit.solids, replaced, ranges };
}
