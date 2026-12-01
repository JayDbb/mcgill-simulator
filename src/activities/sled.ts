/**
 * Winter sledding: kinematic motion of a small sled on the terrain. Speed comes from the slope
 * under the runners; walls, props, cliffs and the edge of the world stop it. Pure: no DOM or Three.js.
 */
import type { Bounds } from "../core/coords.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";

export const SLED = {
  /** Wider than the walker, so getting off always has room. */
  radius: 0.5,
  height: 1,
  /** Distance between the two ground samples that give the slope. */
  length: 1.2,
  maxSpeed: 10,
  gravity: 9.81,
  friction: 0.045,
  /** Air and loose snow, per metre. */
  drag: 0.006,
  brake: 6,
  /** Kicking along with the feet, which works only at a crawl. */
  push: 2.6,
  pushLimit: 2.8,
  turnRate: 1.5,
  /** Slower than this the rider can simply stand up. */
  standSpeed: 2.5,
  /** Kept inside the world's edge. */
  margin: 3,
} as const;

export interface SledIntent {
  /** -1..1, positive steers right. */
  steer: number;
  push: boolean;
  brake: boolean;
}

export type SledBump = "wall" | "edge" | "cliff";

export interface SledState {
  position: Vec3;
  /** Same convention as the player's facing. */
  yaw: number;
  speed: number;
  /** Nose-up angle of the ground under the sled. */
  pitch: number;
  /** A held sled stays put, on any slope, until pushed. */
  held: boolean;
  distance: number;
  topSpeed: number;
  /** What stopped it in this step, if anything. */
  bump: SledBump | null;
}

function groundPitch(collision: WorldCollision, x: number, z: number, yaw: number): number {
  const dx = Math.sin(yaw) * SLED.length * 0.5;
  const dz = -Math.cos(yaw) * SLED.length * 0.5;
  return Math.atan2(collision.terrainHeight(x + dx, z + dz) - collision.terrainHeight(x - dx, z - dz), SLED.length);
}

export function createSled(collision: WorldCollision, x: number, z: number, yaw: number): SledState {
  return {
    position: { x, y: collision.surfaceHeight(x, z), z },
    yaw, speed: 0, pitch: groundPitch(collision, x, z, yaw), held: true, distance: 0, topSpeed: 0, bump: null,
  };
}

/** Acceleration along the heading while sliding forward. Positive speeds up. */
export function slideAcceleration(pitch: number, speed: number): number {
  return -SLED.gravity * Math.sin(pitch) - SLED.friction * SLED.gravity * Math.cos(pitch) - SLED.drag * speed * speed;
}

export function stepSled(
  state: SledState,
  intent: SledIntent,
  collision: WorldCollision,
  bounds: Bounds,
  dt: number,
): SledState {
  const steer = Math.max(-1, Math.min(1, intent.steer));
  // A stopped sled can still be shuffled round to face away from an obstacle.
  const authority = state.speed < 0.3 ? 0.8 : Math.min(1, 0.45 + state.speed / 6) * (state.speed > 7 ? 0.8 : 1);
  const yaw = state.yaw + steer * SLED.turnRate * authority * dt;
  const pitch = groundPitch(collision, state.position.x, state.position.z, yaw);
  let held = state.held && !intent.push;
  let speed = state.speed;
  if (held) speed = 0;
  else {
    let acceleration = slideAcceleration(pitch, speed);
    // Carving sideways scrubs off a little speed.
    acceleration -= Math.abs(steer) * 0.06 * speed;
    if (intent.push && !intent.brake && speed < SLED.pushLimit) acceleration += SLED.push;
    if (intent.brake) acceleration -= SLED.brake;
    speed = Math.min(SLED.maxSpeed, speed + acceleration * dt);
    if (speed <= 0) {
      // Braked, or ran out of slope: it stays where it is instead of sliding back.
      speed = 0;
      held = true;
    }
  }

  const from = state.position;
  let x = from.x + Math.sin(yaw) * speed * dt;
  let z = from.z - Math.cos(yaw) * speed * dt;
  let bump: SledBump | null = null;
  if (speed > 0) {
    const [hit] = collision.sweepCapsule(from, { x, y: from.y, z }, SLED.radius, SLED.height);
    if (hit) {
      x = hit.position.x;
      z = hit.position.z;
      // A glancing touch keeps the speed along the obstacle; head on, the soft snow takes it all.
      const into = Math.max(0, -(Math.sin(yaw) * hit.normal.x - Math.cos(yaw) * hit.normal.z));
      speed *= Math.max(0, 1 - into * 1.4);
      if (speed < 0.5) {
        speed = 0;
        held = true;
        bump = "wall";
      }
    }
    const outside = x < bounds.minX + SLED.margin || x > bounds.maxX - SLED.margin ||
      z < bounds.minZ + SLED.margin || z > bounds.maxZ - SLED.margin;
    if (outside || collision.steepUphill?.(x, z)) {
      x = from.x;
      z = from.z;
      speed = 0;
      held = true;
      bump = outside ? "edge" : "cliff";
    }
  }
  return {
    position: { x, y: collision.surfaceHeight(x, z, from.y), z },
    yaw, speed, pitch, held,
    distance: state.distance + Math.hypot(x - from.x, z - from.z),
    topSpeed: Math.max(state.topSpeed, speed),
    bump,
  };
}
