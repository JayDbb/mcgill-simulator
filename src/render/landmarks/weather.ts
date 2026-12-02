/**
 * Shared stone material for hand-built landmarks. A `stone` paint is weathered by the kit
 * through vertex colour only, so it adds no draw calls and no texture: each face gets a seeded
 * tone (warmer or cooler, lighter or darker), the foot of a wall gets splash grime, and some
 * faces carry a darker run-off streak down from the ledge above. Everything is derived from
 * the landmark's name through `unit`, so the same build always gives the same colours.
 */
import type { Surface } from "../facades/atlas.ts";
import { KIND } from "../facades/geometry.ts";
import type { Paint } from "./kit.ts";

/** A weathered stone paint. `weather` (0 to 1) scales the tone spread, grime and streaks. */
export const stone = (surface: Surface, color: string, weather = 1): Paint => ({ surface, color, weather });

/** Fresh snow on a ledge: a bare, light colour, so that it stays white under the blue light. */
export const SNOW_LEDGE: Paint = { surface: "flat", color: "#e4eaf5", kind: KIND.bare };

/** The tone of one face: a brightness factor and a warm/cool shift, both in about [-1, 1]. */
export interface Tone {
  bright: number;
  warm: number;
  /** Whether the lower edge of this face has a run-off streak. */
  streak: boolean;
}

export const toneOf = (roll: (label: string) => number): Tone => ({
  bright: roll("bright") * 2 - 1,
  warm: roll("warm") * 2 - 1,
  streak: roll("streak") > 0.5,
});

/** Multiplies a colour by a face's tone and by grime (0 to 1 darkening). */
export function weathered(rgb: readonly [number, number, number], tone: Tone, weather: number, dark: number):
  [number, number, number] {
  const k = (1 + tone.bright * 0.22 * weather) * (1 - dark);
  const shift = tone.warm * 0.08 * weather;
  return [rgb[0] * k * (1 + shift), rgb[1] * k, rgb[2] * k * (1 - shift)];
}

/** Splash grime: strongest at the ground, gone by about two metres. */
export const grime = (aboveGround: number, weather: number): number =>
  weather * 0.38 * Math.exp(-Math.max(0, aboveGround) / 1.5);
