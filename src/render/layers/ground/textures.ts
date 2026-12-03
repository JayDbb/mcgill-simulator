/** Small original pixel textures, generated from seeded noise. Every one tiles. */
import * as THREE from "three";
import { PALETTE } from "../../tokens.ts";

export const TEXTURE_SIZE = 64;

type Rgb = [number, number, number];
const hex = (value: string): Rgb =>
  [1, 3, 5].map((i) => Number.parseInt(value.slice(i, i + 2), 16)) as Rgb;

/** Repeatable noise in [0, 1) for integer texel coordinates. */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise that repeats every TEXTURE_SIZE texels. `cell` must divide it. */
export function noise(x: number, y: number, cell: number, seed: number): number {
  const period = TEXTURE_SIZE / cell;
  const gx = x / cell, gy = y / cell;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const fx = ease(gx - x0), fy = ease(gy - y0);
  const corner = (dx: number, dy: number): number => hash((x0 + dx) % period, (y0 + dy) % period, seed);
  const top = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * fx;
  const bottom = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * fx;
  return top + (bottom - top) * fy;
}

function paint(pixel: (x: number, y: number, grain: number) => string): THREE.DataTexture {
  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  for (let y = 0; y < TEXTURE_SIZE; y++) {
    for (let x = 0; x < TEXTURE_SIZE; x++) data.set([...hex(pixel(x, y, hash(x, y, 7))), 255], (y * TEXTURE_SIZE + x) * 4);
  }
  return tiled(data);
}

function tiled(data: Uint8Array<ArrayBuffer>): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, TEXTURE_SIZE, TEXTURE_SIZE);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  // Hard pixels up close; mipmaps keep the distance from shimmering.
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Flat colour bands from two scales of noise, as pixel art would shade them. */
const band = (x: number, y: number, seed: number): number => noise(x, y, 16, seed) * 0.65 + noise(x, y, 4, seed + 1) * 0.35;

/** Smooth grey noise, sampled far larger than a tile to break up the repeat. */
export function driftTexture(): THREE.DataTexture {
  const texture = paint((x, y) => {
    const level = Math.round(255 * (noise(x, y, 16, 101) * 0.7 + noise(x, y, 8, 102) * 0.3));
    return `#${level.toString(16).padStart(2, "0").repeat(3)}`;
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** Long thin streaks along x: smooth along the row, independent between pairs of rows. Tiles. */
function streak(x: number, y: number, seed: number): number {
  const gx = x / 32, x0 = Math.floor(gx);
  const t = gx - x0, ease = t * t * (3 - 2 * t);
  const row = y >> 1;
  const a = hash(x0 % 2, row, seed), b = hash((x0 + 1) % 2, row, seed);
  return a + (b - a) * ease;
}

/** Wind ripples (sastrugi) in four hard-edged grey levels: stripes along x, bent by noise. Tiles. */
export function rippleTexture(): THREE.DataTexture {
  const texture = paint((x, y) => {
    const bend = noise(x, y, 16, 141) * 0.9 + noise(x, y, 8, 142) * 0.3;
    const wave = Math.sin(((y / TEXTURE_SIZE) * 4 + bend) * Math.PI * 2);
    const v = Math.round(((wave + 1) / 2) * 3) * 85;
    return `#${v.toString(16).padStart(2, "0").repeat(3)}`;
  });
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

export const TEXTURES = {
  /** Untouched snow on lawns: soft drifts and rare sparkles. */
  snow: () => paint((x, y, grain) => {
    if (grain > 0.996) return "#ffffff";
    const v = band(x, y, 11) + (grain - 0.5) * 0.12;
    return v < 0.36 ? "#cdd8ed" : v < 0.5 ? "#d6e0f1" : v < 0.7 ? "#dfe6f4" : "#e8eefa";
  }),
  /** Trodden, greyer snow on ground that OSM does not map as green. */
  packed: () => paint((x, y, grain) => {
    if (grain > 0.985) return "#767c90";
    const v = band(x, y, 41) + (grain - 0.5) * 0.3;
    return v < 0.38 ? "#8c97b1" : v < 0.52 ? "#9ba6c0" : v < 0.68 ? "#a9b4cd" : "#b8c2d9";
  }),
  /** Cleared walkway: warm grey concrete with salt and a dusting of snow. */
  concrete: () => paint((x, y, grain) => {
    if (grain > 0.975) return "#d5dcea";
    if (grain < 0.05) return "#756b69";
    const v = band(x, y, 61) + (grain - 0.5) * 0.25;
    return v < 0.42 ? "#91857f" : v < 0.62 ? "#9c908a" : v < 0.74 ? "#a69a93" : "#b4b5c2";
  }),
  /**
   * Unit pavers in a running bond: 16 x 8 texel bricks. Light grey granite with scattered dark
   * accent pavers and a dark band every fourth course, after the Rue McTavish promenade paving
   * (owner photo "view of rue mctavish from the brofnman building", private, not in repo).
   */
  pavers: () => paint((x, y, grain) => {
    const row = Math.floor(y / 8);
    const shifted = (x + (row % 2) * 8) % TEXTURE_SIZE;
    if (y % 8 === 0 || shifted % 16 === 0) return grain > 0.8 ? "#b4bbcd" : "#757a8e";
    if (grain > 0.985) return "#e8edf8";
    const tone = hash(Math.floor(shifted / 16), row, 3);
    if (hash(Math.floor(shifted / 16), row, 9) > 0.9) return grain < 0.1 ? "#555a6c" : "#646a7c";
    const base = tone < 0.33 ? "#c3c9da" : tone < 0.66 ? "#cdd3e2" : "#d6dbe8";
    return grain < 0.08 ? "#b0b6c9" : base;
  }),
  /** Ploughed asphalt: dark, wet, with thin slush. */
  asphalt: () => paint((x, y, grain) => {
    const lane = y % 32;
    const track = lane >= 6 && lane < 17;
    const middle = lane >= 20 && lane < 30;
    const tone = band(x, y, 81);
    if (track && (lane === 9 || lane === 10) && streak(x, y, 84) > 0.55) return "#41465a";
    if (streak(x, y, 85) > 0.8 && (middle || tone > 0.5)) return "#4d5164";
    if (middle) return tone < 0.4 ? "#484c5f" : tone < 0.6 ? "#4d5164" : "#545a6d";
    if (track) return tone < 0.5 ? "#32353f" : "#363944";
    if (grain > 0.992) return "#6c7186";
    return tone < 0.4 ? "#363944" : tone < 0.6 ? "#3b3e4a" : "#424554";
  }),
  /** Boards 16 texels wide. */
  wood: () => paint((x, y, grain) => {
    if (x % 16 === 0) return "#3d2e2a";
    if (grain > 0.97) return "#d5dcea";
    return noise(x, y, 16, 70 + Math.floor(x / 16)) > 0.5 ? "#7a5a49" : "#6c4f41";
  }),
  /** Greystone blocks in courses, with snow caught in some joints. */
  stone: () => paint((x, y, grain) => {
    const row = Math.floor(y / 16);
    const shifted = (x + row * 11) % TEXTURE_SIZE;
    if (y % 16 === 0 || shifted % 32 === 0) return "#4d4b52";
    if (y % 16 === 15 && noise(x, y, 8, 91) > 0.55) return PALETTE.snowLight;
    const tone = hash(Math.floor(shifted / 32), row, 9);
    const base = tone < 0.33 ? PALETTE.limestone : tone < 0.66 ? "#807d7d" : "#97928c";
    return grain < 0.12 ? "#6f6c6d" : base;
  }),
  /** Mown summer lawn: muted, so that paths stay the lighter thing. */
  lawn: () => paint((x, y, grain) => {
    if (grain > 0.99) return "#8d9a58";
    const v = band(x, y, 111) + (grain - 0.5) * 0.35;
    return v < 0.38 ? "#3c5634" : v < 0.52 ? "#456138" : v < 0.68 ? "#4e6c3e" : "#587544";
  }),
  /** Autumn lawn: tired grass under scattered maple and elm leaves. */
  leaves: () => paint((x, y, grain) => {
    // Leaves two texels wide, thicker in some drifts than others.
    const leaf = hash(x >> 1, y >> 1, 131);
    if (leaf > 0.985 - noise(x, y, 16, 132) * 0.2) {
      const tone = hash(x >> 1, y >> 1, 133);
      return tone < 0.35 ? "#a0482c" : tone < 0.65 ? "#b96b2b" : tone < 0.85 ? "#bd9238" : "#73402a";
    }
    const v = band(x, y, 121) + (grain - 0.5) * 0.35;
    return v < 0.38 ? "#4c502f" : v < 0.52 ? "#585a33" : v < 0.68 ? "#646337" : "#716b3b";
  }),
  /** Ground OSM does not map as green, once the snow is gone: dull gravel and city grit. */
  soil: () => paint((x, y, grain) => {
    if (grain > 0.982) return "#8c877e";
    const v = band(x, y, 141) + (grain - 0.5) * 0.3;
    return v < 0.38 ? "#4f4c4a" : v < 0.52 ? "#575450" : v < 0.68 ? "#5f5b56" : "#67625c";
  }),
} as const;

/** The snow caught in each walking surface's texture, and what lies there without it. */
export const SNOW_SPECKS: Record<string, string> = {
  "#d5dcea": "#aba29a", "#b4b5c2": "#a69a93", "#c3ccdf": "#8a7d77", [PALETTE.snowLight]: "#97928c",
  "#8b93a8": "#55575f", "#5d6376": "#3a3c47", "#6c7186": "#4a4c55", "#4d5164": "#3c3e49", "#41465a": "#2f323d",
};

/** A copy of a texture with every snow speck painted out. */
export function withoutSnow(texture: THREE.DataTexture): THREE.DataTexture {
  const data = Uint8Array.from(texture.image.data as Uint8Array);
  const swaps = new Map(Object.entries(SNOW_SPECKS).map(([from, to]) => [Number.parseInt(from.slice(1), 16), hex(to)]));
  for (let i = 0; i < data.length; i += 4) {
    const swap = swaps.get((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    if (swap) data.set(swap, i);
  }
  const copy = tiled(data);
  copy.anisotropy = texture.anisotropy;
  return copy;
}
