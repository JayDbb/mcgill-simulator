/** Trees, lamps, street furniture, signs and works props from data/props.json. */
import { PropCollision } from "../../world/propCollision.ts";
import { environmentOf, type Environment } from "../environment.ts";
import type * as THREE from "three";
import type { LayerFactory } from "../layer.ts";
import { lampHalos, lightPools } from "../props/lampLight.ts";
import { dryable } from "../props/dry.ts";
import { propInstances, solidPosts, type PropSets } from "../props/scene.ts";
import { PROPS_SCHEMA, type PropsFile } from "../props/schema.ts";
import { signMeshes } from "../props/signs.ts";

/** Culling is redone after the camera has moved this far. */
const RECULL_DISTANCE = 6;

export const props: LayerFactory = ({ renderer, scene, camera, collision }) => {
  let dressed: PropSets | null = null;
  let shown: Environment | null = null;
  /** The sign frames have their own material, with the same snow to paint out. */
  const signBare = { value: 0 };
  let culledAt: { x: number; z: number } | null = null;

  const load = async (): Promise<void> => {
    const response = await fetch("data/props.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`Could not load data/props.json (${response.status})`);
    const file = (await response.json()) as PropsFile;
    if (file.schema !== PROPS_SCHEMA) throw new Error(`Unsupported props schema ${file.schema}`);
    dressed = propInstances(file, collision);
    culledAt = null;
    shown = null;
    const signs = signMeshes(file.signs, collision, renderer.capabilities.getMaxAnisotropy());
    const frames = signs.find((object) => object.name === "props-sign-frames") as THREE.Mesh | undefined;
    if (frames) dryable(frames.material as THREE.MeshLambertMaterial, signBare);
    scene.add(
      ...dressed.sets.map((set) => set.mesh),
      lightPools(file.props.lamp, collision),
      lampHalos(file.props.lamp, collision),
      ...signs,
    );
    // Solid only where the props are also drawn.
    if (collision instanceof PropCollision) collision.setPosts(solidPosts(file, collision));
    document.body.dataset.props = String(Object.values(file.props).reduce((sum, rows) => sum + rows.length, 0));
  };
  // The campus stays walkable without props, so a failure is reported and not fatal.
  load().catch((error: unknown) => console.error(error));

  return {
    update() {
      if (!dressed) return;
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
      for (const set of dressed.sets) set.cull(x, z);
    },
  };
};
