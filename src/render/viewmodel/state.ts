/**
 * FEAT-227: what the first-person hand is doing. Pure data and maths, no Three.js, so the snowball,
 * the snow fight, the tennis racket and the ski poles can each drive the same hand through one small
 * object (`ViewmodelState`) that is written in place every frame.
 */
import { SNOWBALL } from "../../activities/snowball.ts";

export type HandState = "empty" | "packing" | "ready" | "throwing";
/** What the hand holds. Snow is the ball; the racket charges while "packing" and swings while "throwing"; poles are two. */
export type ViewItem = "snow" | "racket" | "poles";

export interface ViewmodelState {
  item: ViewItem;
  hand: HandState;
  /** 0..1: how far the ball is packed, or how far the racket is charged. */
  pack: number;
  /**
   * 0..1 through a throw or a swing, from the first move of the arm to the end of the return. The ball
   * leaves the hand at `releasePhase(item)`. 0 when no swing is on. For poles: the stride phase.
   */
  swing: number;
}

export function createViewmodelState(): ViewmodelState {
  return { item: "snow", hand: "empty", pack: 0, swing: 0 };
}

/** The slice of the snowball state the hand needs; `SnowballState` satisfies it. */
export interface SnowballLike {
  hand: HandState;
  packed: number;
  swing: { age: number } | null;
}

/** How long the whole throw lasts: the wind-up, where the ball leaves, plus the follow-through. */
export const THROW_SECONDS = SNOWBALL.windupSeconds + SNOWBALL.followSeconds;
/** The share of the swing at which the throw event fires and the ball leaves the hand. */
export const THROW_RELEASE = SNOWBALL.windupSeconds / THROW_SECONDS;
/** Where a racket makes contact in its swing (see `fromRacket`). */
export const RACKET_CONTACT = 0.5;

export function releasePhase(item: ViewItem): number {
  return item === "racket" ? RACKET_CONTACT : THROW_RELEASE;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The ball's size from 0 (nothing) to 1 (finished) over the pack time: it forms fast, then fills out. */
export function ballGrowth(pack: number): number {
  const t = clamp01(pack);
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

/** Writes the hand's state from the snowball state. The packing time is `SNOWBALL.packSeconds`. */
export function fromSnowball(snow: SnowballLike, out: ViewmodelState, packSeconds: number = SNOWBALL.packSeconds): ViewmodelState {
  out.item = "snow";
  out.hand = snow.hand;
  out.pack = snow.hand === "packing" ? clamp01(snow.packed / packSeconds) : snow.hand === "empty" ? 0 : 1;
  out.swing = snow.swing ? clamp01(snow.swing.age / THROW_SECONDS) : 0;
  return out;
}

/** The racket action of the tennis game (`RacketAction`), or none. */
export function fromRacket(action: { progress: number; follow: boolean } | undefined, out: ViewmodelState): ViewmodelState {
  out.item = "racket";
  const progress = action?.progress ?? 0;
  if (!action || progress === 0) {
    out.hand = "empty";
    out.pack = 0;
    out.swing = 0;
  } else if (progress < 0) {
    out.hand = "packing";
    out.pack = clamp01(-progress / 0.8);
    out.swing = 0;
  } else {
    out.hand = "throwing";
    out.pack = 1;
    // Up to contact the swing runs 0..0.5; the return runs 0.5..1.
    out.swing = action.follow ? 1 - RACKET_CONTACT * clamp01(progress) : RACKET_CONTACT * clamp01(progress);
  }
  return out;
}

/** Ski poles: `stride` is any steadily growing number, such as the distance skied. */
export function fromPoles(stride: number, out: ViewmodelState): ViewmodelState {
  out.item = "poles";
  out.hand = "empty";
  out.pack = 0;
  out.swing = stride - Math.floor(stride);
  return out;
}

/** True while a ball is in the hand (so the world's own copy of it must not also be drawn). */
export function holdsBall(state: ViewmodelState): boolean {
  return state.item === "snow" && state.hand !== "empty";
}
