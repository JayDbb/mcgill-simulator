/** Trees, lamps, street furniture, signs and works props from data/props.json. */
import { PropCollision } from "../../world/propCollision.ts";
import type { LayerFactory } from "../layer.ts";
import type { CulledInstances } from "../props/instances.ts";
import { lampHalos, lightPools } from "../props/lampLight.ts";
import { propInstances, solidPosts } from "../props/scene.ts";
import { PROPS_SCHEMA, type PropsFile } from "../props/schema.ts";
import { signMeshes } from "../props/signs.ts";

/** Culling is redone after the camera has moved this far. */
const RECULL_DISTANCE = 6;

export const props: LayerFactory = ({ renderer, scene, camera, collision }) => {
  let sets: CulledInstances[] = [];
  let culledAt: { x: number; z: number } | null = null;

  const load = async (): Promise<void> => {
    const response = await fetch("data/props.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`Could not load data/props.json (${response.status})`);
    const file = (await response.json()) as PropsFile;
    if (file.schema !== PROPS_SCHEMA) throw new Error(`Unsupported props schema ${file.schema}`);
    sets = propInstances(file, collision);
    culledAt = null;
    scene.add(
      ...sets.map((set) => set.mesh),
      lightPools(file.props.lamp, collision),
      lampHalos(file.props.lamp, collision),
      ...signMeshes(file.signs, collision, renderer.capabilities.getMaxAnisotropy()),
    );
    // Solid only where the props are also drawn.
    if (collision instanceof PropCollision) collision.setPosts(solidPosts(file, collision));
    document.body.dataset.props = String(Object.values(file.props).reduce((sum, rows) => sum + rows.length, 0));
  };
  // The campus stays walkable without props, so a failure is reported and not fatal.
  load().catch((error: unknown) => console.error(error));

  return {
    update() {
      const { x, z } = camera.position;
      if (!sets.length || (culledAt && Math.hypot(x - culledAt.x, z - culledAt.z) < RECULL_DISTANCE)) return;
      culledAt = { x, z };
      for (const set of sets) set.cull(x, z);
    },
  };
};
