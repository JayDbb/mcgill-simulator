/**
 * The flag on the Arts Building's pole: one small cloth mesh, one draw call, lit like the rest of
 * the scene. The wind ripples it, calm and rain let it hang, and reduced motion holds it still.
 * Everything it needs to know about the flag is in ../mcgillFlag.ts, including the switch.
 */
import * as THREE from "three";
import { sampleTerrain } from "../../world/terrain.ts";
import { environmentOf } from "../environment.ts";
import type { LayerFactory } from "../layer.ts";
import { ARTS_AXIS, ARTS_POLE } from "../landmarks/arts.ts";
import { EMBLEM, FLAG, SHOW_MCGILL_FLAG, emblemPixels, flagLift } from "../mcgillFlag.ts";
import { reducedMotion } from "./snowfall.ts";

/** The calm cloth droops about its top corner by this much (radians, 15 degrees): it stays a flag, not a curtain. */
export const HANG = 0.26;
/** And sags this far (metres) at the free end under its own weight when there is no wind. */
const SAG = 0.22;
/** Triangles in the cloth. */
export const FLAG_TRIANGLES = FLAG.segmentsX * FLAG.segmentsY * 2;

/** A flat grid in the cloth's own plane: x along the flag from the pole, y down from the top corner. */
export function flagGeometry(): THREE.BufferGeometry {
  const { width, height, segmentsX: nx, segmentsY: ny } = FLAG;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      positions.push((i / nx) * width, -(j / ny) * height, 0);
      uvs.push(i / nx, 1 - j / ny);
    }
  }
  const index: number[] = [];
  const row = nx + 1;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

interface Uniforms {
  uTime: { value: number };
  uLift: { value: number };
  uRipple: { value: number };
}

const SHAPE = /* glsl */ `
uniform float uTime;
uniform float uLift;
uniform float uRipple;
const float FLAG_W = ${FLAG.width.toFixed(3)};
const float FLAG_HANG = ${HANG.toFixed(3)};
const float FLAG_SAG = ${SAG.toFixed(3)};
// Sideways ripple: pinned at the pole, growing along the cloth, running to the free end.
float flagZ(float x) {
  float s = x / FLAG_W;
  float phase = 7.0 * s - uTime * 4.2;
  return uRipple * s * (sin(phase) + 0.35 * sin(2.1 * phase + 1.3));
}
`;

function clothMaterial(uniforms: Uniforms, texture: THREE.Texture): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    map: texture,
    side: THREE.DoubleSide,
    // The cloth glows a little in its own colours (not a grey wash), so the white stays white at dusk
    // while the red stays red; the scene light still shades the folds.
    emissive: "#ffffff",
    emissiveMap: texture,
    emissiveIntensity: 0.7,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SHAPE}`)
      .replace("#include <beginnormal_vertex>", `
float theta = (1.0 - uLift) * FLAG_HANG;
float slope = (flagZ(position.x + 0.03) - flagZ(position.x - 0.03)) / 0.06;
vec3 objectNormal = normalize(vec3(-slope, 0.0, 1.0));
objectNormal = vec3(objectNormal.x * cos(theta), -objectNormal.x * sin(theta), objectNormal.z);`)
      .replace("#include <begin_vertex>", `
float sagS = position.x / FLAG_W;
vec3 transformed = vec3(position.x, position.y - (1.0 - uLift) * FLAG_SAG * sagS * sagS, flagZ(position.x));
transformed.xy = vec2(transformed.x * cos(theta) + transformed.y * sin(theta), -transformed.x * sin(theta) + transformed.y * cos(theta));
transformed.z += 0.1;`);
  };
  material.customProgramCacheKey = () => "mcgill-flag";
  return material;
}

/** `enabled` is only for tests; the game passes the switch. */
export const makeMcgillFlag = (enabled: boolean): LayerFactory => ({ scene, world }) => {
  const present = world.buildings.some((b) => b.id === "way/21340756");
  if (!enabled || !present) return {};

  const [ax, az] = ARTS_AXIS;
  const length = Math.hypot(ax, az);
  const toWorld = (s: number, d: number): [number, number] => [(s * ax - d * az) / length, (s * az + d * ax) / length];
  const [dx, dz] = toWorld(ARTS_POLE.datumS, ARTS_POLE.datumD);
  const datum = sampleTerrain(world.terrain, dx, dz);
  const [x, z] = toWorld(ARTS_POLE.s, ARTS_POLE.d);

  const uniforms: Uniforms = { uTime: { value: 0 }, uLift: { value: 0.5 }, uRipple: { value: 0 } };
  const texture = new THREE.DataTexture(emblemPixels(), EMBLEM.width, EMBLEM.height);
  // Crisp texels up close, mipmapped so the emblem does not shimmer from afar.
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const mesh = new THREE.Mesh(flagGeometry(), clothMaterial(uniforms, texture));
  mesh.name = "mcgill-flag";
  // Hung just under the top of the pole, running along the facade (+s) to the lee.
  mesh.position.set(x, datum + ARTS_POLE.top - 0.3, z);
  mesh.rotation.y = Math.atan2(-az, ax);
  // The shader moves the vertices, so the static bounds are wrong.
  mesh.frustumCulled = false;
  scene.add(mesh);

  let time = 0;
  let started = false;
  return {
    update({ dt }) {
      const environment = environmentOf(scene);
      const still = reducedMotion(document.documentElement);
      const target = flagLift(environment.wind, environment.wet);
      uniforms.uLift.value = started ? uniforms.uLift.value + (target - uniforms.uLift.value) * (1 - Math.exp(-dt * 1.5)) : target;
      started = true;
      if (!still) time += dt;
      uniforms.uTime.value = time;
      // Ripple grows with the lift; a hanging flag only stirs, and a held one does not move at all.
      uniforms.uRipple.value = still ? 0 : 0.03 + 0.2 * uniforms.uLift.value;
    },
  };
};

export const mcgillFlag: LayerFactory = makeMcgillFlag(SHOW_MCGILL_FLAG);
