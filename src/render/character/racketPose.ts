/**
 * The arms of a tennis stroke (FEAT-221), laid over a clip that leaves them free. `progress` is the
 * racket's place in the swing: below 0 while winding up (the racket goes back), 0 at rest, 1 at
 * contact, and falling back to 0 through the follow-through (see `swingProgress`). The mitt
 * positions are relative to the feet, facing -z.
 */
import type { Pose } from "./pose.ts";

type Vec = [x: number, y: number, z: number];

/** Moves a mitt to a target: supplied by pose.ts, so the arm maths stays in one place. */
export type ReachArm = (pose: Pose, side: "L" | "R", target: Vec, weight?: number) => void;

export interface RacketAction {
  kind: "racket";
  /** -0.8 (wound up) to 0 (ready) to 1 (contact); see `swingProgress` in the tennis swing. */
  progress: number;
  /** True while the racket is coming back after contact. */
  follow: boolean;
}

const READY: Vec = [0.3, 1.05, -0.32];
const BACK: Vec = [0.42, 1.28, 0.2];
const CONTACT: Vec = [0.12, 1.0, -0.68];
const AFTER: Vec = [-0.28, 1.34, -0.34];
const OFF_HAND: Vec = [-0.28, 1.1, -0.3];
const OFF_BACK: Vec = [-0.4, 1.3, -0.4];

const mix = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** The hitting hand's target for a swing progress, relative to the feet. */
export function racketHand(progress: number, follow: boolean): Vec {
  if (progress < 0) return mix(READY, BACK, clamp(-progress / 0.8, 0, 1));
  return follow ? mix(READY, AFTER, 1 - clamp(progress, 0, 1)) : mix(READY, CONTACT, clamp(progress, 0, 1));
}

/** Lays the stroke over a pose. Mutates `pose`, which the caller has already copied. */
export function applyRacket(pose: Pose, action: RacketAction, reach: ReachArm): void {
  const { progress, follow } = action;
  const wound = progress < 0 ? clamp(-progress / 0.8, 0, 1) : 0;
  const swing = progress > 0 ? clamp(progress, 0, 1) * (follow ? 0.6 : 1) : 0;
  // Turn the shoulders into the stroke.
  pose.joints.spine[1] += 0.45 * wound - 0.5 * swing;
  pose.joints.spine[0] += 0.1 * swing;
  reach(pose, "R", racketHand(progress, follow));
  reach(pose, "L", mix(OFF_HAND, OFF_BACK, Math.max(wound, swing)));
}
