/** Day / dusk / night lighting presets (FEAT-106.1–.2, SPEC §9.2). */
import * as THREE from "three";
import { toLocal } from "../core/coords.ts";
import type { HudPreferences, TimePreset, WeatherPreset } from "../ui/hud.ts";
import { HAZE, skyDirection, SUN } from "./layers/sky.ts";
import { NIGHT_RIM } from "./nightRim.ts";
import { WINDOW_LIGHT, windowLightFor } from "./windowLight.ts";
import { BASE_PREFERENCES, environmentFor } from "./environment.ts";
import { FOLIAGE_SEASON, foliageSeasonFor } from "./facades/season.ts";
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
  toneMapping: THREE.ToneMapping;
  /** Warm facade PointLights (0 = off for daytime). */
  buildingLightIntensity: number;
}

/** Landmark sites that glow after sunset (FEAT-106.2). */
export const BUILDING_LIGHT_SITES = [
  { lat: 45.505233, lon: -73.577635, height: 10 },
  { lat: 45.50415, lon: -73.57745, height: 9 },
  { lat: 45.50337, lon: -73.57468, height: 7 },
] as const;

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
    toneMapping: THREE.ACESFilmicToneMapping,
    buildingLightIntensity: 0,
  },
  // The art direction's blue hour, with the sky layer's haze and sun. Its colours were authored
  // without tone mapping, which the pixel pass (a render target) never applies anyway.
  dusk: {
    sky: HAZE.color,
    fogNear: HAZE.near,
    fogFar: HAZE.far,
    hemisphereSky: LIGHT.hemisphereSky,
    hemisphereGround: LIGHT.hemisphereGround,
    hemisphereIntensity: LIGHT.hemisphereIntensity,
    sunColor: LIGHT.sunColor,
    sunIntensity: LIGHT.sunIntensity,
    sunDirection: skyDirection(SUN.bearing, SUN.lightElevation).toArray(),
    exposure: 1.05,
    toneMapping: THREE.NoToneMapping,
    buildingLightIntensity: 0.7,
  },
  night: {
    sky: PALETTE.skyTop,
    fogNear: 80,
    fogFar: 550,
    // ART-117: a moonlit floor, so ground and avatar stay readable (see tests/night-luma.test.ts).
    hemisphereSky: "#4d62a0",
    hemisphereGround: "#2d3552",
    hemisphereIntensity: 0.95,
    sunColor: "#b8c8f0",
    sunIntensity: 0.85,
    sunDirection: [0.35, 0.6, -0.6],
    exposure: 1.15,
    toneMapping: THREE.ACESFilmicToneMapping,
    buildingLightIntensity: 1.5,
  },
};

/** Enable sun shadow maps on the gray-box terrain and buildings. */
export function configureShadows(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const sun = scene.getObjectByName("sun") as THREE.DirectionalLight | undefined;
  if (sun) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    const cam = sun.shadow.camera;
    cam.near = 1;
    cam.far = 450;
    cam.left = -160;
    cam.right = 160;
    cam.top = 160;
    cam.bottom = -160;
    cam.updateProjectionMatrix();
  }
  const terrain = scene.getObjectByName("terrain") as THREE.Mesh | undefined;
  if (terrain) {
    terrain.castShadow = false;
    terrain.receiveShadow = true;
  }
  const buildings = scene.getObjectByName("buildings") as THREE.Mesh | undefined;
  if (buildings) {
    buildings.castShadow = true;
    buildings.receiveShadow = true;
  }
}

/** Create warm landmark PointLights once; intensity is driven by applyLighting. */
export function ensureBuildingLights(scene: THREE.Scene): THREE.Group {
  const existing = scene.getObjectByName("building-lights");
  if (existing) return existing as THREE.Group;
  const group = new THREE.Group();
  group.name = "building-lights";
  for (const site of BUILDING_LIGHT_SITES) {
    const { x, z } = toLocal({ lat: site.lat, lon: site.lon });
    const light = new THREE.PointLight(PALETTE.warmLight, 0, 45, 2);
    light.position.set(x, site.height, z);
    group.add(light);
  }
  scene.add(group);
  return group;
}

/** Restyle the named base lights, fog, and building lights from buildScene. */
export function applyLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  preset: TimePreset | LightingPreset,
): void {
  const lighting = typeof preset === "string" ? LIGHTING[preset] : preset;
  // The sky layer repaints its dome to match.
  if (typeof preset === "string") scene.userData.timePreset = preset;
  const sky = new THREE.Color(lighting.sky);
  scene.background = sky;
  // A quality level may close the haze in; what lies beyond it is then left out as well.
  const reach = typeof scene.userData.drawScale === "number" ? scene.userData.drawScale : 1;
  if (scene.fog instanceof THREE.Fog) {
    scene.fog.color.copy(sky);
    scene.fog.near = lighting.fogNear * reach;
    scene.fog.far = lighting.fogFar * reach;
  } else {
    scene.fog = new THREE.Fog(sky, lighting.fogNear * reach, lighting.fogFar * reach);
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
    sun.position.set(...lighting.sunDirection).normalize().multiplyScalar(200);
  }
  const lights = ensureBuildingLights(scene);
  for (const child of lights.children) {
    if (child instanceof THREE.PointLight) child.intensity = lighting.buildingLightIntensity;
  }
  NIGHT_RIM.value = scene.userData.timePreset === "night" ? 1 : 0;
  const chosen = scene.userData.environment as { weather: WeatherPreset } | undefined;
  WINDOW_LIGHT.value = windowLightFor((scene.userData.timePreset as TimePreset | undefined) ?? "dusk", chosen?.weather ?? "snow");
  const { season, snowCover } = environmentFor((scene.userData.environment as HudPreferences | undefined) ?? BASE_PREFERENCES);
  FOLIAGE_SEASON.value = foliageSeasonFor(season, snowCover);
  renderer.toneMapping = lighting.toneMapping;
  renderer.toneMappingExposure = lighting.exposure;
}
