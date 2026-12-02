/** Montreal facade kit (ART-106): restyles the merged "buildings" mesh. Still one draw call. */
import type * as THREE from "three";
import overrides from "../../../data/facade-overrides.json" with { type: "json" };
import tags from "../../../data/facade-osm-tags.json" with { type: "json" };
import { facadeSteps } from "../facades/geometry.ts";
import { facadeAtlas, facadeMaterial } from "../facades/material.ts";
import { finish, sliced, type Steps } from "../../core/slice.ts";
import { landmarkSteps } from "../landmarks/build.ts";
import { mergeSteps } from "../mergeSteps.ts";
import type { FacadeOverride, OsmStyleTags } from "../facades/style.ts";
import type { WorldData } from "../../world/types.ts";
import type { AsyncLayerFactory, Layer } from "../layer.ts";

export const FACADE_TAGS = tags as Record<string, OsmStyleTags>;
// tests/facades.test.ts checks every entry against the allowed values.
export const FACADE_OVERRIDES = overrides as unknown as Record<string, FacadeOverride>;

/** The whole "buildings" geometry. It depends only on the world, so it can be built again. */
export function campusBuildingsGeometry(world: WorldData): THREE.BufferGeometry {
  return finish(campusBuildingsSteps(world));
}

/** The same build in steps, for `sliced`. */
export function* campusBuildingsSteps(world: WorldData): Steps<THREE.BufferGeometry> {
  // Hand-built landmarks replace their generic buildings and join the same mesh and material.
  const landmarks = yield* landmarkSteps(world);
  const generic = yield* facadeSteps(world, { tags: FACADE_TAGS, overrides: FACADE_OVERRIDES, exclude: landmarks.replaced });
  const geometry = yield* mergeSteps([generic.geometry, landmarks.geometry]);
  generic.geometry.dispose();
  landmarks.geometry.dispose();
  geometry.computeBoundingSphere();
  return geometry;
}

function install(renderer: THREE.WebGLRenderer, scene: THREE.Scene, world: WorldData, geometry: THREE.BufferGeometry): Layer {
  const mesh = scene.getObjectByName("buildings") as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  // Lets its CPU copy be dropped after upload (render/release.ts).
  geometry.userData.rebuild = () => campusBuildingsGeometry(world);
  geometry.userData.rebuildSteps = () => campusBuildingsSteps(world);
  mesh.geometry.dispose();
  mesh.material.dispose();
  // The same object keeps its name and any references held elsewhere.
  mesh.geometry = geometry;
  mesh.material = facadeMaterial(facadeAtlas(renderer.capabilities.getMaxAnisotropy()));
  return {};
}

/** The layer as the game adds it: built in slices, so that loading stays responsive. */
export const facades: AsyncLayerFactory = async ({ renderer, scene, world }) =>
  install(renderer, scene, world, await sliced(campusBuildingsSteps(world)));
