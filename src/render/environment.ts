/**
 * Weather and season (FEAT-204). The HUD's choices become one `Environment`, recorded on the
 * scene by weatherLight.ts, that the look layers read each frame. Everything here is a fixed table: no clock, no live
 * weather and no randomness, so a preset always looks the same.
 *
 * Winter dusk with light snowfall ("snow") is the base look: its light and sky are the
 * `LIGHTING` and dome colours unchanged, and every other combination departs from it.
 */
import type * as THREE from "three";
import type { HudPreferences, Season, TimePreset, WeatherPreset } from "../ui/hud.ts";

export interface Environment {
  readonly time: TimePreset;
  readonly weather: WeatherPreset;
  readonly season: Season;
  /** 1 full winter cover, between 0 and 1 a dusting over bare ground, 0 none. */
  readonly snowCover: number;
  /** 1 while rain darkens the ground and lays a sheen on it. */
  readonly wet: number;
  readonly precipitation: "none" | "rain" | "snow";
  /** Cloud texels at or below this level are left clear: higher means fewer clouds. */
  readonly cloudCut: number;
  /** 0 an open sky, 1 a full cloud sheet. */
  readonly overcast: number;
  readonly stars: number;
  readonly grass: boolean;
  /** Strength of the wind in the grass, 1 on the base look. */
  readonly wind: number;
}

/** A dusting from snow weather outside winter: lawns turn patchy white and paths stay readable. */
export const DUSTING = 0.7;

const STARS: Record<TimePreset, number> = { day: 0, dusk: 0.55, night: 1 };

const WEATHER: Record<WeatherPreset, Pick<Environment, "wet" | "precipitation" | "cloudCut" | "overcast" | "wind"> & { stars: number }> = {
  clear: { wet: 0, precipitation: "none", cloudCut: 0.75, overcast: 0, stars: 1, wind: 0.8 },
  overcast: { wet: 0, precipitation: "none", cloudCut: 0.25, overcast: 0.88, stars: 0, wind: 1.3 },
  rain: { wet: 1, precipitation: "rain", cloudCut: 0.25, overcast: 0.97, stars: 0, wind: 1.9 },
  snow: { wet: 0, precipitation: "snow", cloudCut: 0.25, overcast: 0, stars: 0.7, wind: 1 },
};

const cache = new Map<string, Environment>();

/** The same object for the same choices, so a layer can compare identities to spot a change. */
export function environmentFor({ time, weather, season }: HudPreferences): Environment {
  const key = `${time}|${weather}|${season}`;
  let found = cache.get(key);
  if (!found) {
    const base = WEATHER[weather];
    const snowCover = season === "winter" ? 1 : weather === "snow" ? DUSTING : 0;
    cache.set(key, (found = Object.freeze({
      ...base, time, weather, season, snowCover, stars: base.stars * STARS[time], grass: snowCover === 0,
    })));
  }
  return found;
}

export const BASE_PREFERENCES: HudPreferences = { time: "dusk", weather: "snow", season: "winter" };

/** What the scene is showing. The time follows `applyLighting`, which may be called on its own. */
export function environmentOf(scene: THREE.Scene): Environment {
  const chosen = (scene.userData.environment as HudPreferences | undefined) ?? BASE_PREFERENCES;
  const time = (scene.userData.timePreset as TimePreset | undefined) ?? chosen.time;
  return environmentFor({ time, weather: chosen.weather, season: chosen.season });
}
