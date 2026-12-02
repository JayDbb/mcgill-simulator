/**
 * FEAT-224: five named looks and a seeded randomiser. Pure data and arithmetic, no Three.js.
 * Every preset, and every random result, passes the same contrast rules, so no combination
 * hides the face against the hair or merges the coat into the trousers.
 */
import { OUTFITS, type OutfitName } from "./colorways.ts";
import { DEFAULT_LOOK, HAIR_COLOR_HEX, LOOK_CHOICES, LOOK_KEYS, PANTS_HEX, SKIN_HEX, type LookOptions } from "./look.ts";

export interface CharacterChoice {
  outfit: OutfitName;
  look: LookOptions;
}

export interface Preset extends CharacterChoice {
  id: "student" | "skier" | "cyclist" | "nightOwl" | "plain";
}

export const PRESETS: readonly Preset[] = [
  { id: "student", outfit: "red", look: { ...DEFAULT_LOOK } },
  {
    id: "skier", outfit: "teal",
    look: { body: "slim", top: "jacket", hair: "ponytail", hairColor: "auburn", pants: "charcoal", hat: "toque", skin: "fair" },
  },
  {
    id: "cyclist", outfit: "mustard",
    look: { body: "slim", top: "jacket", hair: "cropped", hairColor: "black", pants: "charcoal", hat: "bare", skin: "tan" },
  },
  {
    id: "nightOwl", outfit: "violet",
    look: { body: "regular", top: "parka", hair: "long", hairColor: "grey", pants: "charcoal", hat: "bare", skin: "deep" },
  },
  {
    id: "plain", outfit: "slate",
    look: { body: "regular", top: "vest", hair: "curly", hairColor: "brown", pants: "charcoal", hat: "bare", skin: "light" },
  },
];

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a `#rrggbb` colour. */
export function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio, 1 (identical) to 21. */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The four colours the rules compare. The vest's sleeves are the cream trim, so they count as the top too. */
export function lookColors(outfit: OutfitName, look: LookOptions): { tops: string[]; trousers: string; hair: string; skin: string } {
  const o = OUTFITS[outfit];
  return {
    tops: look.top === "vest" ? [o.coat, o.trim] : [o.coat],
    trousers: look.pants === DEFAULT_LOOK.pants ? o.trousers : PANTS_HEX[look.pants],
    hair: HAIR_COLOR_HEX[look.hairColor],
    skin: SKIN_HEX[look.skin],
  };
}

/** Smallest acceptable contrast ratios. */
export const MIN_CONTRAST = { topTrousers: 1.6, skinHair: 1.5, skinTop: 1.25, hairTop: 1.25 } as const;

export interface ContrastReport {
  topTrousers: number;
  skinHair: number;
  skinTop: number;
  hairTop: number;
}

export function contrastReport(outfit: OutfitName, look: LookOptions): ContrastReport {
  const c = lookColors(outfit, look);
  const worst = (other: string): number => Math.min(...c.tops.map((top) => contrast(top, other)));
  return { topTrousers: worst(c.trousers), skinHair: contrast(c.skin, c.hair), skinTop: worst(c.skin), hairTop: worst(c.hair) };
}

export function isGoodContrast(outfit: OutfitName, look: LookOptions): boolean {
  const r = contrastReport(outfit, look);
  return (Object.keys(MIN_CONTRAST) as (keyof ContrastReport)[]).every((key) => r[key] >= MIN_CONTRAST[key]);
}

/** A small, fast, seedable generator (mulberry32). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random look that passes the contrast rules; the same seed always gives the same one. */
export function randomLook(seed: number): CharacterChoice {
  const next = seededRandom(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!;
  const outfits = Object.keys(OUTFITS) as OutfitName[];
  for (let attempt = 0; attempt < 60; attempt++) {
    const look = { ...DEFAULT_LOOK };
    for (const key of LOOK_KEYS) (look as Record<string, unknown>)[key] = pick(LOOK_CHOICES[key] as readonly unknown[]);
    const outfit = pick(outfits);
    if (isGoodContrast(outfit, look)) return { outfit, look };
  }
  const fallback = PRESETS[Math.floor(next() * PRESETS.length)]!;
  return { outfit: fallback.outfit, look: { ...fallback.look } };
}

/** The preset whose coat and look equal these, if any. */
export function matchingPreset(outfit: OutfitName, look: LookOptions): Preset | null {
  return PRESETS.find((p) => p.outfit === outfit && LOOK_KEYS.every((key) => p.look[key] === look[key])) ?? null;
}
