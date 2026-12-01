/** Scoring for "Where on campus is this?". Pure, so the tests can pin it down. */
import { ARRIVE_METRES } from "../wayfinding/navigation.ts";

export const ROUNDS = 10;
/** Points for being close, and for being quick (the quick bonus only counts in proportion to how close). */
export const DISTANCE_POINTS = 800;
export const TIME_POINTS = 200;
export const MAX_ROUND = DISTANCE_POINTS + TIME_POINTS;
/** Distance points fall by 1/e every this many metres past the arrival radius. */
export const DISTANCE_SCALE = 150;
/** The full time bonus up to this many seconds, none from the limit on, in a straight line between. */
export const QUICK_SECONDS = 30;
export const SLOW_SECONDS = 240;
/** Using the text hint on a picture clue keeps this share of the points. */
export const HINT_KEEPS = 0.8;

export interface RoundInput {
  /** Metres from the guess to the nearest part of the place (0 inside it). */
  distance: number;
  seconds: number;
  /** The text hint was shown on top of a picture clue. */
  hint?: boolean;
}

export function timeFactor(seconds: number): number {
  if (Number.isNaN(seconds)) return 0;
  if (seconds <= QUICK_SECONDS) return 1;
  if (seconds >= SLOW_SECONDS) return 0;
  return (SLOW_SECONDS - seconds) / (SLOW_SECONDS - QUICK_SECONDS);
}

/** Whole points for one round, 0 to 1000. */
export function scoreRound({ distance, seconds, hint = false }: RoundInput): number {
  if (!Number.isFinite(distance)) return 0;
  const away = Math.max(0, distance);
  const closeness = away <= ARRIVE_METRES ? 1 : Math.exp(-(away - ARRIVE_METRES) / DISTANCE_SCALE);
  const raw = DISTANCE_POINTS * closeness + TIME_POINTS * timeFactor(seconds) * closeness;
  return Math.round(raw * (hint ? HINT_KEEPS : 1));
}
