/**
 * Applies the dusk lighting preset once when the look stack is created, and at night lets the
 * lamp pools carry more of the path (ART-117). Dusk keeps the pools' own strength.
 */
import * as THREE from "three";
import type { LayerFactory } from "../layer.ts";
import { environmentOf } from "../environment.ts";
import { applyLighting } from "../lighting.ts";

/**
 * What the paved ground adds of its own at night, so shadowed asphalt under the moon's cold light
 * never drops to black (the pixel pass crushes it). It is a lift in light, not a texture change.
 */
const NIGHT_FLOOR = new THREE.Color("#0b1226");

/** The strength the lamp pools are built with (props/lampLight.ts), and what they get at night. */
const POOL_DUSK = 0.8;
const POOL_NIGHT = 0.95;

export const duskLight: LayerFactory = ({ scene, renderer }) => {
  applyLighting(scene, renderer, "dusk");
  let pools: THREE.Mesh | undefined;
  let shown = -1;
  let night: boolean | null = null;
  const lift = (on: boolean): void => {
    scene.getObjectByName("ground-details")?.traverse((object) => {
      const material = (object as THREE.Mesh).material;
      if (!(material instanceof THREE.MeshLambertMaterial)) return;
      const base = (material.userData.baseEmissive ??= material.emissive.clone()) as THREE.Color;
      material.emissive.copy(base);
      if (on) material.emissive.add(NIGHT_FLOOR);
    });
  };
  return {
    update() {
      const isNight = environmentOf(scene).time === "night";
      if (isNight !== night && scene.getObjectByName("ground-details")) {
        night = isNight;
        lift(isNight);
      }
      pools ??= scene.getObjectByName("props-lamp-pools") as THREE.Mesh | undefined;
      const material = pools?.material as THREE.ShaderMaterial | undefined;
      if (!material) return;
      const wanted = environmentOf(scene).time === "night" ? POOL_NIGHT : POOL_DUSK;
      if (wanted === shown) return;
      shown = wanted;
      (material.uniforms.strength as THREE.IUniform<number>).value = wanted;
    },
  };
};
