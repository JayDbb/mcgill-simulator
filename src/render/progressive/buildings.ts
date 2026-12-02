/**
 * PERF-506: the "buildings" group, ring by ring. Every ring starts as the gray prisms of its buildings (a
 * fraction of a second for the whole campus) and becomes facades and landmarks when its turn comes, in
 * its own mesh over the same material, so a ring costs no new shader. Ring 0 has no gray stage: it is the
 * facades from the start.
 */
import * as THREE from "three";
import { finish, type Steps } from "../../core/slice.ts";
import { buildSomeBuildingsSteps } from "../../world/scene.ts";
import type { WorldData } from "../../world/types.ts";
import { facadeSteps } from "../facades/geometry.ts";
import { facadeAtlas, facadeMaterial } from "../facades/material.ts";
import { landmarkSteps, type BuiltLandmarks, type LandmarkRange } from "../landmarks/build.ts";
import { FACADE_OVERRIDES, FACADE_TAGS } from "../layers/facades.ts";
import { mergeSteps } from "../mergeSteps.ts";
import { grayIds, type BuildingPlan } from "./plan.ts";

/** The vertices of `ranges` of a landmark geometry, copied in order into a geometry of their own. */
export function sliceGeometry(source: THREE.BufferGeometry, ranges: readonly Pick<LandmarkRange, "start" | "count">[]): THREE.BufferGeometry {
  const total = ranges.reduce((sum, range) => sum + range.count, 0);
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    const { itemSize, array } = attribute as THREE.BufferAttribute;
    const copy = new (array.constructor as Float32ArrayConstructor)(total * itemSize);
    let at = 0;
    for (const { start, count } of ranges) {
      copy.set(array.subarray(start * itemSize, (start + count) * itemSize), at);
      at += count * itemSize;
    }
    out.setAttribute(name, new THREE.BufferAttribute(copy, itemSize, (attribute as THREE.BufferAttribute).normalized));
  }
  return out;
}

/** The facade geometry of one ring: its generic buildings and its landmarks, merged; null if it has neither. */
export function* facadeRingSteps(
  world: WorldData, built: Pick<BuiltLandmarks, "geometry" | "ranges" | "replaced">, plan: BuildingPlan, ring: number,
): Steps<THREE.BufferGeometry | null> {
  const parts: THREE.BufferGeometry[] = [];
  if (plan.facades[ring]!.size) {
    const generic = yield* facadeSteps(world, {
      tags: FACADE_TAGS, overrides: FACADE_OVERRIDES, exclude: built.replaced, include: plan.facades[ring]!,
    });
    if (generic.geometry.getAttribute("position").count) parts.push(generic.geometry);
  }
  const ranges = built.ranges.filter((_, i) => plan.landmarkRing[i] === ring);
  if (ranges.length) {
    yield;
    parts.push(sliceGeometry(built.geometry, ranges));
  }
  if (!parts.length) return null;
  yield;
  const geometry = parts.length === 1 ? parts[0]! : yield* mergeSteps(parts);
  if (parts.length > 1) parts.forEach((part) => part.dispose());
  geometry.computeBoundingSphere();
  return geometry;
}

export interface BuildingRings {
  /** The gray prisms of every ring but 0: one mesh each, added to the group at once. */
  grayRings(): Steps<void>;
  /** The facades of a ring in place of its gray prisms. Returns the new mesh, or null if the ring has no buildings. */
  facadeRing(ring: number, built: BuiltLandmarks): Steps<THREE.Mesh | null>;
  /** The meshes of the group, for the layers that sit on them. */
  group: THREE.Object3D;
}

export function createBuildingRings(
  scene: THREE.Scene, renderer: THREE.WebGLRenderer, world: WorldData, plan: BuildingPlan,
): BuildingRings {
  const group = scene.getObjectByName("buildings") as THREE.Group;
  const gray = new Map<number, THREE.Mesh>();
  let material: THREE.Material | null = null;
  const flag = (mesh: THREE.Mesh, ring: number): void => {
    mesh.name = `buildings:${ring}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  };
  return {
    group,
    *grayRings() {
      for (let ring = 1; ring < plan.facades.length; ring++) {
        const mesh = yield* buildSomeBuildingsSteps(world, grayIds(plan, ring));
        if (!mesh) continue;
        flag(mesh, ring);
        group.add(mesh);
        gray.set(ring, mesh);
        yield;
      }
    },
    *facadeRing(ring, built) {
      const geometry = yield* facadeRingSteps(world, built, plan, ring);
      const prisms = gray.get(ring);
      if (prisms) {
        prisms.removeFromParent();
        prisms.geometry.dispose();
        (prisms.material as THREE.Material).dispose();
        gray.delete(ring);
      }
      if (!geometry) return null;
      // Lets the CPU copy be dropped after upload (render/release.ts); landmarks are made again for a restore.
      geometry.userData.rebuildSteps = function* (): Steps<THREE.BufferGeometry> {
        const again = yield* landmarkSteps(world);
        const made = yield* facadeRingSteps(world, again, plan, ring);
        again.geometry.dispose();
        return made!;
      };
      geometry.userData.rebuild = () => finish(geometry.userData.rebuildSteps());
      material ??= facadeMaterial(facadeAtlas(renderer.capabilities.getMaxAnisotropy()));
      const mesh = new THREE.Mesh(geometry, material);
      flag(mesh, ring);
      group.add(mesh);
      return mesh;
    },
  };
}
