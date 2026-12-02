/**
 * FEAT-227: where the first-person arms are. Pure: it writes numbers into a reused `HandPose`, in
 * camera space (the viewmodel camera sits at the origin looking down -z, +x right, +y up), so
 * nothing is allocated per frame. The right arm's origin is its wrist; the sleeve extends toward +z
 * and the mitten toward -z.
 */
import { ballGrowth, releasePhase, type ViewmodelState } from "./state.ts";

export interface ArmPose {
  x: number;
  y: number;
  z: number;
  /** Euler angles, order YXZ: pitch raises the mitten, yaw turns it left. */
  pitch: number;
  yaw: number;
  roll: number;
}

export interface HandPose {
  right: ArmPose;
  left: ArmPose;
  /** 0 or 1: the left arm shows only while both hands cup the ball. */
  leftShown: number;
  /** Radius in metres of the ball in the hand, 0 for none, and where it sits in the right arm's frame. */
  ball: number;
  ballAt: [x: number, y: number, z: number];
  /** How many snow crumbs fly off (0 to `MAX_CRUMBS`). */
  crumbs: number;
}

export const MAX_CRUMBS = 6;
/** The finished ball's radius in the hand, in metres: bigger than life so the hand reads at 360 lines. */
export const BALL_RADIUS = 0.07;

export interface HandClock {
  /** Seconds. */
  time: number;
  /** Walking speed as a fraction of the walk speed, 0 standing, 1 walking, a little over for a sprint. */
  speed: number;
  reducedMotion: boolean;
}

export function createHandPose(): HandPose {
  const arm = (): ArmPose => ({ x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 });
  return { right: arm(), left: arm(), leftShown: 0, ball: 0, ballAt: [0, 0, 0], crumbs: 0 };
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t: number): number => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

/** The right arm at rest: low at the bottom right, the mitten pointing forward and a little inward. */
const REST = { x: 0.19, y: -0.25, z: -0.5, pitch: 0.3, yaw: 0.15, roll: -0.12 };
/** Drawn back toward the shoulder for the wind-up, and reaching forward at the release. */
const BACK = { x: 0.22, y: -0.04, z: -0.32, pitch: 0.75, yaw: -0.1, roll: -0.5 };
const FORWARD = { x: 0.04, y: -0.12, z: -0.62, pitch: -0.1, yaw: 0.35, roll: 0.1 };
/** Raised, holding the finished ball up. */
const RAISED = { x: 0.12, y: -0.13, z: -0.45, pitch: 0.55, yaw: 0.3, roll: -0.2 };
/** Both hands around the ball, low and central. */
const CUP_R = { x: 0.075, y: -0.17, z: -0.42, pitch: 0.35, yaw: 0.5, roll: -0.15 };
const CUP_L = { x: -0.075, y: -0.17, z: -0.42, pitch: 0.35, yaw: -0.5, roll: 0.15 };
/** Mitten tip in the arm's frame, where the ball sits. */
const TIP_Z = -0.1;

const set = (arm: ArmPose, p: ArmPose): void => {
  arm.x = p.x; arm.y = p.y; arm.z = p.z; arm.pitch = p.pitch; arm.yaw = p.yaw; arm.roll = p.roll;
};

/**
 * -1 (drawn all the way back) through 0 (rest) to 1 (arm extended). The first part of a throw draws back;
 * the arm then sweeps forward and reaches full extension exactly at `release`; after that it holds a
 * moment and eases home. Continuous, so no frame jumps.
 */
export function reach(swing: number, release: number): number {
  const s = clamp01(swing);
  if (s <= 0) return 0;
  if (s < release) {
    const u = s / release;
    const turn = 0.4;
    return u < turn ? -smooth(u / turn) : -1 + 2 * smooth((u - turn) / (1 - turn));
  }
  const v = (s - release) / (1 - release);
  return v < 0.25 ? 1 : 1 - smooth((v - 0.25) / 0.75);
}

function blend(out: ArmPose, rest: ArmPose, reachValue: number): void {
  if (reachValue < 0) {
    const t = -reachValue;
    out.x = rest.x + (BACK.x - REST.x) * t;
    out.y = rest.y + (BACK.y - REST.y) * t;
    out.z = rest.z + (BACK.z - REST.z) * t;
    out.pitch = rest.pitch + (BACK.pitch - REST.pitch) * t;
    out.yaw = rest.yaw + (BACK.yaw - REST.yaw) * t;
    out.roll = rest.roll + (BACK.roll - REST.roll) * t;
  } else {
    out.x = rest.x + (FORWARD.x - REST.x) * reachValue;
    out.y = rest.y + (FORWARD.y - REST.y) * reachValue;
    out.z = rest.z + (FORWARD.z - REST.z) * reachValue;
    out.pitch = rest.pitch + (FORWARD.pitch - REST.pitch) * reachValue;
    out.yaw = rest.yaw + (FORWARD.yaw - REST.yaw) * reachValue;
    out.roll = rest.roll + (FORWARD.roll - REST.roll) * reachValue;
  }
}

/** Fills `out` for this frame. */
export function solveHand(state: ViewmodelState, clock: HandClock, out: HandPose): HandPose {
  const { time, speed, reducedMotion } = clock;
  const { hand, pack, swing, item } = state;
  const right = out.right;
  out.leftShown = 0;
  out.crumbs = 0;
  out.ball = 0;

  if (item === "poles") {
    // Two poles planted by turns: each swings fore and aft with the stride.
    const phase = swing * Math.PI * 2;
    set(right, { x: 0.22, y: -0.2, z: -0.4, pitch: -0.1 + 0.15 * Math.sin(phase), yaw: 0.08, roll: -0.1 });
    set(out.left, { x: -0.22, y: -0.2, z: -0.4, pitch: -0.1 - 0.15 * Math.sin(phase), yaw: -0.08, roll: 0.1 });
    out.leftShown = 1;
    return out;
  }

  const packing = hand === "packing" && item === "snow";
  if (packing) {
    // Both hands close on the ball, squeezing in a quick rhythm.
    const squeeze = reducedMotion ? 0 : Math.sin(time * 16) * 0.012 * (1 - pack * 0.5);
    set(right, CUP_R);
    set(out.left, CUP_L);
    right.x -= squeeze;
    out.left.x += squeeze;
    out.leftShown = 1;
    out.crumbs = reducedMotion ? 0 : MAX_CRUMBS;
  } else if (hand === "empty" && swing === 0) {
    set(right, REST);
  } else if (hand === "ready") {
    set(right, RAISED);
    if (!reducedMotion) {
      right.x += Math.sin(time * 41) * 0.0018;
      right.y += Math.sin(time * 37 + 1) * 0.0018;
    }
  } else if (item === "racket" && hand === "packing") {
    // Charging a racket: drawn back as it charges.
    blend(right, REST, -0.85 * pack);
  } else {
    // A swing: the throw (also while the ball is already gone and the arm returns) or a racket stroke.
    const release = releasePhase(item);
    blend(right, REST, reach(swing, release));
  }

  // Idle sway and a walking bob: neither while the arm is busy with something, and none with reduced motion.
  const busy = packing || swing > 0 || hand === "throwing";
  if (!reducedMotion && !busy) {
    const walk = Math.min(1.3, speed);
    const cadence = 7.5 + 3 * walk;
    right.x += Math.sin(time * 0.9) * 0.004 + Math.cos(cadence * 0.5 * time) * 0.012 * walk;
    right.y += Math.sin(time * 1.1 + 0.6) * 0.004 + Math.abs(Math.sin(cadence * 0.5 * time)) * 0.016 * walk;
    right.pitch += Math.sin(time * 0.9 + 1) * 0.012 + Math.sin(cadence * 0.5 * time) * 0.03 * walk;
    right.roll += Math.sin(time * 0.7) * 0.01;
  }

  // The ball: grows while packing, full in the hand until it is released.
  if (item === "snow" && hand !== "empty") {
    const grown = hand === "packing" ? ballGrowth(pack) : 1;
    const pat = packing && !reducedMotion ? 1 + 0.05 * Math.sin(time * 16) : 1;
    out.ball = BALL_RADIUS * (0.12 + 0.88 * grown) * pat;
    out.ballAt[0] = 0;
    out.ballAt[1] = 0.03;
    out.ballAt[2] = TIP_Z - out.ball * 0.55;
  }
  return out;
}
