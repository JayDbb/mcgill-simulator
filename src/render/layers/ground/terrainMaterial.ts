/** The terrain splat: two tiled snow textures, chosen per half metre by a lawn mask. */
import * as THREE from "three";
import type { WorldData } from "../../../world/types.ts";
import { driftTexture } from "./textures.ts";

const TEXEL = 0.5;
/** A little light of its own, so snow stays pale in the blue hour and walkways stand out on it. */
export const SNOW_GLOW = "#111a30";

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

export function terrainMaterial(world: WorldData, snow: THREE.Texture, packed: THREE.Texture): THREE.MeshLambertMaterial {
  const { minX, minZ, cellSize, cols, rows } = world.terrain;
  const width = (cols - 1) * cellSize;
  const depth = (rows - 1) * cellSize;
  const uniforms = {
    lawnMask: { value: lawnMask(world, minX, minZ, width, depth) },
    snowMap: { value: snow },
    packedMap: { value: packed },
    driftMap: { value: driftTexture() },
    maskOrigin: { value: new THREE.Vector2(minX, minZ) },
    maskSize: { value: new THREE.Vector2(Math.ceil(width / TEXEL) * TEXEL, Math.ceil(depth / TEXEL) * TEXEL) },
  };
  const material = new THREE.MeshLambertMaterial({ emissive: SNOW_GLOW });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vGround;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
uniform sampler2D lawnMask, snowMap, packedMap, driftMap;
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
diffuseColor.rgb *= surface * (0.9 + 0.18 * drift);`);
  };
  return material;
}
