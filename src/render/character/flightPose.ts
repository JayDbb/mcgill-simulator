/**
 * The avatar's flight pose (FEAT-223): lying flat, face forward, arms spread like wings, legs trailing.
 * Plain numbers like pose.ts and emotePose.ts, no rendering. `withFlight` lays the pose over whatever clip
 * the avatar is playing, blended by `weight`; `flightSeat` tips the whole figure to horizontal (and into the
 * bank) around its own middle, so the body hangs centred on the flight position.
 *
 * Conventions are pose.ts's: the figure faces -z, a positive x turn swings a hanging limb forward, and a
 * positive z turn moves a hanging limb toward +x (the figure's right).
 */
import type { Seat } from "./character.ts";
import { mixPose, type Pose } from "./pose.ts";

export interface FlightAction {
  /** 0..1: how far the figure has gone from what it was doing into the flying pose. */
  weight: number;
  /** Radians, positive nose up. */
  pitch: number;
  /** Radians, positive rolls to the right. */
  bank: number;
  /** Seconds since the flight began, for the small flutter of the arms. */
  time: number;
  /** Metres per second, for how far the arms sweep back. */
  speed: number;
  /** Reduced motion: no flutter. */
  still?: boolean;
}

/** Half the figure's length, from the boots to the top of the head. */
const HALF_LENGTH = 0.88;

const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

function target(base: Pose, action: FlightAction): Pose {
  const pose = mixPose(base, base, 0);
  const j = pose.joints;
  const flutter = action.still ? 0 : Math.sin(action.time * Math.PI * 2 * 1.3);
  const sweep = Math.max(0, Math.min(1, action.speed / 40));
  // Arms out to the sides and a little back at speed, like a glider's wings, tilting a touch with the bank.
  const lean = Math.max(-1, Math.min(1, action.bank / 0.75)) * 0.18;
  j.armL = [-0.15 - 0.35 * sweep, 0, -(1.45 + 0.05 * flutter) - lean];
  j.armR = [-0.15 - 0.35 * sweep, 0, 1.45 + 0.05 * flutter - lean];
  j.elbowL = [0.05, 0, 0];
  j.elbowR = [0.05, 0, 0];
  // Chest up and head up, so the face looks ahead although the body lies flat.
  j.spine = [0.2, 0, 0];
  j.head = [0.7, 0, 0];
  j.scarf = [-0.9 - 0.2 * sweep, 0, 0.1 * flutter];
  // Legs straight and together, trailing; a hair apart.
  j.legL = [-0.1, 0, -0.06];
  j.legR = [-0.1, 0, 0.06];
  j.kneeL = [-0.05, 0, 0];
  j.kneeR = [-0.05, 0, 0];
  j.footL = [0.3, 0, 0];
  j.footR = [0.3, 0, 0];
  pose.lift = 0;
  return pose;
}

/** The clip's pose with the flying pose laid over it. */
export function withFlight(base: Pose, action: FlightAction): Pose {
  return mixPose(base, target(base, action), smooth(action.weight));
}

/**
 * How the whole figure is tipped: onto its front (head forward), nose up or down with the climb, and rolled
 * about its own length with the bank. `seat` moves it so its middle, not its boots, sits on the position.
 */
export function flightSeat(action: FlightAction | undefined): Seat | undefined {
  if (!action || action.weight <= 0) return undefined;
  const w = smooth(action.weight);
  return {
    pitch: (-Math.PI / 2 + Math.max(-0.9, Math.min(0.9, action.pitch)) * 0.8) * w,
    roll: 0,
    twist: action.bank * 0.9 * w,
    seat: -HALF_LENGTH * w,
    back: 0,
  };
}
