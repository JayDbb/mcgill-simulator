/**
 * One Lambert material for all buildings. It samples the pixel atlas by wall metres,
 * fits one opening to each bay and storey, and adds warm emissive light to the glass
 * of seeded windows. These are not real lights.
 */
import * as THREE from "three";
import { PALETTE } from "../tokens.ts";
import { LAYER_COUNT, openingLayer, paintAtlas, surfaceLayer, TILE_METRES, TILE_PIXELS } from "./atlas.ts";
import { KIND } from "./geometry.ts";
import { WINDOW_LIGHT } from "../windowLight.ts";
import { FOLIAGE_SEASON, LEAF_GLSL } from "./season.ts";

const BOUNCE = [0.24, 0.18, 0.14] as const;
/** Height of the rough base course above the ground, in metres. */
const PLINTH = 0.7;
/** Buildings with this many storeys or more are lit by floor and bay, not window by window. */
const TOWER_STOREYS = 8;

export function facadeAtlas(anisotropy: number): THREE.DataArrayTexture {
  const atlas = new THREE.DataArrayTexture(paintAtlas(), TILE_PIXELS, TILE_PIXELS, LAYER_COUNT);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.wrapS = THREE.RepeatWrapping;
  atlas.wrapT = THREE.RepeatWrapping;
  // Crisp pixels up close; mipmaps keep distant walls from shimmering.
  atlas.magFilter = THREE.NearestFilter;
  atlas.minFilter = THREE.NearestMipmapLinearFilter;
  atlas.generateMipmaps = true;
  // More costs far more on software renderers than it adds to a pixel look.
  atlas.anisotropy = Math.min(2, anisotropy);
  atlas.needsUpdate = true;
  return atlas;
}

const VERTEX_DECLARATIONS = /* glsl */ `
attribute vec2 aUv;
attribute vec4 aBay;
attribute vec4 aInfo;
attribute vec4 aExtra;
varying vec2 vWall;
varying float vGround;
flat varying vec4 vBay;
flat varying vec4 vInfo;
flat varying vec3 vExtra;
`;

const VERTEX_BODY = /* glsl */ `
vWall = aUv;
vGround = aExtra.x;
vBay = aBay;
vInfo = aInfo;
vExtra = aExtra.yzw;
`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
uniform highp sampler2DArray uAtlas;
uniform vec3 uWarm;
uniform float uWindowLight;
uniform vec3 uLeafSeason;
varying vec2 vWall;
varying float vGround;
flat varying vec4 vBay;
flat varying vec4 vInfo;
flat varying vec3 vExtra;

// Same arithmetic as mix32 and windowHash in hash.ts.
uint mix32(uint h) {
  h = (h ^ (h >> 16u)) * 0x7feb352du;
  h = (h ^ (h >> 15u)) * 0x846ca68bu;
  return h ^ (h >> 16u);
}
uint windowHash(uint seed, int bay, int storey) {
  return mix32(seed ^ (uint(bay + 1024) * 0x9e3779b1u) ^ (uint(storey + 1024) * 0x85ebca77u));
}
// Explicit gradients keep mip levels correct inside branches, so each fragment samples only what it shows.
vec4 tile(float layer, vec2 uv, vec2 dx, vec2 dy) {
  return textureGrad(uAtlas, vec3(uv, floor(layer + 0.5)), dx, dy);
}
${LEAF_GLSL}
`;

const FRAGMENT_BODY = /* glsl */ `
vec3 facadeGlow = vec3(0.0);
float facadeWash = 0.0;
{
  int kind = int(vInfo.z + 0.5);
  bool isWall = kind == ${KIND.wall} || kind == ${KIND.shopWall};

  // Position in bays and storeys.
  vec2 cell = vec2(vWall.x / vBay.y, vWall.y / vBay.z);
  vec2 index = floor(cell);
  vec2 metres = vWall / ${TILE_METRES.toFixed(1)};
  vec2 metresDx = dFdx(metres);
  vec2 metresDy = dFdy(metres);
  bool fills = kind == ${KIND.door} || kind == ${KIND.pane};
  vec2 openingUv = fills ? vWall : cell;
  vec2 openingDx = dFdx(openingUv);
  vec2 openingDy = dFdy(openingUv);
  float footprint = max(fwidth(cell.x), fwidth(cell.y));

  // One surface sample: choose the layer first.
  float base = float(isWall && vGround < ${PLINTH.toFixed(2)});
  float ledge = float(isWall && vGround >= ${PLINTH.toFixed(2)} && vGround < ${(PLINTH + 0.1).toFixed(2)});
  // A stone belt course above the first storey of masonry walls.
  float belt = float(isWall && vBay.w > 1.5 && vInfo.x < ${(surfaceLayer("concrete") - 0.5).toFixed(1)}
    && abs(vWall.y - vBay.z) < 0.11);
  float layer = vInfo.x;
  vec2 surfaceUv = metres;
  if (base > 0.5) {
    layer = ${surfaceLayer("plinth").toFixed(1)};
  } else if (ledge > 0.5 || belt > 0.5) {
    layer = ${surfaceLayer("trim").toFixed(1)};
    surfaceUv.y = 0.19;
  } else if (kind == ${KIND.cornice}) {
    surfaceUv.y = vWall.y;
  }
  vec3 colour = fills ? vec3(0.0) : tile(layer, surfaceUv, metresDx, metresDy).rgb;

  if (isWall) {
    // A window needs a whole storey whose sill clears the base course here.
    float groundLevel = vWall.y - vGround;
    bool shown = vBay.x > 0.5 && cell.x < vBay.x && index.y < vBay.w - 0.5 && base + ledge < 0.5
      && (index.y + 0.22) * vBay.z > groundLevel + 0.25
      // No window where a door cuts through this bay.
      && !(abs(index.x - vExtra.x) < 0.5 && index.y * vBay.z < vExtra.y);
    if (shown) {
      bool isShop = kind == ${KIND.shopWall} && index.y < 0.5;
      float opening = isShop ? ${openingLayer("shop").toFixed(1)} : vInfo.y;
      vec4 frame = tile(opening, cell, openingDx, openingDy);
      if (frame.a > 0.0) {
        colour = colour * (1.0 - frame.a) + frame.rgb;
        float glass = tile(opening + 1.0, cell, openingDx, openingDy).a;
        if (glass > 0.0) {
          uint hash = windowHash(uint(vInfo.w + 0.5), int(index.x), int(index.y));
          float share = isShop ? max(vExtra.z, 0.7) : vExtra.z;
          float on = float(float(hash & 0xffffu) < share * 65536.0);
          float level = share;
          if (vBay.w >= ${TOWER_STOREYS.toFixed(1)} && !isShop) {
            // Towers are lit by floor and bay: a floor still at work, one office (a run of bays),
            // or dark; plus a lift lobby column that stays lit. Not a per-window coin toss.
            uint seed = uint(vInfo.w + 0.5);
            uint floorHash = windowHash(seed, 4093, int(index.y));
            float roll = float(floorHash & 0xffffu) / 65536.0;
            float bays = max(vBay.x, 1.0);
            on = 0.0;
            level = 0.0;
            if (roll < share * 0.3) {
              on = float(float(hash & 0xffffu) < 0.92 * 65536.0);
              level = 0.92;
            } else if (roll < share * 1.2) {
              float run = min(2.0 + float((floorHash >> 16u) % 3u), bays);
              float first = floor(float((floorHash >> 20u) & 255u) / 256.0 * (bays - run + 1.0));
              on = float(index.x >= first && index.x < first + run);
              level = run / bays;
            }
            float lobby = floor(float(windowHash(seed, 4091, 0) & 0xffffu) / 65536.0 * bays);
            if (abs(index.x - lobby) < 0.5 && ((floorHash >> 8u) & 255u) < 140u) {
              on = 1.0;
              level = max(level, 1.0 / bays);
            }
          }
          float strength = 0.55 + 0.65 * float((hash >> 16u) & 255u) / 255.0;
          // Curtains and blinds: some rooms are paler, and the lower half is a little dimmer.
          vec3 hue = ((hash >> 24u) & 7u) == 0u ? vec3(0.95, 0.82, 0.66) : uWarm;
          float falloff = 0.78 + 0.22 * smoothstep(0.2, 0.7, fract(cell.y));
          // When a window is smaller than a pixel, show the average so nothing sparkles.
          float distant = smoothstep(0.35, 0.9, footprint);
          facadeGlow = mix(hue * on * strength * falloff, uWarm * level * 0.85, distant) * glass;
          colour *= 1.0 - 0.6 * min(1.0, dot(facadeGlow, vec3(0.5)));
        }
      }
    }
  } else if (kind == ${KIND.door}) {
    colour = tile(vInfo.y, vWall, openingDx, openingDy).rgb;
    float glass = tile(vInfo.y + 1.0, vWall, openingDx, openingDy).a;
    facadeGlow = uWarm * glass * 0.9;
    colour *= 1.0 - 0.6 * glass;
  } else if (kind == ${KIND.pane}) {
    colour = tile(vInfo.y, vWall, openingDx, openingDy).rgb;
    float glass = tile(vInfo.y + 1.0, vWall, openingDx, openingDy).a;
    facadeGlow = uWarm * glass * vExtra.z;
    colour *= 1.0 - 0.6 * min(1.0, vExtra.z) * glass;
  }
  diffuseColor.rgb *= colour;
  facadeWash = kind == ${KIND.lit} ? vExtra.z : 0.0;
}
`;

// After the vertex colour and the normal exist: ivy, flowers and hedges take the season's colour.
const LEAF_BODY = /* glsl */ `
if (int(vInfo.z + 0.5) == ${KIND.leaf}) {
  bool shed;
  float up = max(0.0, dot(normal, normalize(viewMatrix[1].xyz)));
  diffuseColor.rgb = leafColour(diffuseColor.rgb, vExtra.z, uLeafSeason, up, shed);
  if (shed) discard;
}
`;

export interface FacadeMaterial extends THREE.MeshLambertMaterial {
  /** 0 turns the windows off; a day preset can lower it. */
  windowLight: { value: number };
}

export function facadeMaterial(atlas: THREE.DataArrayTexture): FacadeMaterial {
  const windowLight = WINDOW_LIGHT;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true }) as FacadeMaterial;
  material.windowLight = windowLight;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uAtlas = { value: atlas };
    shader.uniforms.uWarm = { value: new THREE.Color(PALETTE.warmLight) };
    shader.uniforms.uWindowLight = windowLight;
    shader.uniforms.uLeafSeason = FOLIAGE_SEASON;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace("#include <map_fragment>", FRAGMENT_BODY)
      .replace("#include <emissivemap_fragment>",
        // After the vertex colour, so tinted surfaces bounce and wash in their own hue. The bounce is warm
        // light off the street, which keeps stone and brick from turning blue.
        `#include <emissivemap_fragment>\n${LEAF_BODY}\ntotalEmissiveRadiance += (facadeGlow + diffuseColor.rgb * uWarm * facadeWash) * uWindowLight
  + diffuseColor.rgb * vec3(${BOUNCE.map((v) => v.toFixed(3)).join(", ")});`);
  };
  material.customProgramCacheKey = () => "facade";
  return material;
}
