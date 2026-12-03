/**
 * The terrain splat: tiled textures chosen per half metre by a lawn mask. Two snow textures in
 * winter; lawn and soil without snow; a patchy mix of both under a dusting (FEAT-204.1).
 */
import * as THREE from "three";
import { boxOf, type Box } from "../../../core/progressive.ts";
import { type Steps } from "../../../core/slice.ts";
import type { WorldData } from "../../../world/types.ts";
import { landmarkOutlines } from "./build.ts";
import { driftTexture, rippleTexture } from "./textures.ts";
import { landmarkPaved } from "../../landmarks/build.ts";
import { MAX_SLOPE, FORECOURT_MARGIN, MASK_TILE, EdgeIndex, paintedTiles, pavingOf, slopeAt } from "./paving.ts";
import { paintRink, RINK } from "./rink.ts";
import { snowStrokes, type Stroke } from "./tracks.ts";

const TEXEL = 0.5;
/** Rows of the paving mask checked between two turns of the browser. */
const BAND = 48;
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

/** Where on the mask one pass paints: inside `outer`, outside `inner` (a ring of the progressive load). */
export interface MaskRegion {
  outer: Box;
  inner: Box | null;
}

type Rect = [number, number, number, number];

/** A box as whole texels (x, y, width, height), so that two regions that meet leave no seam and no overlap. */
function texelRect(box: Box, minX: number, minZ: number): Rect {
  const left = Math.floor((box.minX - minX) / TEXEL);
  const top = Math.floor((box.minZ - minZ) / TEXEL);
  return [left, top, Math.ceil((box.maxX - minX) / TEXEL) - left, Math.ceil((box.maxZ - minZ) / TEXEL) - top];
}

/** Clips a context to a region. */
function clipTo(ctx: CanvasRenderingContext2D, region: MaskRegion, minX: number, minZ: number): void {
  ctx.beginPath();
  ctx.rect(...texelRect(region.outer, minX, minZ));
  if (region.inner) ctx.rect(...texelRect(region.inner, minX, minZ));
  ctx.clip("evenodd");
}

/** The texels of a region as at most four rectangles: copying only these is much less than the whole canvas. */
function regionRects(region: MaskRegion, minX: number, minZ: number): Rect[] {
  const [x, y, w, h] = texelRect(region.outer, minX, minZ);
  if (!region.inner) return [[x, y, w, h]];
  const [ix, iy, iw, ih] = texelRect(region.inner, minX, minZ);
  const rects: Rect[] = [
    [x, y, w, iy - y], [x, iy + ih, w, y + h - (iy + ih)], [x, iy, ix - x, ih], [ix + iw, iy, x + w - (ix + iw), ih],
  ];
  return rects.filter(([, , width, height]) => width > 0 && height > 0);
}

/** True if something with this box and `reach` metres of paint round it can touch the region. */
const touches = (box: Box, region: MaskRegion | undefined, reach: number): boolean =>
  !region || (box.maxX + reach >= region.outer.minX && box.minX - reach <= region.outer.maxX &&
    box.maxZ + reach >= region.outer.minZ && box.minZ - reach <= region.outer.maxZ);

/** Blue alone marks paving that OSM does not map (see `pavingOf`), drawn on the verge before lawn areas. */
function* drawPaving(
  ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement, world: WorldData, footprints: readonly Float32Array[],
  edges: EdgeIndex, minX: number, minZ: number, region?: MaskRegion,
): Steps<void> {
  const pave = layer.getContext("2d", { willReadFrequently: true })!;
  const bounds: Rect = region ? texelRect(region.outer, minX, minZ) : [0, 0, layer.width, layer.height];
  pave.clearRect(...bounds);
  pave.save();
  if (region) clipTo(pave, region, minX, minZ);
  const forecourts = region
    ? landmarkPaved(world).filter((ring) => touches(boxOf([ring]), region, FORECOURT_MARGIN + 2))
    : landmarkPaved(world);
  const paving = pavingOf(world, footprints, forecourts, region?.outer, edges);
  const { lines, discs, polys } = paving;
  pave.fillStyle = "#00f";
  pave.strokeStyle = "#00f";
  pave.lineJoin = "round";
  pave.lineCap = "round";
  for (const line of lines) {
    pave.lineWidth = line.width / TEXEL;
    pave.beginPath();
    for (let i = 0; i < line.points.length; i += 2) {
      const x = (line.points[i]! - minX) / TEXEL, y = (line.points[i + 1]! - minZ) / TEXEL;
      if (i === 0) pave.moveTo(x, y);
      else pave.lineTo(x, y);
    }
    pave.stroke();
  }
  pave.beginPath();
  for (const disc of discs) {
    const x = (disc.x - minX) / TEXEL, y = (disc.z - minZ) / TEXEL;
    pave.moveTo(x + disc.radius / TEXEL, y);
    pave.arc(x, y, disc.radius / TEXEL, 0, Math.PI * 2);
  }
  pave.fill();
  pave.lineWidth = (FORECOURT_MARGIN * 2) / TEXEL;
  for (const ring of polys) {
    pave.beginPath();
    for (let i = 0; i < ring.length; i += 2) {
      const x = (ring[i]! - minX) / TEXEL, y = (ring[i + 1]! - minZ) / TEXEL;
      if (i === 0) pave.moveTo(x, y);
      else pave.lineTo(x, y);
    }
    pave.closePath();
    pave.fill();
    pave.stroke();
  }
  pave.restore();
  // Banks stay lawn: clear every painted pixel on ground steeper than a plaza. In bands of a few
  // dozen rows (PERF-505): one getImageData of the whole mask is 150 MB and a task of 300 ms or more.
  yield;
  const tiles = paintedTiles(paving, minX, minZ, TEXEL, layer.width, layer.height, BAND);
  for (let top = 0; top < layer.height; top += BAND) {
    const flags = tiles.get(top / BAND);
    if (!flags) continue;
    const rowsInBand = Math.min(BAND, layer.height - top);
    for (let t = 0; t < flags.length; t++) {
      if (!flags[t]) continue;
      const left = t * MASK_TILE;
      const across = Math.min(MASK_TILE, layer.width - left);
      const image = pave.getImageData(left, top, across, rowsInBand);
      let changed = false;
      for (let y = 0; y < rowsInBand; y++) {
        for (let x = 0; x < across; x++) {
          const at = (y * across + x) * 4 + 3;
          if (image.data[at] && slopeAt(world.terrain, minX + (left + x + 0.5) * TEXEL, minZ + (top + y + 0.5) * TEXEL) > MAX_SLOPE) {
            image.data[at] = 0;
            changed = true;
          }
        }
      }
      if (changed) pave.putImageData(image, left, top);
    }
    yield;
  }
  // Only the texels of the region are copied over: a ring's four strips, not the whole canvas, which was 100 ms for a far ring.
  for (const [x, y, w, h] of region ? regionRects(region, minX, minZ) : [[0, 0, layer.width, layer.height] as Rect]) {
    ctx.drawImage(layer, x, y, w, h, x, y, w, h);
    yield;
  }
}

/**
 * Red where OSM maps a lawn, park or garden; red and blue on pitches; blue alone on paving; black elsewhere. Green marks
 * snow that is heaped (about a third) or trodden flat (full): see `snowStrokes`.
 *
 * It is painted by region (PERF-506): a pass clips to its region and leaves out what cannot touch it, so
 * painting a ring takes time in proportion to the ring, and the passes together paint every texel exactly as
 * one pass over the whole would, in the same order.
 */
export interface LawnMask {
  texture: THREE.CanvasTexture;
  /** Paints a region, or all of the mask with none. Mark the texture for upload after each. */
  paint(region?: MaskRegion): Steps<void>;
}

export function createLawnMask(world: WorldData, minX: number, minZ: number, width: number, depth: number): LawnMask {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width / TEXEL);
  canvas.height = Math.ceil(depth / TEXEL);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  // Made on the first pass and kept for the others.
  let footprints: { rings: readonly Float32Array[]; box: Box }[] | null = null;
  let edges: EdgeIndex | null = null;
  let strokes: { piles: Stroke[]; trodden: Stroke[] } | null = null;
  const paveLayer = document.createElement("canvas");
  paveLayer.width = canvas.width;
  paveLayer.height = canvas.height;
  return {
    texture,
    *paint(region) {
      footprints ??= [...world.buildings, ...landmarkOutlines(world)].map((building) => ({ rings: building.rings, box: boxOf(building.rings) }));
      ctx.save();
      if (region) clipTo(ctx, region, minX, minZ);
      ctx.strokeStyle = "#f00";
      ctx.fillStyle = "#f00";
      ctx.lineWidth = (VERGE * 2) / TEXEL;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (const { rings, box } of footprints) {
        if (!touches(box, region, VERGE + 1)) continue;
        for (const ring of rings) {
          for (let i = 0; i < ring.length; i += 2) {
            const x = (ring[i]! - minX) / TEXEL, y = (ring[i + 1]! - minZ) / TEXEL;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
        }
      }
      ctx.stroke();
      yield;
      const all = footprints.flatMap(({ rings }) => rings);
      edges ??= new EdgeIndex(all);
      yield* drawPaving(ctx, paveLayer, world, all, edges, minX, minZ, region);
      yield;
      for (const patch of world.areas) {
        if (region && !touches(boxOf(patch.rings), region, 1)) continue;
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
      yield;
      strokes ??= snowStrokes(world);
      const near = (list: Stroke[]): Stroke[] =>
        region ? list.filter((stroke) => touches(boxOf([stroke.points]), region, stroke.width)) : list;
      drawStrokes(ctx, near(strokes.piles), 96, minX, minZ);
      drawStrokes(ctx, near(strokes.trodden), 255, minX, minZ);
      paintRink(ctx, minX, minZ, TEXEL);
      ctx.restore();
    },
  };
}

export interface TerrainTextures {
  snow: THREE.Texture;
  packed: THREE.Texture;
  /** The lawn without snow; swapped between seasons. */
  lawn: THREE.Texture;
  soil: THREE.Texture;
  /** Hard ground that OSM does not map, in summer. */
  paved: THREE.Texture;
}

export interface TerrainMaterial extends THREE.MeshLambertMaterial {
  /** `cover` is the share of snow on the ground, 0 to 1. */
  setSurface(cover: number, lawn: THREE.Texture): void;
}

/**
 * The terrain material in turns (the mask is the long part), for `sliced`. With `mask` the caller paints
 * the mask, region by region; without it the whole mask is painted here.
 */
export function* terrainMaterialSteps(
  world: WorldData, { snow, packed, lawn, soil, paved }: TerrainTextures, mask?: LawnMask,
): Steps<TerrainMaterial> {
  const { minX, minZ, cellSize, cols, rows } = world.terrain;
  const width = (cols - 1) * cellSize;
  const depth = (rows - 1) * cellSize;
  if (!mask) {
    mask = createLawnMask(world, minX, minZ, width, depth);
    yield* mask.paint();
  }
  const uniforms = {
    lawnMask: { value: mask.texture },
    snowMap: { value: snow },
    packedMap: { value: packed },
    driftMap: { value: driftTexture() },
    rippleMap: { value: rippleTexture() },
    grassMap: { value: lawn },
    soilMap: { value: soil },
    pavedMap: { value: paved },
    snowCover: { value: 1 },
    rink: { value: new THREE.Vector4(RINK.x, RINK.z, Math.cos(RINK.turn), Math.sin(RINK.turn)) },
    rinkHalf: { value: new THREE.Vector2(RINK.length / 2, RINK.width / 2) },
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
uniform sampler2D lawnMask, snowMap, packedMap, driftMap, rippleMap, grassMap, soilMap, pavedMap;
uniform float snowCover;
uniform vec4 rink;
uniform vec2 rinkHalf;
uniform vec2 maskOrigin, maskSize;
varying vec2 vGround;`)
      .replace("#include <map_fragment>", `
// 4 m per repeat is 16 texture pixels per metre.
vec3 fresh = texture2D(snowMap, vGround / 4.0).rgb;
vec3 trodden = texture2D(packedMap, vGround / 4.0).rgb;
vec4 maskAt = texture2D(lawnMask, (vGround - maskOrigin) / maskSize);
// The mask is a nearest-filtered half-metre grid, but its edges are antialiased, so the lawn and paving
// channels (red, blue) are interpolated between the four nearest texels before they are thresholded: the
// edge then follows the painted line to a fraction of a texel instead of climbing in half-metre steps.
// The green channel carries codes (rink, snow tracks) that must not be blended, so it stays as it was.
vec2 maskRes = maskSize / ${TEXEL.toFixed(2)};
vec2 maskP = (vGround - maskOrigin) / maskSize * maskRes - 0.5;
vec2 maskF = fract(maskP);
vec2 maskC = (floor(maskP) + 0.5) / maskRes;
vec2 maskStep = 1.0 / maskRes;
vec2 lawn = mix(
  mix(texture2D(lawnMask, maskC).rb, texture2D(lawnMask, maskC + vec2(maskStep.x, 0.0)).rb, maskF.x),
  mix(texture2D(lawnMask, maskC + vec2(0.0, maskStep.y)).rb, texture2D(lawnMask, maskC + maskStep).rb, maskF.x),
  maskF.y);
// Trodden snow (green = 1) is blended the same way, so a swept track follows its line in soft diagonals
// instead of showing the half-metre grid as hard dark stairs. Heaped snow (0.38) keeps its own code.
float treadSoft = mix(
  mix(texture2D(lawnMask, maskC).g, texture2D(lawnMask, maskC + vec2(maskStep.x, 0.0)).g, maskF.x),
  mix(texture2D(lawnMask, maskC + vec2(0.0, maskStep.y)).g, texture2D(lawnMask, maskC + maskStep).g, maskF.x),
  maskF.y);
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
float tread = smoothstep(0.55, 0.95, treadSoft);
float heaped = step(0.2, maskAt.g) * step(maskAt.g, 0.6);
surface = mix(surface, trodden * 1.06, tread * 0.62);
surface = surface * (1.0 + heaped * 0.05);
// Large-scale lawn tone (two or three greens by day, a faint warm and cool lean under snow): broad
// blotches of 50 to 90 m and a finer one of about 20 m, on lawn only, so a field is not one flat colour.
// The drift texture is low in contrast, so the blotches are stretched about their mean.
float toneA = clamp((texture2D(driftMap, vGround / 83.0 + 0.19).g - 0.5) * 2.4 + 0.5, 0.0, 1.0);
float toneB = clamp((texture2D(driftMap, vGround.yx / 52.0 + 0.53).g - 0.5) * 2.4 + 0.5, 0.0, 1.0);
float toneC = texture2D(driftMap, vGround / 21.0 + 0.81).g;
float onLawn = lawn.r * (1.0 - step(0.5, lawn.g));
surface *= mix(vec3(1.0), mix(vec3(0.975, 0.99, 1.02), vec3(1.015, 1.0, 0.975), smoothstep(0.38, 0.62, toneA)), onLawn * 0.9 * snowCover);
// The Lower Field rink (rink.ts), worked out from the position, not read from the mask: the mask is
// antialiased, and its edge values (the swept paths) used to land in the rink's codes and show as
// stray red dashes. Only under full snow cover. Ice, a white kickboard line, a pale grey rail on top.
vec2 rinkAt = vGround - rink.xy;
vec2 rinkLocal = vec2(rinkAt.x * rink.z + rinkAt.y * rink.w, -rinkAt.x * rink.w + rinkAt.y * rink.z);
vec2 rinkQ = abs(rinkLocal) - rinkHalf;
float rinkD = max(rinkQ.x, rinkQ.y);
float rinkOn = step(1.0, snowCover);
// Antialiased by the screen-space width of the distance, so the thin lines hold together at a low angle.
float rinkW = max(fwidth(rinkD), 0.02);
float ice = (1.0 - smoothstep(-0.55 - rinkW, -0.55 + rinkW, rinkD)) * rinkOn;
float kick = smoothstep(-0.55 - rinkW, -0.55 + rinkW, rinkD) * (1.0 - smoothstep(-0.15 - rinkW, -0.15 + rinkW, rinkD)) * rinkOn;
float rail = smoothstep(-0.15 - rinkW, -0.15 + rinkW, rinkD) * (1.0 - smoothstep(0.5 - rinkW, 0.5 + rinkW, rinkD)) * rinkOn;
surface = mix(surface, vec3(0.58, 0.76, 0.95) * (1.0 + ripple * 0.04) * (1.0 - 0.1 * smoothstep(-1.4, -0.55, rinkD)), ice * 0.94);
// A faint grey shadow line where the boards stand on the snow outside, so the white boards read against it.
float shade = smoothstep(0.5 - rinkW, 0.5 + rinkW, rinkD) * (1.0 - smoothstep(0.95 - rinkW, 0.95 + rinkW, rinkD)) * rinkOn;
surface = mix(surface, surface * vec3(0.8, 0.84, 0.92), shade * 0.7);
surface = mix(surface, vec3(0.97, 0.98, 1.0), kick);
surface = mix(surface, vec3(0.62, 0.67, 0.76), rail);
// The swept loop round the boards: a wide, darker packed ring with crisp edges.
float loopD = abs(rinkD - 4.4) - 2.0;
surface = mix(surface, trodden * 0.9, (1.0 - smoothstep(-rinkW, rinkW, loopD)) * rinkOn * 0.95);
if (snowCover < 1.0) {
  vec3 grass = texture2D(grassMap, vGround / 4.0).rgb;
  vec3 turf = grass * mix(vec3(1.0), vec3(0.88, 1.06, 0.9), step(0.5, lawn.g));
  vec3 hard = mix(texture2D(soilMap, vGround / 4.0).rgb, texture2D(pavedMap, vGround / 4.0).rgb, step(0.5, lawn.g));
  // Three greens: a dry yellow-green, the base, and a cool deep green, in broad blotches, plus a fine mottling.
  vec3 dry = vec3(1.22, 1.08, 0.72), deep = vec3(0.74, 0.93, 0.88);
  vec3 tone = mix(mix(vec3(1.0), dry, smoothstep(0.42, 0.62, toneA)), deep, smoothstep(0.45, 0.65, toneB) * 0.9);
  turf *= tone * (0.94 + 0.12 * toneC);
  // Worn ground: where the mask marks a trodden track (desire lines, trails by paths) the turf thins to soil.
  float wornN = 0.55 + 0.45 * texture2D(driftMap, vGround / 2.6).g;
  vec3 soilWorn = texture2D(soilMap, vGround / 4.0).rgb * 1.08;
  turf = mix(turf, soilWorn, tread * onLawn * 0.5 * wornN);
  vec3 bare = mix(hard, turf, step(0.5, lawn.r));
  // A dusting lies in patches a few metres across and thins on open ground.
  float patches = texture2D(driftMap, vGround / 11.0).g * 0.65 + texture2D(driftMap, vGround / 3.3).g * 0.35;
  float dusted = snowCover <= 0.0 ? 0.0 : smoothstep(-0.1, 0.1, snowCover - 0.2 - patches) * 0.88;
  surface = mix(bare, surface, dusted);
}
diffuseColor.rgb *= surface * (0.9 + 0.18 * drift);`);
  };
  return material;
}
