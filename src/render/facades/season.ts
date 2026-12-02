/**
 * Seasonal foliage for hand-built landmarks: ivy, flowers, hedges and shrubs are baked into the one
 * merged buildings mesh in their summer colours and painted `KIND.leaf`. The facade shader then moves
 * their colour with the season, from one shared uniform (like `WINDOW_LIGHT`), so it costs no draw
 * call and no triangle. `seasonalLeaf` below is the TypeScript twin of `LEAF_GLSL`; tests compare them.
 *
 * Summer: as built. Autumn: each leaf turns crimson, orange or yellow by its own hue (ivy mostly
 * crimson). Winter: deciduous growth is bare brown and thinned out (some leaves and flowers are
 * dropped); evergreens only darken. Where snow lies, upward faces take a light dusting.
 *
 * `Face.lit` carries the plant character for `KIND.leaf` (it does nothing else for that kind).
 */
import * as THREE from "three";
import type { Season } from "../../ui/hud.ts";
import { KIND } from "./geometry.ts";

/** What a leaf surface is, written in `Paint.lit`. */
export const LEAF_KIND = { plant: 0, ivy: 1, evergreen: 2, groundCover: 3 } as const;

export type Rgb = readonly [number, number, number];

/** Uniform value: x autumn (0 to 1), y winter (0 to 1), z snow lying on the ground (0 to 1). */
export const FOLIAGE_SEASON = { value: [0, 0, 0] as [number, number, number] };

export function foliageSeasonFor(season: Season, snowCover: number): [number, number, number] {
  return [season === "autumn" ? 1 : 0, season === "winter" ? 1 : 0, snowCover];
}

/** Linear RGB. */
const AUTUMN: readonly Rgb[] = [[0.3, 0.025, 0.03], [0.55, 0.14, 0.025], [0.62, 0.38, 0.05]];
const BARE: Rgb = [0.1, 0.066, 0.042];
const SNOW: Rgb = [0.74, 0.8, 0.9];
/** The share of deciduous leaves and flowers a winter drops (per leaf, from its colour hue). */
export const WINTER_DROP = 0.55;
const SNOW_MIX = 0.9;

const luma = (c: Rgb): number => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const fract = (x: number): number => x - Math.floor(x);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** A steady 0 to 1 roll from a colour, so neighbouring leaves differ and the same leaf never flickers. */
export const leafRoll = (c: Rgb): number => fract(Math.sin(c[0] * 12.9898 + c[1] * 78.233 + c[2] * 37.719) * 43758.5453);

/**
 * The colour of one leaf surface. `c` is its summer colour (vertex colour times tile), `character` a
 * `LEAF_KIND`, `up` how far its normal points up (0 to 1). Returns `drop` when winter sheds it entirely.
 */
export function seasonalLeaf(c: Rgb, character: number, autumn: number, winter: number, snow: number, up: number):
  { color: Rgb; drop: boolean } {
  const roll = leafRoll(c);
  const evergreen = character > 1.5 && character < 2.5;
  const ground = character > 2.5;
  const ivy = character > 0.5 && character < 1.5;
  const bright = clamp(0.6 + luma(c) * 2.2, 0.6, 1.25);
  let out: [number, number, number] = [c[0], c[1], c[2]];
  if (autumn > 0 && !evergreen) {
    // Ivy runs crimson to orange; other growth spreads over the whole range.
    const t = ivy ? roll * 0.22 : roll;
    const warm = t < 0.5
      ? AUTUMN[0]!.map((v, i) => mix(v, AUTUMN[1]![i]!, smoothstep(0, 0.5, t))) as unknown as Rgb
      : AUTUMN[1]!.map((v, i) => mix(v, AUTUMN[2]![i]!, smoothstep(0.5, 1, t))) as unknown as Rgb;
    out = out.map((v, i) => mix(v, warm[i]! * bright, autumn)) as [number, number, number];
  }
  if (winter > 0) {
    const wood = (0.7 + roll * 0.6) * (ground ? 1.3 : 1);
    const target: Rgb = evergreen ? [c[0] * 0.7, c[1] * 0.78, c[2] * 0.74] : [BARE[0] * wood, BARE[1] * wood, BARE[2] * wood];
    out = out.map((v, i) => mix(v, target[i]!, winter)) as [number, number, number];
  }
  const cover = snow * smoothstep(0.55, 0.9, up) * SNOW_MIX * (winter > 0 ? 1 : 0.6);
  if (cover > 0) out = out.map((v, i) => mix(v, SNOW[i]!, cover)) as [number, number, number];
  const drop = winter > 0.5 && !evergreen && !ground && roll < WINTER_DROP;
  return { color: out, drop };
}

/** Fragment code, run after the vertex colour is applied; mirrors `seasonalLeaf`. */
export const LEAF_GLSL = /* glsl */ `
vec3 leafColour(vec3 c, float character, vec3 season, float up, out bool drop) {
  float roll = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  bool evergreen = character > 1.5 && character < 2.5;
  bool ground = character > 2.5;
  bool ivy = character > 0.5 && character < 1.5;
  float bright = clamp(0.6 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * 2.2, 0.6, 1.25);
  vec3 outc = c;
  if (season.x > 0.0 && !evergreen) {
    float t = ivy ? roll * 0.22 : roll;
    vec3 warm = t < 0.5
      ? mix(vec3(${AUTUMN[0]!.join(", ")}), vec3(${AUTUMN[1]!.join(", ")}), smoothstep(0.0, 0.5, t))
      : mix(vec3(${AUTUMN[1]!.join(", ")}), vec3(${AUTUMN[2]!.join(", ")}), smoothstep(0.5, 1.0, t));
    outc = mix(outc, warm * bright, season.x);
  }
  if (season.y > 0.0) {
    float wood = (0.7 + roll * 0.6) * (ground ? 1.3 : 1.0);
    vec3 target = evergreen ? c * vec3(0.7, 0.78, 0.74) : vec3(${BARE.join(", ")}) * wood;
    outc = mix(outc, target, season.y);
  }
  float cover = season.z * smoothstep(0.55, 0.9, up) * ${SNOW_MIX.toFixed(2)} * (season.y > 0.0 ? 1.0 : 0.6);
  outc = mix(outc, vec3(${SNOW.join(", ")}), cover);
  drop = season.y > 0.5 && !evergreen && !ground && roll < ${WINTER_DROP.toFixed(2)};
  return outc;
}
`;

/**
 * A foliage paint for the landmark kit. `roll` (0 to 1) nudges each channel by a few per cent, which the
 * summer eye cannot see but which gives every leaf its own autumn hue and its own winter fate.
 */
export function leafPaint(color: string, character: number, roll = 0.5): { surface: "smooth"; color: string; kind: number; lit: number } {
  const c = new THREE.Color(color);
  const nudge = (k: number): number => 1 + (fract(roll * k + 0.37) - 0.5) * 0.1;
  c.setRGB(c.r * nudge(1), c.g * nudge(7.3), c.b * nudge(13.1));
  return { surface: "smooth", color: `#${c.getHexString()}`, kind: KIND.leaf, lit: character };
}
