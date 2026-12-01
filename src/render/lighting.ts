/** Day / dusk / night lighting presets (FEAT-106.1, SPEC §9.2). */
import * as THREE from "three";
import type { TimePreset } from "../ui/hud.ts";
import { LIGHT, PALETTE } from "./tokens.ts";

export interface LightingPreset {
  sky: string;
  fogNear: number;
  fogFar: number;
  hemisphereSky: string;
  hemisphereGround: string;
  hemisphereIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunDirection: readonly [number, number, number];
  exposure: number;
}

export const LIGHTING: Record<TimePreset, LightingPreset> = {
  day: {
    sky: "#b9cbe0",
    fogNear: 250,
    fogFar: 900,
    hemisphereSky: "#eef4ff",
    hemisphereGround: "#6b6250",
    hemisphereIntensity: 1.6,
    sunColor: "#fff2dc",
    sunIntensity: 1.8,
    sunDirection: [-0.6, 1, 0.5],
    exposure: 1,
  },
  dusk: {
    sky: PALETTE.skyHorizon,
    fogNear: LIGHT.fogNear,
    fogFar: LIGHT.fogFar,
    hemisphereSky: LIGHT.hemisphereSky,
    hemisphereGround: LIGHT.hemisphereGround,
    hemisphereIntensity: LIGHT.hemisphereIntensity,
    sunColor: LIGHT.sunColor,
    sunIntensity: LIGHT.sunIntensity,
    sunDirection: LIGHT.sunDirection,
    exposure: 1.05,
  },
  night: {
    sky: PALETTE.skyTop,
    fogNear: 80,
    fogFar: 550,
    hemisphereSky: "#2a3558",
    hemisphereGround: "#1a1c28",
    hemisphereIntensity: 0.55,
    sunColor: "#c8d4f0",
    sunIntensity: 0.25,
    sunDirection: [0.35, 0.25, -0.7],
    exposure: 1.15,
  },
};

/** Restyle the named base lights and fog from buildScene. */
export function applyLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  preset: TimePreset | LightingPreset,
): void {
  const lighting = typeof preset === "string" ? LIGHTING[preset] : preset;
  const sky = new THREE.Color(lighting.sky);
  scene.background = sky;
  if (scene.fog instanceof THREE.Fog) {
    scene.fog.color.copy(sky);
    scene.fog.near = lighting.fogNear;
    scene.fog.far = lighting.fogFar;
  } else {
    scene.fog = new THREE.Fog(sky, lighting.fogNear, lighting.fogFar);
  }
  const hemisphere = scene.getObjectByName("hemisphere") as THREE.HemisphereLight | undefined;
  if (hemisphere) {
    hemisphere.color.set(lighting.hemisphereSky);
    hemisphere.groundColor.set(lighting.hemisphereGround);
    hemisphere.intensity = lighting.hemisphereIntensity;
  }
  const sun = scene.getObjectByName("sun") as THREE.DirectionalLight | undefined;
  if (sun) {
    sun.color.set(lighting.sunColor);
    sun.intensity = lighting.sunIntensity;
    sun.position.set(...lighting.sunDirection);
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = lighting.exposure;
}
