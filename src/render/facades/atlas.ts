/**
 * The original pixel atlas, painted by code: no photographs or third-party art.
 * It is a texture array, so each tile repeats and mipmaps without bleeding.
 *
 * Surface tiles cover TILE_METRES square. Opening tiles come in pairs and cover one
 * bay by one storey: a colour layer (alpha = coverage, black where uncovered) and a
 * mask layer whose alpha marks the glass.
 */
import { PALETTE } from "../tokens.ts";
import { mix32 } from "./hash.ts";

export const TILE_PIXELS = 64;
export const TILE_METRES = 2;

// "greystone", "rusticated", "smooth" and the "pane" and "portal" openings are for landmarks.
export const SURFACES = [
  "limestone", "brick", "concrete", "copper", "slate", "flat", "plinth", "trim", "greystone", "rusticated", "smooth",
] as const;
export const OPENINGS = ["sash", "arched", "ribbon", "grid", "curtain", "shop", "door", "pane", "portal"] as const;
export type Surface = (typeof SURFACES)[number];
export type Opening = (typeof OPENINGS)[number];

export const surfaceLayer = (name: Surface): number => SURFACES.indexOf(name);
/** The colour layer; the glass mask is the next one. */
export const openingLayer = (name: Opening): number => SURFACES.length + OPENINGS.indexOf(name) * 2;
export const LAYER_COUNT = SURFACES.length + OPENINGS.length * 2;

type Rgb = readonly [number, number, number];

function rgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

/** A stable value in [0, 1) for a cell of a pattern. */
const noise = (x: number, y: number, salt: number): number =>
  mix32(Math.imul(x + 1, 0x27d4eb2d) ^ Math.imul(y + 1, 0x165667b1) ^ salt) / 4294967296;

const shade = (colour: Rgb, factor: number): Rgb =>
  [colour[0] * factor, colour[1] * factor, colour[2] * factor];

/** y counts up from the bottom of the tile, like texture v. */
type Painter = (x: number, y: number) => Rgb;

interface Course {
  height: number;
  /** Stone or brick widths; they must divide the tile so that it repeats. */
  width: number;
}

/** Coursed masonry with a running offset. Returns the block id and whether this is mortar. */
function masonry(x: number, y: number, { height, width }: Course, salt: number): { id: number; mortar: boolean; edge: number } {
  const row = Math.floor(y / height);
  const offset = Math.floor(noise(row, 0, salt) * width);
  const shifted = (x + offset) % TILE_PIXELS;
  return {
    id: row * 97 + Math.floor(shifted / width),
    mortar: y % height === 0 || shifted % width === 0,
    edge: y % height,
  };
}

const SURFACE_PAINTERS: Record<Surface, Painter> = {
  // Montreal greystone: rock-faced ashlar, cool grey with a few warmer and darker blocks.
  limestone: (x, y) => {
    const block = masonry(x, y, { height: 8, width: 16 }, 11);
    if (block.mortar) return rgb("#b4b0a8");
    const tone = noise(block.id, 1, 12);
    const base = tone > 0.86 ? rgb("#9b948a") : tone < 0.18 ? rgb("#74747a") : rgb(PALETTE.limestone);
    const speckle = 0.9 + noise(x >> 1, y >> 1, 13) * 0.2;
    // A lit top edge and shadowed bottom edge make each block read as rock-faced.
    return shade(base, speckle * (block.edge === 7 ? 1.12 : block.edge === 1 ? 0.84 : 1));
  },
  // Old fired brick: dark, clinker-flecked and uneven, with sooted and bloomed courses and pale mortar.
  brick: (x, y) => {
    const block = masonry(x, y, { height: 4, width: 8 }, 21);
    // Mortar is a little paler and grittier than the brick, so the courses read at a distance.
    if (block.mortar) return shade(rgb("#9a8a80"), 0.9 + noise(x, y, 24) * 0.16);
    const tone = noise(block.id, 2, 22);
    const base = tone > 0.9 ? rgb("#8f5448") : tone > 0.78 ? rgb("#8a4f44") : tone < 0.12 ? rgb("#3e2528") : tone < 0.3 ? rgb("#54312f") : rgb(PALETTE.brick);
    // Whole courses weather alike: soot darkens some, salt blooms on others.
    const course = noise(Math.floor(y / 4), 5, 25);
    const soot = course < 0.2 ? 0.82 : course > 0.9 ? 1.1 : 1;
    const fleck = noise(x, y, 23) > 0.93 ? 0.7 : 0.92 + noise(x, y, 26) * 0.14;
    return shade(base, soot * fleck * (block.edge === 3 ? 1.06 : block.edge === 1 ? 0.9 : 1));
  },
  concrete: (x, y) => {
    const seam = y % 32 === 0 || x === 0;
    const base = rgb("#a3a29d");
    return shade(base, (seam ? 0.76 : 1) * (0.95 + noise(x >> 1, y >> 1, 31) * 0.09));
  },
  // Verdigris sheets with standing seams running up the slope.
  copper: (x, y) => {
    const seam = x % 16;
    const panel = noise(Math.floor(x / 16), Math.floor(y / 32), 41);
    const streak = 0.9 + noise(x >> 1, y >> 3, 42) * 0.2;
    const factor = seam === 0 ? 1.28 : seam === 1 ? 0.72 : y % 32 === 0 ? 0.85 : 0.92 + panel * 0.16;
    return shade(rgb(PALETTE.verdigris), factor * streak);
  },
  slate: (x, y) => {
    const block = masonry(x, y, { height: 6, width: 8 }, 51);
    const base = noise(block.id, 3, 52) > 0.8 ? rgb("#545a74") : rgb("#444b62");
    return shade(base, block.mortar ? 0.66 : block.edge === 1 ? 1.2 : 0.94 + noise(x, y, 53) * 0.12);
  },
  // Warm grey tar-and-gravel: pale ballast with darker patched strips and the odd stain. It is the
  // neutral that a flat roof's paint colour tints, so it must be light (a dark tile times a mid-grey
  // paint rendered every flat roof as a black void from above).
  flat: (x, y) => {
    const strip = noise(Math.floor(x / 24), Math.floor(y / 40), 62);
    const patch = strip < 0.18 ? 0.82 : strip > 0.88 ? 1.08 : 1;
    const stain = noise(x >> 3, y >> 3, 63) > 0.86 ? 0.88 : 1;
    return shade(rgb("#aaa69e"), patch * stain * (0.86 + noise(x >> 1, y >> 1, 61) * 0.28));
  },
  plinth: (x, y) => {
    const block = masonry(x, y, { height: 16, width: 32 }, 71);
    return shade(rgb("#67666a"), block.mortar ? 1.25 : 0.86 + noise(x >> 1, y >> 1, 72) * 0.28);
  },
  // Dressed stone for cornices: a lit crown, a shadow line and dentils. One tile is one cornice height.
  trim: (x, y) => {
    const stone = shade(rgb("#aaa59b"), 0.95 + noise(x >> 2, y >> 2, 81) * 0.1);
    if (y >= 50) return shade(stone, 1.14);
    if (y >= 42) return shade(stone, 0.7);
    if (y >= 20 && y < 34) return shade(stone, x % 8 < 4 ? 1.05 : 0.66);
    if (y < 6) return shade(stone, 0.78);
    return stone;
  },
  // Smooth-cut grey ashlar in large blocks, some paler and some darker.
  greystone: (x, y) => {
    const block = masonry(x, y, { height: 16, width: 32 }, 91);
    if (block.mortar) return rgb("#b6b5b2");
    const tone = noise(block.id, 4, 92);
    const base = tone > 0.8 ? rgb("#a9a8a6") : tone < 0.22 ? rgb("#808288") : rgb("#95969a");
    return shade(base, 0.93 + noise(x >> 1, y >> 1, 93) * 0.14);
  },
  // The same stone with deep horizontal joints.
  rusticated: (x, y) => {
    const course = y % 16;
    const base = shade(rgb("#909196"), 0.93 + noise(x >> 2, y >> 1, 94) * 0.13);
    return shade(base, course < 2 ? 0.58 : course === 2 ? 1.18 : (x + (y >> 4) * 13) % 32 === 0 ? 0.82 : 1);
  },
  // Nearly white, so that a vertex colour gives it any hue.
  smooth: (x, y) => shade(rgb("#f4f4f4"), 0.95 + noise(x >> 1, y >> 1, 95) * 0.05),
};

interface Texel {
  colour: Rgb;
  glass: boolean;
}

const solid = (colour: Rgb): Texel => ({ colour, glass: false });
const STONE_TRIM = rgb("#b9b3a7");
const SILL_SHADOW = rgb("#4a4a52");
const WOOD_FRAME = rgb("#d7d2c4");
const METAL = rgb("#3b414c");

/** Unlit glass reflects the sky: darker low down, bluer near the top. */
function glass(x: number, y: number): Texel {
  const sky = y / TILE_PIXELS;
  const base: Rgb = [24 + 30 * sky, 34 + 36 * sky, 58 + 50 * sky];
  const glint = (x + y) % 23 < 3 ? 1.18 : 1;
  return { colour: shade(base, glint), glass: true };
}

type OpeningPainter = (x: number, y: number) => Texel | null;

/** A framed window with a stone sill and lintel, optionally with a round head. */
function framed(left: number, right: number, bottom: number, spring: number, round: boolean): OpeningPainter {
  const centre = (left + right) / 2;
  const radius = (right - left) / 2;
  return (x, y) => {
    const px = x + 0.5;
    const py = y + 0.5;
    const within = (grow: number): boolean => {
      if (px < left - grow || px > right + grow || py < bottom) return false;
      if (py <= spring) return true;
      if (!round) return py <= spring + grow;
      return Math.hypot(px - centre, py - spring) <= radius + grow;
    };
    if (y >= bottom - 4 && y < bottom && x >= left - 5 && x < right + 5) {
      return solid(y >= bottom - 2 ? STONE_TRIM : SILL_SHADOW);
    }
    if (!round && y >= spring + 2 && y < spring + 8 && x >= left - 4 && x < right + 4) return solid(STONE_TRIM);
    if (!within(0)) return round && within(4) && py > bottom + 2 ? solid(STONE_TRIM) : within(2) ? solid(SILL_SHADOW) : null;
    const inner = px > left + 2 && px < right - 2 && py > bottom + 2 &&
      (py <= spring - 2 || (round && Math.hypot(px - centre, py - spring) <= radius - 2));
    const mullion = Math.abs(px - centre) < 1 || Math.abs(py - (bottom + spring) / 2) < 1.5 ||
      (round && Math.abs(py - spring) < 1);
    return inner && !mullion ? glass(x, y) : solid(WOOD_FRAME);
  };
}

const OPENING_PAINTERS: Record<Opening, OpeningPainter> = {
  sash: framed(20, 44, 15, 49, false),
  arched: framed(20, 44, 12, 40, true),
  // A continuous horizontal band.
  ribbon: (x, y) => {
    if (y >= 18 && y < 21) return solid(rgb("#a9a79f"));
    if (y < 21 || y >= 49) return null;
    return x % 16 < 2 || y >= 47 || y < 23 ? solid(METAL) : glass(x, y);
  },
  // Punched office windows.
  grid: (x, y) => {
    if (x < 11 || x >= 53 || y < 13 || y >= 53) return null;
    if (y < 16) return solid(rgb("#a9a79f"));
    return x < 13 || x >= 51 || y >= 51 || Math.abs(x - 31.5) < 1 ? solid(METAL) : glass(x, y);
  },
  curtain: (x, y) => (y < 7 ? solid(rgb("#4d5565")) : x < 2 || x % 21 === 0 || y < 9 || y === 44 ? solid(METAL) : glass(x, y)),
  // Ground-floor glazing under a plain band: no lettering, names or logos.
  shop: (x, y) => {
    if (x < 4 || x >= 60 || y < 8 || y >= 58) return null;
    if (y >= 48) return solid(y >= 56 || y < 50 ? STONE_TRIM : rgb("#2c3040"));
    return x < 6 || x >= 58 || y < 11 || y >= 45 || Math.abs(x - 31.5) < 1 ? solid(METAL) : glass(x, y);
  },
  // Fills its quad: stone surround, a warm transom and a pair of wooden doors.
  door: (x, y) => {
    if (x < 7 || x >= 57 || y >= 58) return solid(shade(STONE_TRIM, x % 57 < 2 || y >= 62 ? 1.1 : 0.94));
    if (x < 10 || x >= 54 || y >= 55) return solid(SILL_SHADOW);
    if (y >= 44) return y < 47 || Math.abs(x - 31.5) < 1.5 ? solid(rgb("#2b1d18")) : { colour: rgb("#6b5236"), glass: true };
    if (Math.abs(x - 31.5) < 1) return solid(rgb("#1d1412"));
    if (y >= 22 && y < 38 && ((x >= 17 && x < 26) || (x >= 38 && x < 47))) return { colour: rgb("#5a4630"), glass: true };
    const panel = x % 22 === 14 || y === 8 || y === 18;
    return solid(shade(rgb("#5b3528"), panel ? 0.72 : 1));
  },
  // Fills its quad: a many-paned sash window in a green painted frame.
  pane: (x, y) => {
    if (x < 4 || x >= 60 || y < 4 || y >= 60 || (y >= 30 && y < 34)) return solid(rgb("#4f6a60"));
    return Math.abs(x - 31.5) < 1.5 || x === 17 || x === 46 || y === 17 || y === 47
      ? solid(rgb("#8c9a8e")) : glass(x, y);
  },
  // Fills its quad: tall wooden double doors with small lit lights.
  portal: (x, y) => {
    if (x < 3 || x >= 61 || y >= 61 || Math.abs(x - 31.5) < 1) return solid(rgb("#33201a"));
    const lx = x % 32;
    if (y >= 34 && y < 52 && lx >= 9 && lx < 23) {
      return lx === 16 || y === 43 ? solid(rgb("#5b3528")) : { colour: rgb("#6b5236"), glass: true };
    }
    const panel = lx < 7 || lx >= 25 || (y > 6 && y < 28 && lx > 9 && lx < 23);
    return solid(shade(rgb("#7a4a2c"), panel ? 1 : 0.76));
  },
};

/** RGBA bytes for all layers, one after another. */
export function paintAtlas(): Uint8Array<ArrayBuffer> {
  const size = TILE_PIXELS * TILE_PIXELS * 4;
  const data = new Uint8Array(size * LAYER_COUNT);
  const put = (layer: number, x: number, y: number, colour: Rgb, alpha: number): void => {
    const at = layer * size + (y * TILE_PIXELS + x) * 4;
    data.set([colour[0], colour[1], colour[2]].map((c) => Math.max(0, Math.min(255, Math.round(c)))), at);
    data[at + 3] = alpha;
  };
  for (let y = 0; y < TILE_PIXELS; y++) {
    for (let x = 0; x < TILE_PIXELS; x++) {
      for (const name of SURFACES) put(surfaceLayer(name), x, y, SURFACE_PAINTERS[name](x, y), 255);
      for (const name of OPENINGS) {
        const texel = OPENING_PAINTERS[name](x, y);
        put(openingLayer(name), x, y, texel?.colour ?? [0, 0, 0], texel ? 255 : 0);
        put(openingLayer(name) + 1, x, y, [0, 0, 0], texel?.glass ? 255 : 0);
      }
    }
  }
  return data;
}
