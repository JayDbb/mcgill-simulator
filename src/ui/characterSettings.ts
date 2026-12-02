/** FEAT-205: local character name, clothing, body, hair, and the compact look code. */
import { DEFAULT_OUTFIT, OUTFITS, type OutfitName } from "../render/character/colorways.ts";
import {
  DEFAULT_LOOK,
  CODE_KEYS,
  isDefaultLook,
  isLookChoice,
  LOOK_KEYS,
  readLook,
  type LookOptions,
} from "../render/character/look.ts";

const STORAGE_KEY = "mcgill.character.v1";
const NAME_MAX = 24;

export interface CharacterSettings extends LookOptions {
  name: string;
  outfit: OutfitName;
}

export const DEFAULT_CHARACTER: CharacterSettings = {
  name: "",
  outfit: DEFAULT_OUTFIT,
  ...DEFAULT_LOOK,
};

function isOutfit(value: unknown): value is OutfitName {
  return typeof value === "string" && Object.hasOwn(OUTFITS, value);
}

export function clampName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

/** The look fields of settings, in the order the code lists them. */
export function lookOf(settings: CharacterSettings): LookOptions {
  return readLook(settings);
}

/**
 * Compact look code. With every option at its default it is the original `c.<coat>.<name>`, which
 * older clients read; otherwise `c2.<coat>.<body>.<top>.<hair>.<hair colour>.<trousers>.<hat>.<name>`.
 * FEAT-224: a skin tone other than the default adds one field and the form `c3`, so every code made
 * without it stays byte for byte what it was and still reads.
 */
export function encodeLookCode(settings: CharacterSettings): string {
  const name = encodeURIComponent(clampName(settings.name));
  const outfit = isOutfit(settings.outfit) ? settings.outfit : DEFAULT_OUTFIT;
  const look = readLook(settings);
  if (isDefaultLook(look)) return `c.${outfit}.${name}`;
  const keys = look.skin === DEFAULT_LOOK.skin ? CODE_KEYS : LOOK_KEYS;
  return `${keys === CODE_KEYS ? "c2" : "c3"}.${outfit}.${keys.map((key) => look[key]).join(".")}.${name}`;
}

export function decodeLookCode(code: string): CharacterSettings | null {
  const text = code.trim();
  const decodeName = (raw: string): string | null => {
    try {
      return clampName(decodeURIComponent(raw));
    } catch {
      return null;
    }
  };
  const old = /^c\.([a-z]+)\.(.*)$/i.exec(text);
  if (old) {
    const outfit = old[1]!;
    const name = decodeName(old[2] ?? "");
    return isOutfit(outfit) && name !== null ? { name, outfit, ...DEFAULT_LOOK } : null;
  }
  const parts = /^c([23])\.([a-z]+)((?:\.[a-z]+){6,7})\.(.*)$/i.exec(text);
  if (!parts) return null;
  const keys = parts[1] === "2" ? CODE_KEYS : LOOK_KEYS;
  const outfit = parts[2]!;
  const name = decodeName(parts[4] ?? "");
  if (!isOutfit(outfit) || name === null) return null;
  const values = parts[3]!.slice(1).split(".");
  if (values.length !== keys.length) return null;
  const look: Record<string, string> = { ...DEFAULT_LOOK };
  for (const [i, key] of keys.entries()) {
    if (!isLookChoice(key, values[i])) return null;
    look[key] = values[i]!;
  }
  return { name, outfit, ...(look as unknown as LookOptions) };
}

export function loadCharacterSettings(requestedOutfit: string | null = null): CharacterSettings {
  let outfit = DEFAULT_OUTFIT;
  let name = "";
  let look: LookOptions = DEFAULT_LOOK;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      // An older save has no look fields: they come from the defaults.
      const parsed = JSON.parse(raw) as Partial<CharacterSettings>;
      if (isOutfit(parsed.outfit)) outfit = parsed.outfit;
      if (typeof parsed.name === "string") name = clampName(parsed.name);
      look = readLook(parsed);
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
  return { name, outfit, ...look };
}

export function saveCharacterSettings(settings: CharacterSettings): CharacterSettings {
  const next: CharacterSettings = {
    name: clampName(settings.name),
    outfit: isOutfit(settings.outfit) ? settings.outfit : DEFAULT_OUTFIT,
    ...readLook(settings),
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
