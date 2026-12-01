/** Base blue-hour light and haze. The sky layer may replace the background. */
import * as THREE from "three";
import type { LayerFactory } from "../layer.ts";
import { LIGHT, PALETTE } from "../tokens.ts";

export const duskLight: LayerFactory = ({ scene }) => {
  const sky = new THREE.Color(PALETTE.skyHorizon);
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, LIGHT.fogNear, LIGHT.fogFar);
  const hemisphere = scene.getObjectByName("hemisphere") as THREE.HemisphereLight;
  hemisphere.color.set(LIGHT.hemisphereSky);
  hemisphere.groundColor.set(LIGHT.hemisphereGround);
  hemisphere.intensity = LIGHT.hemisphereIntensity;
  const sun = scene.getObjectByName("sun") as THREE.DirectionalLight;
  sun.color.set(LIGHT.sunColor);
  sun.intensity = LIGHT.sunIntensity;
  sun.position.set(...LIGHT.sunDirection);
  return {};
};
