/**
 * FEAT-205.2: the avatar's options beyond the coat colour. Pure data, no Three.js: the model reads
 * them to shape and colour the one skinned mesh, the Character tab lists them, and the look code
 * stores them. Every default reproduces the avatar as it was drawn before these options existed.
 */

export const BODIES = ["regular", "slim", "broad"] as const;
export const TOPS = ["parka", "jacket", "vest"] as const;
export const HAIRS = ["cropped", "long", "ponytail", "curly"] as const;
export const HAIR_COLORS = ["brown", "black", "blonde", "auburn", "grey"] as const;
export const PANTS = ["navy", "charcoal", "brown"] as const;
export const HATS = ["toque", "bare"] as const;

export type BodyName = (typeof BODIES)[number];
export type TopName = (typeof TOPS)[number];
export type HairName = (typeof HAIRS)[number];
export type HairColorName = (typeof HAIR_COLORS)[number];
export type PantsName = (typeof PANTS)[number];
export type HatName = (typeof HATS)[number];

export interface LookOptions {
  body: BodyName;
  top: TopName;
  hair: HairName;
  hairColor: HairColorName;
  pants: PantsName;
  hat: HatName;
}

export const DEFAULT_LOOK: LookOptions = {
  body: "regular", top: "parka", hair: "cropped", hairColor: "brown", pants: "navy", hat: "toque",
};

/** Hair colours, muted to sit in the dusk palette. */
export const HAIR_COLOR_HEX: Record<HairColorName, string> = {
  brown: "#3a2620", black: "#1c1818", blonde: "#c9a15a", auburn: "#8a4426", grey: "#b4b2ae",
};

/** Trousers; the default is the navy every outfit already used. */
export const PANTS_HEX: Record<PantsName, string> = { navy: "#2c3350", charcoal: "#34353d", brown: "#4d3a2e" };

/** How wide and deep the torso and limbs are drawn; joints and seat positions do not move. */
export const BODY_GIRTH: Record<BodyName, number> = { regular: 1, slim: 0.92, broad: 1.09 };

const LISTS = { body: BODIES, top: TOPS, hair: HAIRS, hairColor: HAIR_COLORS, pants: PANTS, hat: HATS } as const;
export const LOOK_KEYS = Object.keys(LISTS) as (keyof LookOptions)[];
export const LOOK_CHOICES: { [K in keyof LookOptions]: readonly LookOptions[K][] } = LISTS;

export function isLookChoice<K extends keyof LookOptions>(key: K, value: unknown): value is LookOptions[K] {
  return typeof value === "string" && (LISTS[key] as readonly string[]).includes(value);
}

/** Keeps every valid field of `raw` and fills the rest from the defaults: old saves have none. */
export function readLook(raw: unknown): LookOptions {
  const source = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const look: LookOptions = { ...DEFAULT_LOOK };
  for (const key of LOOK_KEYS) {
    const value = source[key];
    if (isLookChoice(key, value)) (look as unknown as Record<string, unknown>)[key] = value;
  }
  return look;
}

export function isDefaultLook(look: LookOptions): boolean {
  return LOOK_KEYS.every((key) => look[key] === DEFAULT_LOOK[key]);
}
