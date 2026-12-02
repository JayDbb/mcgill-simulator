/**
 * How strongly lit windows, panes and washed facades glow: near zero in full daylight, weaker under
 * cloud by day, full at dusk and at night. One shared uniform, set by `applyLighting` and read by the
 * facade material, so it costs no draw call.
 */
import type { TimePreset, WeatherPreset } from "../ui/hud.ts";

export const WINDOW_LIGHT = { value: 1 };

/** Glow by time of day on an open sky. */
const BY_TIME: Record<TimePreset, number> = { day: 0.06, dusk: 1, night: 1 };

/** Under cloud a day is dim enough for some rooms to switch their lights on. */
const DAY_CLOUD: Record<WeatherPreset, number> = { clear: 0, snow: 0.1, overcast: 0.3, rain: 0.4 };

export function windowLightFor(time: TimePreset, weather: WeatherPreset): number {
  return time === "day" ? Math.min(1, BY_TIME.day + DAY_CLOUD[weather]) : BY_TIME[time];
}
