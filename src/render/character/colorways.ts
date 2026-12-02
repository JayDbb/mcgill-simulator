/** ART-109.2: outfit colours. `?coat=<name>` picks one and it is remembered. The menu is FEAT-205. */
import { PALETTE } from "../tokens.ts";

export interface Outfit {
  coat: string;
  /** Quilting seams, hem and cuffs. */
  coatShade: string;
  toque: string;
  /** Toque brim, pompom and boot lining. */
  trim: string;
  scarf: string;
  stripe: string;
  pack: string;
  trousers: string;
  mitts: string;
}

export const OUTFITS = {
  red: {
    coat: PALETTE.accent, coatShade: "#861026", toque: "#23666a", trim: "#f1e3c2", scarf: "#f2b441", stripe: "#23666a",
    pack: "#333a52", trousers: "#2c3350", mitts: "#23666a",
  },
  mustard: {
    coat: "#d8921c", coatShade: "#94600f", toque: "#7b2d43", trim: "#f1e3c2", scarf: "#b23a48", stripe: "#f1e3c2",
    pack: "#2f4a46", trousers: "#272c44", mitts: "#7b2d43",
  },
  teal: {
    coat: "#168c82", coatShade: "#0d5a58", toque: "#e0653f", trim: "#f1e3c2", scarf: "#f2b441", stripe: "#7b2d43",
    pack: "#4a3550", trousers: "#2a2d44", mitts: "#e0653f",
  },
  violet: {
    coat: "#7650ab", coatShade: "#4c3175", toque: "#f2b441", trim: "#f1e3c2", scarf: "#e0653f", stripe: "#f1e3c2",
    pack: "#254b58", trousers: "#262a40", mitts: "#f2b441",
  },
  slate: {
    coat: "#3f6196", coatShade: "#27406a", toque: "#f2b441", trim: "#f1e3c2", scarf: PALETTE.accent, stripe: "#f1e3c2",
    pack: "#3a3f4d", trousers: "#2a2d44", mitts: "#f2b441",
  },
  forest: {
    coat: "#2f6b4a", coatShade: "#1d4630", toque: "#e0653f", trim: "#f1e3c2", scarf: "#f1e3c2", stripe: "#d8921c",
    pack: "#4a3550", trousers: "#2a2d44", mitts: "#e0653f",
  },
} as const satisfies Record<string, Outfit>;

export type OutfitName = keyof typeof OUTFITS;
export const DEFAULT_OUTFIT: OutfitName = "red";
export const OUTFIT_KEY = "mcgill.outfit.v1";

function isOutfit(name: unknown): name is OutfitName {
  return typeof name === "string" && Object.hasOwn(OUTFITS, name);
}

/** A valid query choice wins and is saved; otherwise the saved choice, otherwise the default. */
export function loadOutfit(requested: string | null): OutfitName {
  if (isOutfit(requested)) {
    try {
      localStorage.setItem(OUTFIT_KEY, requested);
    } catch {
      // The choice still applies to this visit.
    }
    return requested;
  }
  try {
    const saved = localStorage.getItem(OUTFIT_KEY);
    return isOutfit(saved) ? saved : DEFAULT_OUTFIT;
  } catch {
    return DEFAULT_OUTFIT;
  }
}
