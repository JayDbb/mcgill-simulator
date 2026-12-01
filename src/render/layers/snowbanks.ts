/** ART-104.2: ploughed snow along the edges of cleared walkways and streets. Cosmetic only. */
import * as THREE from "three";
import { environmentOf } from "../environment.ts";
import type { LayerFactory } from "../layer.ts";
import { buildSnowbanks } from "./ground/build.ts";
import { SNOW_GLOW } from "./ground/terrainMaterial.ts";
import { TEXTURES } from "./ground/textures.ts";

export const snowbanks: LayerFactory = ({ scene, world }) => {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: TEXTURES.snow(), emissive: SNOW_GLOW });
  const group = new THREE.Group();
  group.name = "snowbanks";
  for (const chunk of buildSnowbanks(world)) {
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
