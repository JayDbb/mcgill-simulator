/**
 * The light, haze and sun of each weather (FEAT-204.1), as departures from the `LIGHTING` presets.
 * Winter dusk with light snowfall uses the dusk preset unchanged.
 */
import * as THREE from "three";
import type { HudPreferences, TimePreset, WeatherPreset } from "../ui/hud.ts";
import { environmentFor, type Environment } from "./environment.ts";
import { applyLighting, LIGHTING, type LightingPreset } from "./lighting.ts";

/** The sky's grey under a full cloud sheet, per time of day. */
const GREY: Record<TimePreset, string> = { day: "#aab2be", dusk: "#737891", night: "#1a2033" };

interface Change {
  /** How far the haze and the hemisphere light move toward the grey. */
  grey: number;
  /** Brightness of the haze. */
  shade: number;
  sun: number;
  hemisphere: number;
  fogNear: number;
  fogFar: number;
}

/**
 * An open sky lets the low sun through: stronger everywhere, and at dusk tinted by the sunset,
 * which is what tells clear snow apart from the base look on the ground.
 */
const CLEAR_SUN: Record<TimePreset, { strength: number; tint: string; amount: number }> = {
  day: { strength: 1.25, tint: "#ffe2b8", amount: 0.3 },
  dusk: { strength: 2, tint: "#ffac8c", amount: 0.7 },
  night: { strength: 1.5, tint: "#c8d4f0", amount: 0 },
};

const LIGHT_CHANGE: Record<WeatherPreset, Change> = {
  clear: { grey: 0, shade: 1, sun: 1, hemisphere: 0.97, fogNear: 1.4, fogFar: 1.3 },
  overcast: { grey: 0.75, shade: 1, sun: 0.3, hemisphere: 1.08, fogNear: 0.8, fogFar: 0.85 },
  rain: { grey: 0.85, shade: 0.78, sun: 0.18, hemisphere: 0.92, fogNear: 0.4, fogFar: 0.6 },
  snow: { grey: 0, shade: 1, sun: 1, hemisphere: 1, fogNear: 1, fogFar: 1 },
};

/** Without snow on the ground there is less blue-white bounce from below. */
const BARE_BOUNCE: Record<TimePreset, string> = { day: "#5e5640", dusk: "#51473c", night: "#2a2d38" };

/** Night snow throws the moon and the lamps back up: a cold blue bounce, only where snow lies. */
const SNOW_BOUNCE: Partial<Record<TimePreset, string>> = { night: "#40507c" };

const mix = (from: string, to: string, amount: number, shade = 1): string =>
  `#${new THREE.Color(from).lerp(new THREE.Color(to), amount).multiplyScalar(shade).getHexString()}`;

export function weatherLighting({ time, weather, snowCover }: Environment): LightingPreset {
  const base = LIGHTING[time];
  const change = LIGHT_CHANGE[weather];
  const grey = GREY[time];
  return {
    ...base,
    sky: change.grey === 0 && change.shade === 1 ? base.sky : mix(base.sky, grey, change.grey, change.shade),
    fogNear: base.fogNear * change.fogNear,
    fogFar: base.fogFar * change.fogFar,
    hemisphereSky: change.grey === 0 ? base.hemisphereSky : mix(base.hemisphereSky, grey, change.grey * 0.5, 1.15),
    hemisphereGround: snowCover > 0 ? (SNOW_BOUNCE[time] ?? base.hemisphereGround) : BARE_BOUNCE[time],
    // A night under cloud has no moon to speak of: a touch dimmer keeps snow from matching the avatar.
    hemisphereIntensity: base.hemisphereIntensity * change.hemisphere * (time === "night" && weather === "overcast" ? 0.85 : 1),
    sunColor: weather === "clear" ? mix(base.sunColor, CLEAR_SUN[time].tint, CLEAR_SUN[time].amount) : base.sunColor,
    sunIntensity: base.sunIntensity * (weather === "clear" ? CLEAR_SUN[time].strength : change.sun),
  };
}

/** Lights the scene for the choices and records them for the look layers. */
export function applyEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer, preferences: HudPreferences): Environment {
  const environment = environmentFor(preferences);
  scene.userData.environment = { ...preferences };
  scene.userData.timePreset = preferences.time;
  applyLighting(scene, renderer, weatherLighting(environment));
  return environment;
}
