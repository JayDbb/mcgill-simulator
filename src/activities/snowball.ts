/**
 * Packing and throwing snowballs. A ball bursts into a soft puff on the ground, walls and props.
 * It also splats softly on people (remote players and ambient walkers) it meets. That is only a puff:
 * there is no aim assist, hurt effect or score, and nobody can be hit.
 * Pure: no DOM or Three.js.
 */
import type { Bounds } from "../core/coords.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";

export const SNOWBALL = {
  radius: 0.09,
  /** Seconds to pack one. */
  packSeconds: 0.7,
  speed: 38,
  gravity: 0.8,
  minSpeedFraction: 0.6,
  maxFlight: 3,
  maxRange: 80,
  convergeDistance: 15,
  /** The camera pitch at rest (orbit EXPLORE_PITCH, checked in tests): a throw at this pitch leaves level. */
  restPitch: 0.25,
  /** How far the camera can tilt the throw from level, radians (about 8 degrees each way). */
  aimRange: 0.14,
  maxInFlight: 6,
  puffSeconds: 0.7,
  maxPuffs: 8,
  /** Height of the throwing hand above the feet. */
  handHeight: 1.45,
  /** The arm winds up this long after the key; the ball leaves the hand at the end of it. */
  windupSeconds: 0.2,
  /** The arm carries on after the release for this long. */
  followSeconds: 0.3,
  /** A key let go sooner than this was a tap: the ball stays packing until the next tap (the old protocol). */
  tapSeconds: 0.25,
  /** A ball is never thrown from less pack time than this: a click gives a small ball at once. */
  minPackSeconds: 0.2,
} as const;

/**
 * 0..1 strength of a ball packed for this long: a click (the minimum pack time) throws a small ball,
 * a full pack (packSeconds) a full one.
 */
export function packPower(packedSeconds: number): number {
  return Math.max(0, Math.min(1, Math.max(packedSeconds, SNOWBALL.minPackSeconds) / SNOWBALL.packSeconds));
}

/** Size of the ball as drawn, for its power: 0.55 for the smallest to 1. */
export function ballScale(power: number): number {
  return 0.55 + 0.45 * power;
}

/** A person a ball can splat on: a vertical cylinder standing on `y`. */
export interface Body {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface Ball {
  position: Vec3;
  velocity: Vec3;
  age: number;
  /** Metres flown so far (the range limit). */
  travelled?: number;
  /** 0..1, how well it was packed: it flies slower and draws smaller when small. */
  power: number;
}

export interface Puff {
  position: Vec3;
  age: number;
}

/** The throw in progress: the aim is fixed when the key goes down, the ball leaves at the end of the windup. */
export interface Swing {
  /** Seconds since the key. */
  age: number;
  yaw: number;
  pitch: number;
  power: number;
}

export interface SnowballState {
  hand: "empty" | "packing" | "ready" | "throwing";
  /** Seconds spent packing, which go on counting while the finished ball is held. */
  packed: number;
  /** True while the player holds the action (mouse, key or button) that packs; letting go throws. */
  held: boolean;
  /** Set from the key until the arm has followed through, even after the ball has left. */
  swing: Swing | null;
  balls: readonly Ball[];
  puffs: readonly Puff[];
}

export function createSnowballs(): SnowballState {
  return { hand: "empty", packed: 0, held: false, swing: null, balls: [], puffs: [] };
}

export function startPacking(state: SnowballState, held = false): SnowballState {
  return state.hand === "empty" ? { ...state, hand: "packing", packed: 0, held, swing: null } : state;
}

/** Starts the throw of the held ball: the arm winds up, and the ball leaves with `stepThrow`. */
export function startThrow(state: SnowballState, cameraYaw: number, cameraPitch: number, power = 1): SnowballState {
  if (state.hand !== "ready" || state.balls.length >= SNOWBALL.maxInFlight) return state;
  return { ...state, hand: "throwing", held: false, swing: { age: 0, yaw: cameraYaw, pitch: cameraPitch, power } };
}

/**
 * The action was let go: throws what is in the hand, packed or not, as strong as it was packed (a click
 * throws a small ball). Does nothing with an empty hand or a full air (too many balls in flight).
 */
export function releaseThrow(state: SnowballState, cameraYaw: number, cameraPitch: number): SnowballState {
  if (state.hand !== "packing" && state.hand !== "ready") return { ...state, held: false };
  return startThrow({ ...state, hand: "ready" }, cameraYaw, cameraPitch, packPower(state.packed));
}

/** Moves the throw on; the ball leaves the hand on the step that ends the windup. */
export function stepThrow(state: SnowballState, feet: Vec3, collision: WorldCollision, dt: number): SnowballState {
  const { swing } = state;
  if (!swing) return state;
  const moved: SnowballState = { ...state, swing: { ...swing, age: swing.age + dt } };
  const out = moved.swing!.age >= SNOWBALL.windupSeconds && moved.hand === "throwing"
    ? throwSnowball({ ...moved, hand: "ready" }, feet, swing.yaw, swing.pitch, collision, swing.power)
    : moved;
  return out.swing!.age >= SNOWBALL.windupSeconds + SNOWBALL.followSeconds ? { ...out, swing: null } : out;
}

/** Where the segment first meets the ground, a wall or a prop, or null. */
function firstHit(from: Vec3, to: Vec3, collision: WorldCollision): Vec3 | null {
  const delta = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const length = Math.hypot(delta.x, delta.y, delta.z);
  if (length === 0) return null;
  const direction = { x: delta.x / length, y: delta.y / length, z: delta.z / length };
  const ray = collision.raycast(from, direction, length);
  // Rays pass through props, so a small capsule sweep finds those.
  const r = SNOWBALL.radius;
  const [sweep] = collision.sweepCapsule(
    { x: from.x, y: from.y - r, z: from.z }, { x: to.x, y: to.y - r, z: to.z }, r, r * 2,
  );
  if (sweep && (!ray || sweep.t * length < ray.distance)) {
    return { x: sweep.position.x, y: sweep.position.y + r, z: sweep.position.z };
  }
  return ray ? ray.point : null;
}

/** Where the segment first enters a body, or null. Sampled finely: a ball moves a quarter metre a step. */
function bodyHit(from: Vec3, to: Vec3, bodies: readonly Body[]): Vec3 | null {
  if (bodies.length === 0) return null;
  const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  const samples = Math.max(1, Math.ceil(length / 0.05));
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t };
    for (const body of bodies) {
      const reach = body.radius + SNOWBALL.radius;
      if (p.y < body.y - SNOWBALL.radius || p.y > body.y + body.height + SNOWBALL.radius) continue;
      if (Math.hypot(p.x - body.x, p.z - body.z) <= reach) return p;
    }
  }
  return null;
}

function addPuff(state: SnowballState, position: Vec3): SnowballState {
  return { ...state, puffs: [...state.puffs, { position, age: 0 }].slice(-SNOWBALL.maxPuffs) };
}

/**
 * The pitch a throw really takes from the camera pitch. The ball leaves nearly level: the camera at rest gives a
 * level throw, and looking up or down tilts it by at most `aimRange`. (A ball aimed exactly where the third-person
 * crosshair points would hit the ground 6 m ahead at the rest pitch; owner decision 2026-12-03.) Server and client use this.
 */
export function aimPitch(cameraPitch: number): number {
  const tilt = Math.max(-SNOWBALL.aimRange, Math.min(SNOWBALL.aimRange, cameraPitch - SNOWBALL.restPitch));
  return Number.isFinite(tilt) ? tilt : 0;
}

/** Velocity of `speed` from `from` toward the point `convergeDistance` along the camera's view from `eye`. */
export function aimVelocity(from: Vec3, eye: Vec3, yaw: number, pitch: number, speed: number): Vec3 {
  const cp = Math.cos(pitch);
  const d = SNOWBALL.convergeDistance;
  const target = { x: eye.x + Math.sin(yaw) * cp * d, y: eye.y - Math.sin(pitch) * d, z: eye.z - Math.cos(yaw) * cp * d };
  const dx = target.x - from.x, dy = target.y - from.y, dz = target.z - from.z;
  const k = speed / Math.hypot(dx, dy, dz);
  return { x: dx * k, y: dy * k, z: dz * k };
}

/** Throws the held ball from beside the walker, the way the camera looks. */
export function throwSnowball(
  state: SnowballState,
  feet: Vec3,
  cameraYaw: number,
  cameraPitch: number,
  collision: WorldCollision,
  power = 1,
): SnowballState {
  if (state.hand !== "ready" || state.balls.length >= SNOWBALL.maxInFlight) return state;
  const forward = { x: Math.sin(cameraYaw), z: -Math.cos(cameraYaw) };
  const chest = { x: feet.x, y: feet.y + SNOWBALL.handHeight, z: feet.z };
  const position = {
    x: chest.x - forward.z * 0.3 + forward.x * 0.3,
    y: chest.y,
    z: chest.z + forward.x * 0.3 + forward.z * 0.3,
  };
  const emptied: SnowballState = { ...state, hand: "empty", packed: 0 };
  // Against a wall, the hand may be on its far side: the ball must not start there.
  const blocked = firstHit(chest, position, collision);
  if (blocked) return addPuff(emptied, blocked);
  // A small ball is slower, but still flat. The line leaves the hand nearly level, tilted a little by the camera (aimPitch).
  const speed = SNOWBALL.speed * (SNOWBALL.minSpeedFraction + (1 - SNOWBALL.minSpeedFraction) * power);
  const velocity = aimVelocity(position, chest, cameraYaw, aimPitch(cameraPitch), speed);
  return { ...emptied, balls: [...state.balls, { position, velocity, age: 0, power }] };
}

export function stepSnowballs(
  state: SnowballState,
  collision: WorldCollision,
  bounds: Bounds,
  dt: number,
  bodies: readonly Body[] = [],
): SnowballState {
  let { hand, packed } = state;
  if (hand === "packing" || hand === "ready") {
    packed = Math.min(packed + dt, SNOWBALL.packSeconds + 10);
    if (hand === "packing" && packed >= SNOWBALL.packSeconds) hand = "ready";
  }
  let next: SnowballState = {
    hand, packed, held: state.held, swing: state.swing, balls: [],
    puffs: state.puffs.map((p) => ({ ...p, age: p.age + dt })).filter((p) => p.age < SNOWBALL.puffSeconds),
  };
  const balls: Ball[] = [];
  for (const ball of state.balls) {
    const velocity = { ...ball.velocity, y: ball.velocity.y - SNOWBALL.gravity * dt };
    const position = {
      x: ball.position.x + velocity.x * dt,
      y: ball.position.y + velocity.y * dt,
      z: ball.position.z + velocity.z * dt,
    };
    const wall = firstHit(ball.position, position, collision);
    const person = bodyHit(ball.position, wall ?? position, bodies);
    const hit = person ?? wall;
    const age = ball.age + dt;
    const travelled = (ball.travelled ?? 0) + Math.hypot(position.x - ball.position.x, position.y - ball.position.y, position.z - ball.position.z);
    const ground = collision.terrainHeight(position.x, position.z);
    if (hit) next = addPuff(next, hit);
    else if (position.y <= ground) next = addPuff(next, { ...position, y: ground });
    else if (
      age < SNOWBALL.maxFlight && travelled < SNOWBALL.maxRange &&
      position.x >= bounds.minX && position.x <= bounds.maxX && position.z >= bounds.minZ && position.z <= bounds.maxZ
    ) balls.push({ position, velocity, age, travelled, power: ball.power });
  }
  return { ...next, balls };
}
