/**
 * Ball physics in the court frame (see court.ts): gravity, light air drag, a bounce with
 * restitution and floor friction (no spin), and stops at the net and the fence. Fixed step.
 */
import { blockLayout, COURT, FENCE_HEIGHT, FENCE_INSET, netHeightAt } from "./court.ts";

const BLOCK = blockLayout();

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BallState {
  pos: Vec3;
  vel: Vec3;
  /** Bounces on the court since the last hit. */
  bounces: number;
  /** Set once the ball has struck the net since the last hit. */
  touchedNet: boolean;
  /** At rest: a dead ball. */
  dead: boolean;
}

export type BallEvent =
  | { type: "bounce"; x: number; z: number; speed: number }
  | { type: "net"; x: number; y: number }
  | { type: "fence"; x: number; y: number; z: number };

export const PHYSICS = {
  gravity: 9.81,
  /** Quadratic drag, per metre of travel. */
  drag: 0.012,
  /** Fraction of vertical speed kept in a bounce. */
  restitution: 0.76,
  /** Fraction of horizontal speed kept in a bounce (skid). */
  friction: 0.82,
  /** Fraction of the speed kept off the net cord: mostly dead. */
  netRestitution: 0.18,
  fenceRestitution: 0.5,
  /** The enclosure of one court (a quarter of the block): this far from its net along and across, up to this height. */
  fenceHalfLength: BLOCK.pitchAlong / 2 - FENCE_INSET,
  fenceHalfWidth: BLOCK.pitchAcross / 2 - FENCE_INSET,
  fenceHeight: FENCE_HEIGHT,
  /** Below this impact speed the ball stops bouncing. */
  restSpeed: 0.6,
} as const;

export function createBall(pos: Vec3 = { x: 0, y: 1, z: COURT.halfLength }, vel: Vec3 = { x: 0, y: 0, z: 0 }): BallState {
  return { pos: { ...pos }, vel: { ...vel }, bounces: 0, touchedNet: false, dead: false };
}

/** A fresh hit: bounce count and net flag reset. */
export function launch(pos: Vec3, vel: Vec3): BallState {
  return createBall(pos, vel);
}

/** Advances the ball by `dt` seconds and reports what it struck. Pure: returns a new state. */
export function stepBall(ball: BallState, dt: number): { ball: BallState; events: BallEvent[] } {
  if (ball.dead) return { ball, events: [] };
  const events: BallEvent[] = [];
  const pos = { ...ball.pos };
  const vel = { ...ball.vel };
  const { bounces: bounces0, touchedNet: net0 } = ball;
  let bounces = bounces0;
  let touchedNet = net0;
  let dead = false;
  const R = COURT.ball.radius;

  const speed = Math.hypot(vel.x, vel.y, vel.z);
  const drag = Math.max(0, 1 - PHYSICS.drag * speed * dt);
  vel.x *= drag;
  vel.y = vel.y * drag - PHYSICS.gravity * dt;
  vel.z *= drag;

  const nx = pos.x + vel.x * dt;
  const ny = pos.y + vel.y * dt;
  const nz = pos.z + vel.z * dt;

  // Net: the path crosses the plane z = 0 below the tape.
  if (pos.z * nz < 0) {
    const t = pos.z / (pos.z - nz);
    const hx = pos.x + (nx - pos.x) * t;
    const hy = pos.y + (ny - pos.y) * t;
    const post = COURT.halfWidth + COURT.postOffset;
    if (Math.abs(hx) <= post && hy - R < netHeightAt(hx)) {
      touchedNet = true;
      events.push({ type: "net", x: hx, y: hy });
      const side = Math.sign(pos.z);
      return {
        ball: {
          pos: { x: hx, y: Math.max(R, hy), z: side * (R + 0.01) },
          vel: { x: vel.x * 0.4, y: Math.min(vel.y, 0) * 0.3, z: -vel.z * PHYSICS.netRestitution },
          bounces,
          touchedNet,
          dead: false,
        },
        events,
      };
    }
  }

  pos.x = nx;
  pos.y = ny;
  pos.z = nz;

  // Fence: sides and ends, up to its height; above it the ball flies out.
  if (pos.y < PHYSICS.fenceHeight) {
    if (Math.abs(pos.x) > PHYSICS.fenceHalfWidth) {
      pos.x = Math.sign(pos.x) * PHYSICS.fenceHalfWidth;
      vel.x = -vel.x * PHYSICS.fenceRestitution;
      events.push({ type: "fence", x: pos.x, y: pos.y, z: pos.z });
    }
    if (Math.abs(pos.z) > PHYSICS.fenceHalfLength) {
      pos.z = Math.sign(pos.z) * PHYSICS.fenceHalfLength;
      vel.z = -vel.z * PHYSICS.fenceRestitution;
      events.push({ type: "fence", x: pos.x, y: pos.y, z: pos.z });
    }
  }

  // Floor.
  if (pos.y < R) {
    const impact = -vel.y;
    pos.y = R;
    if (impact > PHYSICS.restSpeed) {
      vel.y = impact * PHYSICS.restitution;
      vel.x *= PHYSICS.friction;
      vel.z *= PHYSICS.friction;
      bounces += 1;
      events.push({ type: "bounce", x: pos.x, z: pos.z, speed: impact });
    } else {
      vel.y = 0;
      const slow = 1 - Math.min(1, 4 * dt);
      vel.x *= slow;
      vel.z *= slow;
      if (Math.hypot(vel.x, vel.z) < 0.1) dead = true;
    }
  }
  return { ball: { pos, vel, bounces, touchedNet, dead }, events };
}

/** Flies a ball with no net or fence along `dir` and returns where it lands and how high it crosses the net. */
function flight(from: Vec3, dir: { x: number; z: number }, vh: number, vy: number): { range: number; netHeight: number } {
  const dt = 1 / 60;
  let x = 0, y = from.y, h = vh, v = vy;
  let netHeight = Infinity;
  const crossAt = dir.z * from.z < 0 ? Math.abs(from.z) / Math.abs(dir.z) : Infinity;
  for (let i = 0; i < 360; i++) {
    const speed = Math.hypot(h, v);
    const drag = Math.max(0, 1 - PHYSICS.drag * speed * dt);
    h *= drag;
    v = v * drag - PHYSICS.gravity * dt;
    const nx = x + h * dt, ny = y + v * dt;
    if (netHeight === Infinity && x < crossAt && nx >= crossAt) netHeight = y + ((ny - y) * (crossAt - x)) / (nx - x);
    if (ny < COURT.ball.radius && v < 0) return { range: x + (h * dt * (y - COURT.ball.radius)) / (y - ny), netHeight };
    x = nx;
    y = ny;
  }
  return { range: x, netHeight };
}

/**
 * Launch velocity that sends the ball from `from` so that it first lands on `target` (y = 0) with
 * a launch speed of about `speed` along the ground, and clears the net if it can: a ball that
 * would hit the tape is slowed into a higher arc. Found by bisection on the vertical speed, with
 * the same drag the ball flies with.
 */
export function aimedVelocity(from: Vec3, target: { x: number; z: number }, speed: number): Vec3 {
  const dx = target.x - from.x, dz = target.z - from.z;
  const dist = Math.hypot(dx, dz) || 1e-6;
  const dir = { x: dx / dist, z: dz / dist };
  let vh = speed;
  let vy = 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    let lo = -5, hi = 30;
    for (let i = 0; i < 22; i++) {
      vy = (lo + hi) / 2;
      if (flight(from, dir, vh, vy).range < dist) lo = vy;
      else hi = vy;
    }
    const { netHeight } = flight(from, dir, vh, vy);
    const crossesNet = from.z * target.z < 0;
    if (!crossesNet || netHeight > netHeightAt(from.x + dir.x * (Math.abs(from.z) / Math.abs(dir.z))) + 0.12) break;
    vh *= 0.88;
  }
  return { x: dir.x * vh, y: vy, z: dir.z * vh };
}
