/**
 * The racket swing: hold to wind up (power), release to swing; the racket meets the ball a fixed
 * moment after the release, so the timing is the player's. Where the ball is at that moment, and
 * where the player faces, decide the shot. Court frame.
 */
import { aimedVelocity, type Vec3 } from "./ball.ts";
import { COURT } from "./court.ts";
import { gauss, type Rng } from "./rng.ts";

export const SWING = {
  /** Seconds from release to contact, and to the end of the follow-through. */
  contactDelay: 0.14,
  total: 0.4,
  /** Hold time for full power. A tap is a gentle shot. */
  fullCharge: 0.65,
  minPower: 0.35,
  /** Racket reach from the player's feet, and the height band it covers. */
  reach: 2.4,
  minHeight: 0.15,
  maxHeight: 3.3,
  /** The best contact: out in front of the body at about waist height. */
  idealDistance: 1.3,
  idealHeight: 1.0,
  /** Best contact height on a serve. */
  serveHeight: 2.6,
  /** Horizontal speed range of a groundstroke and of a serve, m/s. */
  speed: [11, 27] as const,
  serveSpeed: [17, 31] as const,
} as const;

export type SwingPhase = "idle" | "charging" | "swinging";

export interface SwingState {
  phase: SwingPhase;
  /** Seconds in the current phase. */
  t: number;
  power: number;
  /** Set during the one step in which the racket meets the ball. */
  contact: boolean;
  /** Whether the contact for this swing has been resolved. */
  resolved: boolean;
}

export const idleSwing = (): SwingState => ({ phase: "idle", t: 0, power: 0, contact: false, resolved: false });

export function startCharge(s: SwingState): SwingState {
  return s.phase === "idle" ? { phase: "charging", t: 0, power: SWING.minPower, contact: false, resolved: false } : s;
}

export function release(s: SwingState): SwingState {
  return s.phase === "charging" ? { ...s, phase: "swinging", t: 0, contact: false, resolved: false } : s;
}

export function stepSwing(s: SwingState, dt: number): SwingState {
  if (s.phase === "idle") return s;
  const t = s.t + dt;
  if (s.phase === "charging") {
    const power = Math.min(1, SWING.minPower + (1 - SWING.minPower) * (t / SWING.fullCharge));
    return { ...s, t, power, contact: false };
  }
  const contact = !s.resolved && t >= SWING.contactDelay;
  if (t >= SWING.total) return { ...idleSwing() };
  return { ...s, t, contact, resolved: s.resolved || contact };
}

/** The racket's progress for drawing: 0 at rest, 1 at contact, 0 again after the follow-through. */
export function swingProgress(s: SwingState): number {
  if (s.phase === "charging") return -Math.min(1, s.t / SWING.fullCharge) * 0.8;
  if (s.phase === "swinging") return s.t < SWING.contactDelay ? s.t / SWING.contactDelay : 1 - (s.t - SWING.contactDelay) / (SWING.total - SWING.contactDelay);
  return 0;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export interface Contact {
  /** Whether the racket reaches the ball at all. */
  reached: boolean;
  /** 0 to 1: how well the ball was struck. */
  quality: number;
}

/** How well a ball at `ball` meets the racket of a player at `player` (court frame). */
export function contactQuality(player: { x: number; z: number }, ball: Vec3, serve: boolean): Contact {
  const d = Math.hypot(ball.x - player.x, ball.z - player.z);
  const h = ball.y;
  if (d > SWING.reach || h < SWING.minHeight || h > SWING.maxHeight) return { reached: false, quality: 0 };
  const ideal = serve ? SWING.serveHeight : SWING.idealHeight;
  const spread = serve ? 1.1 : 1.5;
  const miss = Math.abs(d - (serve ? 0.5 : SWING.idealDistance)) / 1.4 + Math.abs(h - ideal) / spread;
  return { reached: true, quality: clamp(1 - miss * 0.7, 0.05, 1) };
}

/** The facing direction turned to head for the opponent's end: never backward, never flat along the net. */
export function aimDirection(facing: { x: number; z: number }, side: 1 | -1): { x: number; z: number } {
  const len = Math.hypot(facing.x, facing.z) || 1;
  let x = facing.x / len;
  let z = facing.z / len;
  // Toward the net: z must have sign -side.
  if (z * side > -0.3) {
    z = -side * 0.3;
    const rest = Math.sqrt(1 - z * z);
    x = (Math.sign(x) || 1) * rest;
  }
  return { x, z };
}

/**
 * The velocity of a groundstroke from `from`: aimed where the player faces, with power setting
 * depth and speed, and poor contact adding error in aim and speed.
 */
export function returnVelocity(from: Vec3, facing: { x: number; z: number }, side: 1 | -1, power: number, quality: number, rng: Rng): Vec3 {
  const dir = aimDirection(facing, side);
  const range = 13 + power * 14;
  const error = (1 - quality) * 2.6;
  const target = {
    x: from.x + dir.x * range + gauss(rng) * error,
    z: from.z + dir.z * range + gauss(rng) * error * 1.4,
  };
  const speed = (SWING.speed[0] + (SWING.speed[1] - SWING.speed[0]) * power) * (0.75 + 0.25 * quality);
  return aimedVelocity(from, target, speed);
}

/** The velocity of a serve toward the middle of a service box, nudged by where the player faces. */
export function serveVelocity(from: Vec3, box: { zSign: 1 | -1; xSign: 1 | -1 }, facing: { x: number; z: number }, power: number, quality: number, rng: Rng): Vec3 {
  const side = -box.zSign as 1 | -1;
  const dir = aimDirection(facing, side);
  const lateral = clamp(dir.x * 2.5, -1.4, 1.4);
  const error = (1 - quality) * 2.2;
  const target = {
    x: box.xSign * (COURT.singlesHalfWidth / 2) + lateral + gauss(rng) * error,
    z: box.zSign * (3.4 + power * 2.2 + gauss(rng) * error * 0.8),
  };
  const speed = (SWING.serveSpeed[0] + (SWING.serveSpeed[1] - SWING.serveSpeed[0]) * power) * (0.8 + 0.2 * quality);
  return aimedVelocity(from, target, speed);
}
