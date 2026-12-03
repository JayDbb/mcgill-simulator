/** ART-104.2: ploughed snow along the edges of cleared walkways and streets. Cosmetic only. */
import * as THREE from "three";
import { environmentOf } from "../environment.ts";
import { sliced, yieldToEventLoop } from "../../core/slice.ts";
import type { AsyncLayerFactory } from "../layer.ts";
import { edgeContext, SNOWBANK_CELL, snowbankSteps } from "./ground/build.ts";
import { SNOW_GLOW } from "./ground/terrainMaterial.ts";
import { TEXTURES } from "./ground/textures.ts";

export const snowbanks: AsyncLayerFactory = async ({ scene, world }) => {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: TEXTURES.snow(), emissive: SNOW_GLOW });
  const group = new THREE.Group();
  group.name = "snowbanks";
  await yieldToEventLoop();
  const context = edgeContext(world);
  for (const chunk of await sliced(snowbankSteps(world, SNOWBANK_CELL, context))) {
    const mesh = new THREE.Mesh(chunk.geometry(), material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  scene.add(group);
  return {
    update() {
      // Ploughed banks are a winter thing; a first dusting leaves none.
      group.visible = environmentOf(scene).season === "winter";
    },
  };
};
