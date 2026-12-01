/**
 * The terrain splat: tiled textures chosen per half metre by a lawn mask. Two snow textures in
 * winter; lawn and soil without snow; a patchy mix of both under a dusting (FEAT-204.1).
 */
import * as THREE from "three";
import type { WorldData } from "../../../world/types.ts";
import { driftTexture } from "./textures.ts";

const TEXEL = 0.5;
/** A little light of its own, so snow stays pale in the blue hour and walkways stand out on it. */
export const SNOW_GLOW = "#111a30";
/** Bare ground needs far less of it. */
export const BARE_GLOW = "#0e1312";

/** Red where OSM maps a lawn, park or garden; red and blue on pitches; black elsewhere. */
function lawnMask(world: WorldData, minX: number, minZ: number, width: number, depth: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width / TEXEL);
  canvas.height = Math.ceil(depth / TEXEL);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const patch of world.areas) {
    ctx.beginPath();
    for (const ring of patch.rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const x = (ring[i]! - minX) / TEXEL;
        const y = (ring[i + 1]! - minZ) / TEXEL;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
    ctx.fillStyle = patch.kind === "pitch" ? "#f0f" : "#f00";
    ctx.fill("evenodd");
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

export interface TerrainTextures {
  snow: THREE.Texture;
  packed: THREE.Texture;
  /** The lawn without snow; swapped between seasons. */
  lawn: THREE.Texture;
  soil: THREE.Texture;
}

export interface TerrainMaterial extends THREE.MeshLambertMaterial {
  /** `cover` is the share of snow on the ground, 0 to 1. */
  setSurface(cover: number, lawn: THREE.Texture): void;
}

export function terrainMaterial(world: WorldData, { snow, packed, lawn, soil }: TerrainTextures): TerrainMaterial {
  const { minX, minZ, cellSize, cols, rows } = world.terrain;
  const width = (cols - 1) * cellSize;
  const depth = (rows - 1) * cellSize;
  const uniforms = {
    lawnMask: { value: lawnMask(world, minX, minZ, width, depth) },
    snowMap: { value: snow },
    packedMap: { value: packed },
    driftMap: { value: driftTexture() },
    grassMap: { value: lawn },
    soilMap: { value: soil },
    snowCover: { value: 1 },
    maskOrigin: { value: new THREE.Vector2(minX, minZ) },
    maskSize: { value: new THREE.Vector2(Math.ceil(width / TEXEL) * TEXEL, Math.ceil(depth / TEXEL) * TEXEL) },
  };
  const material = new THREE.MeshLambertMaterial({ emissive: SNOW_GLOW }) as TerrainMaterial;
  material.setSurface = (cover, grass) => {
    uniforms.snowCover.value = cover;
    uniforms.grassMap.value = grass;
    material.emissive.set(BARE_GLOW).lerp(new THREE.Color(SNOW_GLOW), cover);
  };
  material.customProgramCacheKey = () => "terrain";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vGround;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
uniform sampler2D lawnMask, snowMap, packedMap, driftMap, grassMap, soilMap;
uniform float snowCover;
uniform vec2 maskOrigin, maskSize;
varying vec2 vGround;`)
      .replace("#include <map_fragment>", `
// 4 m per repeat is 16 texture pixels per metre.
vec3 fresh = texture2D(snowMap, vGround / 4.0).rgb;
vec3 trodden = texture2D(packedMap, vGround / 4.0).rgb;
vec2 lawn = texture2D(lawnMask, (vGround - maskOrigin) / maskSize).rb;
vec3 pitch = fresh * vec3(0.9, 0.94, 1.0);
vec3 surface = mix(trodden, mix(fresh, pitch, step(0.5, lawn.g)), step(0.5, lawn.r));
// Broad soft drifts hide the repeat.
float drift = texture2D(driftMap, vGround.yx / 47.0).g;
if (snowCover < 1.0) {
  vec3 grass = texture2D(grassMap, vGround / 4.0).rgb;
  vec3 turf = grass * mix(vec3(1.0), vec3(0.88, 1.06, 0.9), step(0.5, lawn.g));
  vec3 bare = mix(texture2D(soilMap, vGround / 4.0).rgb, turf, step(0.5, lawn.r));
  // A dusting lies in patches a few metres across and thins on open ground.
  float patches = texture2D(driftMap, vGround / 11.0).g * 0.65 + texture2D(driftMap, vGround / 3.3).g * 0.35;
  float dusted = snowCover <= 0.0 ? 0.0 : smoothstep(-0.1, 0.1, snowCover - 0.2 - patches) * 0.88;
  surface = mix(bare, surface, dusted);
}
diffuseColor.rgb *= surface * (0.9 + 0.18 * drift);`);
  };
  return material;
}
