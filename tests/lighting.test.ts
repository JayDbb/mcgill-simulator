/** FEAT-106.1 / FEAT-106.2: day / dusk / night lighting, shadows, building lights. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  BUILDING_LIGHT_SITES,
  LIGHTING,
  applyLighting,
  configureShadows,
  ensureBuildingLights,
} from "../src/render/lighting.ts";
import { LIGHT, PALETTE } from "../src/render/tokens.ts";

function litScene(): { scene: THREE.Scene; renderer: THREE.WebGLRenderer } {
  const scene = new THREE.Scene();
  const hemisphere = new THREE.HemisphereLight("#ffffff", "#000000", 1);
  hemisphere.name = "hemisphere";
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight("#ffffff", 1);
  sun.name = "sun";
  scene.add(sun);
  const terrain = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial());
  terrain.name = "terrain";
  scene.add(terrain);
  const buildings = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial());
  buildings.name = "buildings";
  scene.add(buildings);
  // Vitest has no DOM canvas; only the exposure / shadowMap fields are exercised.
  const renderer = {
    toneMapping: THREE.NoToneMapping,
    toneMappingExposure: 1,
    shadowMap: { enabled: false, type: THREE.BasicShadowMap },
  } as THREE.WebGLRenderer;
  return { scene, renderer };
}

describe("FEAT-106.1 lighting presets", () => {
  it("defines distinct day, dusk and night skies and exposures", () => {
    expect(LIGHTING.day.sky).not.toBe(LIGHTING.dusk.sky);
    expect(LIGHTING.dusk.sky).toBe(PALETTE.skyHorizon);
    expect(LIGHTING.night.sky).toBe(PALETTE.skyTop);
    expect(LIGHTING.night.sunIntensity).toBeLessThan(LIGHTING.day.sunIntensity);
    expect(LIGHTING.dusk.sunIntensity).toBe(LIGHT.sunIntensity);
    expect(LIGHTING.day.exposure).toBeCloseTo(1, 5);
  });

  it("applies fog, hemisphere, sun and exposure for each preset", () => {
    const { scene, renderer } = litScene();
    applyLighting(scene, renderer, "night");
    expect((scene.background as THREE.Color).getHexString()).toBe(
      new THREE.Color(LIGHTING.night.sky).getHexString(),
    );
    expect(scene.fog).toBeInstanceOf(THREE.Fog);
    const fog = scene.fog as THREE.Fog;
    expect(fog.near).toBe(LIGHTING.night.fogNear);
    expect(fog.far).toBe(LIGHTING.night.fogFar);
    const sun = scene.getObjectByName("sun") as THREE.DirectionalLight;
    expect(sun.intensity).toBe(LIGHTING.night.sunIntensity);
    expect(renderer.toneMappingExposure).toBe(LIGHTING.night.exposure);

    applyLighting(scene, renderer, "day");
    expect(sun.intensity).toBe(LIGHTING.day.sunIntensity);
    expect(renderer.toneMappingExposure).toBe(LIGHTING.day.exposure);

    applyLighting(scene, renderer, "dusk");
    expect(sun.intensity).toBe(LIGHTING.dusk.sunIntensity);
  });
});

describe("FEAT-106.2 shadows and building lights", () => {
  it("enables sun shadows on buildings and receive on terrain", () => {
    const { scene, renderer } = litScene();
    configureShadows(renderer, scene);
    expect(renderer.shadowMap.enabled).toBe(true);
    const sun = scene.getObjectByName("sun") as THREE.DirectionalLight;
    expect(sun.castShadow).toBe(true);
    expect((scene.getObjectByName("terrain") as THREE.Mesh).receiveShadow).toBe(true);
    expect((scene.getObjectByName("buildings") as THREE.Mesh).castShadow).toBe(true);
  });

  it("turns landmark PointLights on at night and off by day", () => {
    const { scene, renderer } = litScene();
    applyLighting(scene, renderer, "day");
    const lights = ensureBuildingLights(scene);
    expect(lights.children.length).toBe(BUILDING_LIGHT_SITES.length);
    expect((lights.children[0] as THREE.PointLight).intensity).toBe(0);
    applyLighting(scene, renderer, "night");
    expect((lights.children[0] as THREE.PointLight).intensity).toBe(LIGHTING.night.buildingLightIntensity);
    applyLighting(scene, renderer, "dusk");
    expect((lights.children[0] as THREE.PointLight).intensity).toBe(LIGHTING.dusk.buildingLightIntensity);
  });
});
