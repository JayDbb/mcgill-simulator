/**
 * The terrain splat: tiled textures chosen per half metre by a lawn mask. Two snow textures in
 * winter; lawn and soil without snow; a patchy mix of both under a dusting (FEAT-204.1).
 */
import * as THREE from "three";
import type { WorldData } from "../../../world/types.ts";
import { landmarkOutlines } from "./build.ts";
import { driftTexture, rippleTexture } from "./textures.ts";
import { snowStrokes, type Stroke } from "./tracks.ts";

const TEXEL = 0.5;
/**
 * OSM maps no lawn on most of the hillsides and yards around buildings, and the unmapped ground
 * reads as bare grey gravel. Within this many metres of a building or landmark it is lawn (snow
 * in winter) unless a mapped area says otherwise; roads, paths and paving draw over it.
 */
export const VERGE = 30;
/** A little light of its own, so snow stays pale in the blue hour and walkways stand out on it. */
export const SNOW_GLOW = "#111a30";
/** Bare ground needs far less of it. */
export const BARE_GLOW = "#0e1312";

/** Strokes into the mask, as green added to whatever is there so the lawn and pitch bits survive. */
function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], green: number, minX: number, minZ: number): void {
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = `rgb(0,${green},0)`;
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    ctx.lineWidth = Math.max(1, stroke.width / TEXEL);
    ctx.setLineDash(stroke.dash ? stroke.dash.map((d) => d / TEXEL) : []);
    ctx.beginPath();
    for (let i = 0; i < stroke.points.length; i += 2) {
      const x = (stroke.points[i]! - minX) / TEXEL, y = (stroke.points[i + 1]! - minZ) / TEXEL;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (stroke.closed) ctx.closePath();
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalCompositeOperation = "source-over";
}

/**
 * Red where OSM maps a lawn, park or garden; red and blue on pitches; black elsewhere. Green marks
 * snow that is heaped (about a third) or trodden flat (full): see `snowStrokes`.
 */
function lawnMask(world: WorldData, minX: number, minZ: number, width: number, depth: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width / TEXEL);
  canvas.height = Math.ceil(depth / TEXEL);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#f00";
  ctx.fillStyle = "#f00";
  ctx.lineWidth = (VERGE * 2) / TEXEL;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const building of [...world.buildings, ...landmarkOutlines(world)]) {
    for (const ring of building.rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const x = (ring[i]! - minX) / TEXEL, y = (ring[i + 1]! - minZ) / TEXEL;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
  }
  ctx.stroke();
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
  const { piles, trodden } = snowStrokes(world);
  drawStrokes(ctx, piles, 96, minX, minZ);
  drawStrokes(ctx, trodden, 255, minX, minZ);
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
    rippleMap: { value: rippleTexture() },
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
uniform sampler2D lawnMask, snowMap, packedMap, driftMap, rippleMap, grassMap, soilMap;
uniform float snowCover;
uniform vec2 maskOrigin, maskSize;
varying vec2 vGround;`)
      .replace("#include <map_fragment>", `
// 4 m per repeat is 16 texture pixels per metre.
vec3 fresh = texture2D(snowMap, vGround / 4.0).rgb;
vec3 trodden = texture2D(packedMap, vGround / 4.0).rgb;
vec4 maskAt = texture2D(lawnMask, (vGround - maskOrigin) / maskSize);
vec2 lawn = maskAt.rb;
vec3 pitch = fresh * vec3(0.9, 0.94, 1.0);
vec3 surface = mix(trodden, mix(fresh, pitch, step(0.5, lawn.g)), step(0.5, lawn.r));
// Broad soft drifts hide the repeat.
float drift = texture2D(driftMap, vGround.yx / 47.0).g;
// Wind from the north-west: long drifts, and sastrugi ripples in the scoured patches.
vec2 wind = vec2(0.82 * vGround.x - 0.57 * vGround.y, 0.57 * vGround.x + 0.82 * vGround.y);
float lee = texture2D(driftMap, wind / vec2(22.0, 70.0)).g;
float crest = smoothstep(0.52, 0.66, texture2D(driftMap, wind / vec2(9.0, 31.0) + 0.37).g);
float scour = smoothstep(0.45, 0.62, texture2D(driftMap, wind / vec2(38.0, 26.0) + 0.71).g);
float ripple = texture2D(rippleMap, vec2(wind.x / 7.0, wind.y / 3.4)).g - 0.5;
surface *= 1.0 + (step(0.5, lee) - 0.5) * 0.045 + crest * 0.05 + ripple * scour * 0.2;
// Snow shovelled flat or trodden is the greyer, packed kind; heaped snow stays fresh and bright.
float tread = step(0.85, maskAt.g);
float heaped = step(0.2, maskAt.g) * step(maskAt.g, 0.6);
surface = mix(surface, trodden * 1.06, tread * 0.62);
surface = surface * (1.0 + heaped * 0.05);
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
