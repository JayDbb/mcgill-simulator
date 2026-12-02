/** Trees, lamps, street furniture, signs and works props from data/props.json. */
import { PropCollision } from "../../world/propCollision.ts";
import { environmentOf, type Environment } from "../environment.ts";
import type * as THREE from "three";
import { yieldToEventLoop } from "../../core/slice.ts";
import type { AsyncLayerFactory } from "../layer.ts";
import { lampHalos, lightPools } from "../props/lampLight.ts";
import { dryable } from "../props/dry.ts";
import { propInstances, solidPosts } from "../props/scene.ts";
import { signMeshes } from "../props/signs.ts";

/** Culling is redone after the camera has moved this far. */
const RECULL_DISTANCE = 6;

export const props: AsyncLayerFactory = async ({ renderer, scene, camera, collision, props: file }) => {
  // Downloaded by pack/campusData.ts. Without it the campus stays walkable, with no props.
  if (!file) return {};
  // Each of these is 20-100 ms, so the browser gets a turn between them.
  const dressed = propInstances(file, collision);
  await yieldToEventLoop();
  let shown: Environment | null = null;
  /** The sign frames have their own material, with the same snow to paint out. */
  const signBare = { value: 0 };
  let culledAt: { x: number; z: number } | null = null;
  let reach = 1;
  const signs = signMeshes(file.signs, collision, renderer.capabilities.getMaxAnisotropy());
  await yieldToEventLoop();
  const pools = lightPools(file.props.lamp, collision);
  await yieldToEventLoop();
  const halos = lampHalos(file.props.lamp, collision);
  await yieldToEventLoop();
  const frames = signs.find((object) => object.name === "props-sign-frames") as THREE.Mesh | undefined;
  if (frames) dryable(frames.material as THREE.MeshLambertMaterial, signBare);
  scene.add(
    ...dressed.sets.map((set) => set.mesh),
    pools,
    halos,
    ...signs,
  );
  // Solid only where the props are also drawn.
  if (collision instanceof PropCollision) collision.setPosts(solidPosts(file, collision));
  document.body.dataset.props = String(Object.values(file.props).reduce((sum, rows) => sum + rows.length, 0));

  return {
    setQuality(profile) {
      reach = profile.propReach;
      // The next update draws the props again with the new reach.
      culledAt = null;
    },
    update() {
      const environment = environmentOf(scene);
      if (environment !== shown) {
        shown = environment;
        const bare = environment.snowCover === 0;
        signBare.value = bare ? 1 : 0;
        // A dusting leaves snow on the props, but the trees take the season's shape.
        dressed.dress(environment.season, bare);
        document.body.dataset.treeSeason = environment.season;
      }
      const { x, z } = camera.position;
      if (culledAt && Math.hypot(x - culledAt.x, z - culledAt.z) < RECULL_DISTANCE) return;
      culledAt = { x, z };
      for (const set of dressed.sets) set.cull(x, z, reach);
    },
  };
};
