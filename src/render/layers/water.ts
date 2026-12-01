/**
 * Water (FEAT-204.2), only where OpenStreetMap maps it: data/water.json holds two outdoor
 * fountains and the stream segments on the campus box's west edge. Outlines and lines are
 * mapped; the basin rim, water level and stream width are assumed. In winter it is drawn
 * frozen. Cosmetic only: the player walks through it. One draw call for water, one for rims.
 */
import * as THREE from "three";
import data from "../../../data/water.json" with { type: "json" };
import { sampleTerrain } from "../../world/terrain.ts";
import type { Building, TerrainGrid } from "../../world/types.ts";
import { environmentOf, type Environment } from "../environment.ts";
import type { LayerFactory } from "../layer.ts";
import { PALETTE } from "../tokens.ts";
import { drape, ribbonPolygons } from "./ground/drape.ts";
import { MeshBuilder, planarUv, rgb, type Point } from "./ground/mesh.ts";
import { reducedMotion } from "./snowfall.ts";
import { dryable } from "../props/dry.ts";

/** Assumed sizes in metres. A rim low enough to step over, since it does not block walking. */
export const WATER = { rimHeight: 0.22, rimWidth: 0.3, level: 0.15, streamHalfWidth: 0.55, streamLift: 0.05 } as const;

export interface WaterFeature {
  id: string;
  kind: string;
  name?: string;
  points: number[];
}

export const WATER_FEATURES: readonly WaterFeature[] = data.features;

const pairs = (flat: readonly number[]): [number, number][] =>
  Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2]!, flat[i * 2 + 1]!]);

/** Fountain basins as footprints, so that other things, such as grass, can keep out of them. */
export function fountainOutlines(features: readonly WaterFeature[] = WATER_FEATURES): Building[] {
  return features.filter((f) => f.kind === "fountain").map((f): Building => ({
    id: f.id, rings: [Float32Array.from(f.points)], height: 0, heightSource: "default", solid: true,
  }));
}

const STONE = rgb(PALETTE.limestone);
const STONE_SIDE = rgb("#6b696c");
const SNOW = rgb(PALETTE.snowLight);

export interface WaterMeshes {
  water: MeshBuilder;
  rim: MeshBuilder;
}

/** Flat basins inside a stone rim, and streams draped on the ground. */
export function waterMeshes(grid: TerrainGrid, features: readonly WaterFeature[] = WATER_FEATURES): WaterMeshes {
  const water = new MeshBuilder();
  const rim = new MeshBuilder();
  const uv = planarUv(1);
  for (const feature of features) {
    if (feature.kind === "stream") {
      for (const polygon of ribbonPolygons(feature.points, WATER.streamHalfWidth)) {
        drape(water, grid, polygon, WATER.streamLift, uv);
      }
      continue;
    }
    const outline = pairs(feature.points);
    const ground = ([x, z]: [number, number]): number => sampleTerrain(grid, x, z);
    // The water stands level, above the highest ground the basin touches.
    const top = Math.max(...outline.map(ground));
    const surface = top + WATER.level;
    const lip = top + WATER.rimHeight;
    const contour = outline.map(([x, z]) => new THREE.Vector2(x, z));
    for (const triangle of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const [a, b, c] = triangle.map((i): Point => [outline[i]![0], surface, outline[i]![1]]);
      water.face(a!, b!, c!, [0, 1, 0], uv);
    }
    const cx = outline.reduce((sum, p) => sum + p[0], 0) / outline.length;
    const cz = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;
    // The rim stands just outside the mapped outline.
    const wider = outline.map(([x, z]): [number, number] => {
      const length = Math.hypot(x - cx, z - cz) || 1;
      return [x + ((x - cx) / length) * WATER.rimWidth, z + ((z - cz) / length) * WATER.rimWidth];
    });
    outline.forEach((a, i) => {
      const j = (i + 1) % outline.length;
      const b = outline[j]!;
      const [wa, wb] = [wider[i]!, wider[j]!];
      const outward: Point = [(a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz];
      const inward: Point = [-outward[0], 0, -outward[2]];
      const at = (p: [number, number], y: number): Point => [p[0], y, p[1]];
      rim.quad(at(a, lip), at(b, lip), at(wb, lip), at(wa, lip), [0, 1, 0], uv, SNOW);
      rim.quad(at(wa, lip), at(wb, lip), at(wb, ground(wb) - 0.1), at(wa, ground(wa) - 0.1), outward, uv, STONE);
      rim.quad(at(a, lip), at(b, lip), at(b, surface - 0.02), at(a, surface - 0.02), inward, uv, STONE_SIDE);
    });
  }
  return { water, rim };
}

const vertexShader = /* glsl */ `
varying vec3 vAt;
#include <fog_pars_vertex>
void main() {
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 mvPosition = viewMatrix * vec4(vAt, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uFrozen;
uniform float uRain;
uniform float uSnow;
uniform vec3 uSky;
uniform vec3 uDeep;
uniform vec3 uIce;
uniform vec3 uSnowColor;
varying vec3 vAt;
#include <fog_pars_fragment>
float cellHash(vec2 cell) {
  return fract(sin(dot(cell, vec2(91.7, 233.3))) * 43758.5453);
}
void main() {
  // Hard 12 cm texels, like the rest of the look.
  vec2 p = floor(vAt.xz * 8.0) / 8.0;
  vec3 toEye = normalize(cameraPosition - vAt);
  // More sky at grazing angles.
  float mirror = mix(0.18, 0.75, pow(1.0 - clamp(toEye.y, 0.0, 1.0), 3.0));
  vec3 color;
  if (uFrozen > 0.5) {
    float crack = cellHash(floor(p * 1.4 + 0.6 * sin(p.yx * 2.3)));
    color = mix(uIce * (0.92 + 0.14 * crack), uSky, mirror * 0.45);
    // Blown snow in drifts on the ice.
    float drift = sin(p.x * 1.9 + sin(p.y * 1.3) * 2.0) + sin(p.y * 2.7 - p.x * 0.8);
    color = mix(color, uSnowColor, step(1.05 - 0.45 * uSnow, drift));
  } else {
    float wave = sin(p.x * 5.1 + uTime * 1.7 + sin(p.y * 2.3)) + sin(p.y * 6.3 - uTime * 1.3 + sin(p.x * 1.9));
    color = mix(uDeep, uSky, clamp(mirror + 0.16 * step(1.15, wave) - 0.08 * step(1.15, -wave), 0.0, 1.0));
    if (uRain > 0.5) {
      // Rings where drops land, one chance per half-metre cell.
      vec2 cell = floor(vAt.xz * 2.0);
      float age = fract(uTime * 1.4 + cellHash(cell));
      float ring = abs(length(fract(vAt.xz * 2.0) - 0.5) - age * 0.45);
      color = mix(color, uSky * 1.5, step(ring, 0.07) * (1.0 - age));
    }
  }
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export const water: LayerFactory = ({ scene, world }) => {
  const meshes = waterMeshes(world.terrain);
  if (!meshes.water.triangles) return {};
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uTime: { value: 0 },
    uFrozen: { value: 1 },
    uRain: { value: 0 },
    uSnow: { value: 1 },
    uSky: { value: new THREE.Color(PALETTE.skyHorizon) },
    uDeep: { value: new THREE.Color("#1c2c40") },
    uIce: { value: new THREE.Color("#7f9cbc") },
    uSnowColor: { value: new THREE.Color(PALETTE.snowLight) },
  };
  const surface = new THREE.Mesh(
    meshes.water.geometry(),
    new THREE.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, fog: true,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12,
    }),
  );
  surface.name = "water";
  scene.add(surface);
  const bare = { value: 0 };
  if (meshes.rim.triangles) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    dryable(material, bare);
    const rim = new THREE.Mesh(meshes.rim.geometry(), material);
    rim.name = "water-rims";
    rim.receiveShadow = true;
    scene.add(rim);
  }

  let shown: Environment | null = null;
  let time = 0;
  return {
    update({ dt }) {
      const environment = environmentOf(scene);
      if (scene.fog instanceof THREE.Fog) uniforms.uSky.value.copy(scene.fog.color);
      if (!reducedMotion(document.documentElement)) time += dt;
      uniforms.uTime.value = time;
      if (environment === shown) return;
      shown = environment;
      uniforms.uFrozen.value = environment.season === "winter" ? 1 : 0;
      uniforms.uRain.value = environment.wet;
      uniforms.uSnow.value = environment.snowCover;
      // The ice is not lit by the scene, so it dims with the night by hand.
      uniforms.uIce.value.set("#7f9cbc").multiplyScalar(environment.time === "night" ? 0.3 : 1);
      uniforms.uSnowColor.value.set(PALETTE.snowLight).multiplyScalar(environment.time === "night" ? 0.3 : 1);
      bare.value = environment.snowCover === 0 ? 1 : 0;
    },
  };
};
