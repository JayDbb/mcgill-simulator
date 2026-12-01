/** Montreal facade kit (ART-106): restyles the merged "buildings" mesh. Still one draw call. */
import type * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import overrides from "../../../data/facade-overrides.json" with { type: "json" };
import tags from "../../../data/facade-osm-tags.json" with { type: "json" };
import { buildFacadeGeometry } from "../facades/geometry.ts";
import { facadeAtlas, facadeMaterial } from "../facades/material.ts";
import { buildLandmarks } from "../landmarks/build.ts";
import type { FacadeOverride, OsmStyleTags } from "../facades/style.ts";
import type { WorldData } from "../../world/types.ts";
import type { LayerFactory } from "../layer.ts";

export const FACADE_TAGS = tags as Record<string, OsmStyleTags>;
// tests/facades.test.ts checks every entry against the allowed values.
export const FACADE_OVERRIDES = overrides as unknown as Record<string, FacadeOverride>;

/** The whole "buildings" geometry. It depends only on the world, so it can be built again. */
export function campusBuildingsGeometry(world: WorldData): THREE.BufferGeometry {
  // Hand-built landmarks replace their generic buildings and join the same mesh and material.
  const landmarks = buildLandmarks(world);
  const generic = buildFacadeGeometry(world, { tags: FACADE_TAGS, overrides: FACADE_OVERRIDES, exclude: landmarks.replaced });
  const geometry = mergeGeometries([generic.geometry, landmarks.geometry])!;
  generic.geometry.dispose();
  landmarks.geometry.dispose();
  geometry.computeBoundingSphere();
  return geometry;
}

export const facades: LayerFactory = ({ renderer, scene, world }) => {
  const mesh = scene.getObjectByName("buildings") as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  const geometry = campusBuildingsGeometry(world);
  // Lets its CPU copy be dropped after upload (render/release.ts).
  geometry.userData.rebuild = () => campusBuildingsGeometry(world);
  mesh.geometry.dispose();
  mesh.material.dispose();
  // The same object keeps its name and any references held elsewhere.
  mesh.geometry = geometry;
  mesh.material = facadeMaterial(facadeAtlas(renderer.capabilities.getMaxAnisotropy()));
  return {};
};
