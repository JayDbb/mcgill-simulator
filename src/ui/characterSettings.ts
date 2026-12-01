/** FEAT-205: local character name, coat clothing, and compact look code. */
import { DEFAULT_OUTFIT, OUTFITS, type OutfitName } from "../render/character/colorways.ts";

const STORAGE_KEY = "mcgill.character.v1";
const NAME_MAX = 24;

export interface CharacterSettings {
  name: string;
  outfit: OutfitName;
}

export const DEFAULT_CHARACTER: CharacterSettings = {
  name: "",
  outfit: DEFAULT_OUTFIT,
};

function isOutfit(value: unknown): value is OutfitName {
  return typeof value === "string" && Object.hasOwn(OUTFITS, value);
}

export function clampName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

/** Compact look code: outfit + name (body/top/hair await Brik mesh variants). */
export function encodeLookCode(settings: CharacterSettings): string {
  const name = clampName(settings.name);
  const outfit = isOutfit(settings.outfit) ? settings.outfit : DEFAULT_OUTFIT;
  return `c.${outfit}.${encodeURIComponent(name)}`;
}

export function decodeLookCode(code: string): CharacterSettings | null {
  const match = /^c\.([a-z]+)\.(.*)$/i.exec(code.trim());
  if (!match) return null;
  const outfit = match[1]!;
  if (!isOutfit(outfit)) return null;
  try {
    return { name: clampName(decodeURIComponent(match[2] ?? "")), outfit };
  } catch {
    return null;
  }
}

export function loadCharacterSettings(requestedOutfit: string | null = null): CharacterSettings {
  let outfit = DEFAULT_OUTFIT;
  let name = "";
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CharacterSettings>;
      if (isOutfit(parsed.outfit)) outfit = parsed.outfit;
      if (typeof parsed.name === "string") name = clampName(parsed.name);
    } else {
      // ART-109.2: fall back to the older coat-only key when character.v1 is absent.
      const legacy = localStorage.getItem("mcgill.outfit.v1");
      if (isOutfit(legacy)) outfit = legacy;
    }
  } catch {
    // Defaults apply.
  }
  // A valid ?coat= wins and is remembered (same contract as loadOutfit).
  if (isOutfit(requestedOutfit)) {
    outfit = requestedOutfit;
    try {
      localStorage.setItem("mcgill.outfit.v1", outfit);
    } catch {
      // Choice still applies this visit.
    }
  }
  return { name, outfit };
}

export function saveCharacterSettings(settings: CharacterSettings): CharacterSettings {
  const next: CharacterSettings = {
    name: clampName(settings.name),
    outfit: isOutfit(settings.outfit) ? settings.outfit : DEFAULT_OUTFIT,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    localStorage.setItem("mcgill.outfit.v1", next.outfit);
  } catch {
    // Session still uses in-memory settings.
  }
  return next;
}

export function resetCharacterSettings(): CharacterSettings {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return saveCharacterSettings({ ...DEFAULT_CHARACTER });
}

export { NAME_MAX, OUTFITS };
