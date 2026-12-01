/**
 * "Share this place" link code: position (1 m), facing, time, weather and season in one short URL parameter.
 * Nothing personal goes in it. Parsing is strict and returns plain data; a code is only ever read with a regular
 * expression and a lookup table, never as HTML or code.
 */
import type { Season, TimePreset, WeatherPreset } from "../hud.ts";

export const SHARE_PARAM = "at";
export const MAX_SHARE_LENGTH = 40;
/** Larger values are clamped; the start point is then snapped into the real world. */
const COORD_LIMIT = 100_000;

const TIMES: Record<string, TimePreset> = { d: "day", k: "dusk", n: "night" };
const WEATHERS: Record<string, WeatherPreset> = { c: "clear", o: "overcast", r: "rain", s: "snow" };
const SEASONS: Record<string, Season> = { w: "winter", a: "autumn", m: "summer" };

const letterOf = <T extends string>(table: Record<string, T>, value: T): string =>
  Object.keys(table).find((key) => table[key] === value) ?? Object.keys(table)[0]!;

export interface ShareView {
  x: number;
  z: number;
  /** Radians, as the camera yaw. */
  yaw: number;
  time: TimePreset;
  weather: WeatherPreset;
  season: Season;
}

export interface ParsedShare {
  x: number;
  z: number;
  yaw: number | undefined;
  time: TimePreset | undefined;
  weather: WeatherPreset | undefined;
  season: Season | undefined;
}

const finiteOr = (value: number, fallback: number): number => (Number.isFinite(value) ? value : fallback);

export function encodeShare(view: ShareView): string {
  const x = Math.round(finiteOr(view.x, 0)) + 0;
  const z = Math.round(finiteOr(view.z, 0)) + 0;
  const degrees = ((Math.round((finiteOr(view.yaw, 0) * 180) / Math.PI) % 360) + 360) % 360;
  const env = letterOf(TIMES, view.time) + letterOf(WEATHERS, view.weather) + letterOf(SEASONS, view.season);
  return `1.${x}.${z}.${degrees}.${env}`;
}

const clamp = (value: number): number => Math.min(COORD_LIMIT, Math.max(-COORD_LIMIT, value)) + 0;

/** Returns null unless the version and position are well formed; a bad facing or environment letter is dropped alone. */
export function parseShare(raw: string | null | undefined): ParsedShare | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_SHARE_LENGTH) return null;
  if (!/^[0-9a-z.-]+$/.test(raw)) return null;
  const parts = raw.split(".");
  if (parts.length !== 5 || parts[0] !== "1") return null;
  const [, xs, zs, ds, env] = parts as [string, string, string, string, string];
  if (!/^-?\d{1,7}$/.test(xs) || !/^-?\d{1,7}$/.test(zs)) return null;
  const yaw = /^\d{1,7}$/.test(ds) ? ((Number(ds) % 360) * Math.PI) / 180 : undefined;
  const letters = /^[a-z]{0,3}$/.test(env) ? env : "";
  return {
    x: clamp(Number(xs)),
    z: clamp(Number(zs)),
    yaw,
    time: TIMES[letters[0] ?? ""],
    weather: WEATHERS[letters[1] ?? ""],
    season: SEASONS[letters[2] ?? ""],
  };
}

/** The full link for the current page, carrying only the share parameter. */
export function shareUrl(view: ShareView, base: Pick<Location, "origin" | "pathname">): string {
  return `${base.origin}${base.pathname}?${SHARE_PARAM}=${encodeShare(view)}`;
}
