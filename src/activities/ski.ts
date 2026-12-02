/**
 * Winter skiing: downhill on real slopes and cross-country on gentle ground. Kinematic motion of a
 * skier on the terrain, with a velocity vector so that edges can grip: gravity pulls the skier
 * down the fall line, snow friction and drag slow it, and the edges take out sideways sliding
 * (less when braking or washing out in a hard turn). Walls, props, fences, water, cliffs and the
 * edge of the world stop it, and a fast head-on crash is a fall that always ends with the skier on
 * their feet and free to turn away. Pure: no DOM or Three.js.
 */
import type { Bounds } from "../core/coords.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";

export const SKI = {
  /** Wider than the walker, so getting off always has room. */
  radius: 0.45,
  height: 1.8,
  maxSpeed: 18,
  gravity: 9.81,
  /** Rolling resistance on bare ground and on a full cover of snow. */
  frictionBare: 0.14,
  frictionSnow: 0.035,
  /** Air, per metre; a tuck cuts it. */
  drag: 0.0035,
  tuckDrag: 0.5,
  /** The snowplough, metres per second per second. */
  brake: 5.5,
  /** Steering at a standstill and the rate it falls off with speed. */
  shuffleRate: 1.6,
  turnRate: 1.9,
  turnFalloff: 7,
  /** Sideways speed taken out per second by the edges. */
  grip: 9,
  skidGrip: 4.5,
  brakeGrip: 3,
  /** Speed lost per second per unit of steering, in a carve. */
  carve: 0.3,
  /** A tuck steers less. */
  tuckSteer: 0.55,
  /** Speed into an obstacle above which the skier falls instead of stopping softly. */
  crashSpeed: 3.5,
  /** Seconds on the snow and getting up after a fall. */
  fallSeconds: 1.3,
  riseSeconds: 0.6,
  /** Slower than this the skier can simply step out. */
  standSpeed: 2.5,
  /** Kept inside the world's edge. */
  margin: 3,
  /** Distance between the two ground samples that give the slope. */
  length: 1.4,
} as const;

/** Pole pushes for cross-country: the glide gained, the rhythm that earns it, and the stamina. */
export const POLES = {
  boost: 1.15,
  /** Speed above which a push adds less, and the speed it adds nothing. */
  easeFrom: 7,
  easeTo: 10,
  /** Seconds since the last push: closer taps count as one, mashing earns little, this window earns all, later still earns most. */
  quick: 0.3,
  goodFrom: 0.6,
  goodTo: 1.3,
  late: 0.85,
  /** Holding the key pushes by itself at this gap and strength. */
  autoGap: 0.95,
  autoStrength: 0.75,
  /** How long one push keeps adding speed. */
  seconds: 0.25,
  cost: 0.07,
  recover: 0.045,
  rest: 0.12,
  /** Tired poles still push at this fraction: stamina slows the glide, it never stops it. */
  tired: 0.6,
} as const;

export type SkiMode = "downhill" | "crossCountry";
export type SkiBump = "wall" | "edge" | "cliff" | "fall";

export interface SkiIntent {
  /** -1..1, positive steers right. */
  steer: number;
  tuck: boolean;
  brake: boolean;
  /** Any push-off: lets go of a held skier. */
  start: boolean;
  /** A pole tap this step. */
  pole: boolean;
  /** The pole key is held: pushes come by themselves. */
  hold: boolean;
}

export const NO_INTENT: SkiIntent = { steer: 0, tuck: false, brake: false, start: false, pole: false, hold: false };

export interface SkiState {
  mode: SkiMode;
  position: Vec3;
  /** Same convention as the player's facing. */
  yaw: number;
  vx: number;
  vz: number;
  /** Speed over the ground. */
  speed: number;
  /** Nose-up angle of the ground along the skis. */
  pitch: number;
  /** A held skier stays put, on any slope, until they push off. */
  held: boolean;
  tucked: boolean;
  /** How hard the skier is carving, -1..1, for the pose. */
  edge: number;
  /** Seconds left on the snow after a fall; 0 when up. */
  fallen: number;
  falls: number;
  distance: number;
  topSpeed: number;
  /** What stopped it in this step, if anything. */
  bump: SkiBump | null;
  /** Seconds since the last pole push, and which arm pushed it (-1 left, 1 right). */
  poleClock: number;
  poleSide: -1 | 1;
  /** Speed still to be added by the last push. */
  thrust: number;
  /** 0..1, spent by pushes and won back by gliding. */
  stamina: number;
  pushes: number;
  /** How good the last push's rhythm was, 0..1, for the prompt. */
  rhythm: number;
}

function slopeAt(collision: WorldCollision, x: number, z: number): { x: number; z: number } {
  const h = 0.5;
  return {
    x: (collision.terrainHeight(x + h, z) - collision.terrainHeight(x - h, z)) / (2 * h),
    z: (collision.terrainHeight(x, z + h) - collision.terrainHeight(x, z - h)) / (2 * h),
  };
}

function groundPitch(collision: WorldCollision, x: number, z: number, yaw: number): number {
  const dx = Math.sin(yaw) * SKI.length * 0.5;
  const dz = -Math.cos(yaw) * SKI.length * 0.5;
  return Math.atan2(collision.terrainHeight(x + dx, z + dz) - collision.terrainHeight(x - dx, z - dz), SKI.length);
}

export function createSki(collision: WorldCollision, x: number, z: number, yaw: number, mode: SkiMode = "downhill"): SkiState {
  return {
    mode, position: { x, y: collision.surfaceHeight(x, z), z }, yaw, vx: 0, vz: 0, speed: 0,
    pitch: groundPitch(collision, x, z, yaw), held: true, tucked: false, edge: 0, fallen: 0, falls: 0,
    distance: 0, topSpeed: 0, bump: null, poleClock: 10, poleSide: 1, thrust: 0, stamina: 1, pushes: 0, rhythm: 1,
  };
}

/** How much of a push the rhythm earns, from the seconds since the last one. */
export function rhythmQuality(gap: number): number {
  // Taps closer than this are one push: the later ones do nothing, and cost nothing.
  if (gap < POLES.quick) return 0;
  if (gap < POLES.goodFrom) return 0.15 + 0.85 * ((gap - POLES.quick) / (POLES.goodFrom - POLES.quick));
  return gap <= POLES.goodTo ? 1 : POLES.late;
}

/** Acceleration along the heading on a slope of angle `pitch` (negative going down), before drag. */
export function glideAcceleration(pitch: number, friction: number): number {
  return -SKI.gravity * Math.sin(pitch) - friction * SKI.gravity * Math.cos(pitch);
}

const outside = (x: number, z: number, b: Bounds): boolean =>
  x < b.minX + SKI.margin || x > b.maxX - SKI.margin || z < b.minZ + SKI.margin || z > b.maxZ - SKI.margin;

export function stepSki(
  state: SkiState,
  intent: SkiIntent,
  collision: WorldCollision,
  bounds: Bounds,
  dt: number,
  /** 0 bare ground to 1 full cover. */
  snow = 1,
): SkiState {
  const from = state.position;
  const poleClock = state.poleClock + dt;
  // On the snow after a fall: nothing but waiting, then getting up facing away from what was hit.
  if (state.fallen > 0) {
    const fallen = Math.max(0, state.fallen - dt);
    return {
      ...state, fallen, vx: 0, vz: 0, speed: 0, held: true, tucked: false, edge: 0, bump: null, thrust: 0, poleClock,
      stamina: Math.min(1, state.stamina + POLES.rest * dt),
      position: { ...from, y: collision.surfaceHeight(from.x, from.z, from.y) },
    };
  }

  const steer = Math.max(-1, Math.min(1, intent.steer));
  let { vx, vz, held, stamina, thrust, poleSide, rhythm, pushes } = state;
  let pushed = false;
  if (held && (intent.start || intent.pole || intent.hold)) held = false;
  if (intent.brake && state.speed < 0.05) held = true;

  // A pole push, tapped or from holding the key, adds a little speed over a quarter second.
  let strength = 0;
  if (!held && intent.pole) strength = 1;
  else if (!held && intent.hold && poleClock >= POLES.autoGap) strength = POLES.autoStrength;
  const quality = rhythmQuality(poleClock);
  if (strength > 0 && quality > 0 && !intent.brake) {
    const fresh = POLES.tired + (1 - POLES.tired) * stamina;
    const easing = Math.max(0, Math.min(1, 1 - (state.speed - POLES.easeFrom) / (POLES.easeTo - POLES.easeFrom)));
    thrust += POLES.boost * quality * fresh * strength * easing;
    stamina = Math.max(0, stamina - POLES.cost * quality);
    poleSide = (poleSide === 1 ? -1 : 1);
    rhythm = quality;
    pushes++;
    pushed = true;
  }
  stamina = Math.min(1, stamina + (poleClock > 1.5 ? POLES.rest : POLES.recover) * dt);

  const tucked = intent.tuck && !intent.brake && !held;
  const speedNow = Math.hypot(vx, vz);
  // Steering: free at a standstill, slower when fast or tucked.
  const rate = speedNow < 0.5 ? SKI.shuffleRate : (SKI.turnRate / (1 + speedNow / SKI.turnFalloff)) * (tucked ? SKI.tuckSteer : 1);
  const yaw = state.yaw + steer * rate * dt;
  const fx = Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = Math.sin(yaw);
  const pitch = groundPitch(collision, from.x, from.z, yaw);

  let speed: number;
  if (held) {
    vx = 0;
    vz = 0;
    speed = 0;
  } else {
    const grade = slopeAt(collision, from.x, from.z);
    const norm = 1 + grade.x * grade.x + grade.z * grade.z;
    vx -= (SKI.gravity * grade.x / norm) * dt;
    vz -= (SKI.gravity * grade.z / norm) * dt;
    const friction = SKI.frictionBare + (SKI.frictionSnow - SKI.frictionBare) * Math.max(0, Math.min(1, snow));
    // Split into along and across the skis.
    let along = vx * fx + vz * fz;
    let across = vx * rx + vz * rz;
    const spent = Math.min(thrust, thrust * Math.min(1, dt / POLES.seconds));
    thrust -= spent;
    along += spent;
    // Skis do not slide backwards: the edges and the wax hold.
    along = Math.max(0, along);
    along -= (friction * SKI.gravity + SKI.drag * (tucked ? SKI.tuckDrag : 1) * along * along) * dt;
    along -= SKI.carve * Math.abs(steer) * along * dt;
    if (intent.brake) along -= SKI.brake * dt;
    const washout = Math.abs(steer) > 0.8 && along > 8;
    const grip = intent.brake ? SKI.brakeGrip : washout ? SKI.skidGrip : SKI.grip;
    across *= Math.exp(-grip * dt);
    along = Math.max(0, Math.min(SKI.maxSpeed, along));
    vx = fx * along + rx * across;
    vz = fz * along + rz * across;
    speed = Math.hypot(vx, vz);
    if (speed < 0.05 && !pushed && thrust <= 0) {
      // Out of slope or braked: it stays where it is.
      const a = Math.hypot(grade.x, grade.z) * SKI.gravity / norm;
      if (a <= friction * SKI.gravity || intent.brake) {
        vx = 0;
        vz = 0;
        speed = 0;
        held = true;
      }
    }
  }

  let x = from.x + vx * dt;
  let z = from.z + vz * dt;
  let bump: SkiBump | null = null;
  let fallen = 0;
  let outYaw = yaw;
  if (speed > 0) {
    const [hit] = collision.sweepCapsule(from, { x, y: from.y, z }, SKI.radius, SKI.height);
    if (hit) {
      x = hit.position.x;
      z = hit.position.z;
      const into = Math.max(0, -(vx * hit.normal.x + vz * hit.normal.z));
      if (into > SKI.crashSpeed) {
        // A fall: on the snow for a moment, then up and facing away from the obstacle.
        fallen = SKI.fallSeconds + SKI.riseSeconds;
        bump = "fall";
        outYaw = Math.atan2(hit.normal.x, -hit.normal.z);
        vx = vz = speed = 0;
        held = true;
      } else {
        // A glancing touch keeps the speed along the obstacle; a soft head-on one takes it.
        const keep = Math.max(0, 1 - (into / Math.max(speed, 0.01)) * 1.4);
        vx *= keep;
        vz *= keep;
        speed *= keep;
        if (speed < 0.5) {
          vx = vz = speed = 0;
          held = true;
          bump = "wall";
        }
      }
    }
    const edge = outside(x, z, bounds);
    const steep = !edge && collision.steepUphill?.(x, z);
    const wet = !edge && !steep && collision.waterAt(x, z) !== null;
    if (edge || steep || wet) {
      x = from.x;
      z = from.z;
      const fast = speed > SKI.crashSpeed * 1.4;
      vx = vz = speed = 0;
      held = true;
      bump = fast ? "fall" : edge ? "edge" : "cliff";
      if (fast) fallen = SKI.fallSeconds + SKI.riseSeconds;
    }
  }
  const moved = Math.hypot(x - from.x, z - from.z);
  return {
    ...state,
    position: { x, y: collision.surfaceHeight(x, z, from.y), z },
    yaw: outYaw, vx, vz, speed, pitch, held, tucked, fallen,
    falls: state.falls + (fallen > 0 ? 1 : 0),
    edge: speed > 0.5 ? Math.max(-1, Math.min(1, steer * Math.min(1, speed / 6))) : 0,
    distance: state.distance + moved,
    topSpeed: Math.max(state.topSpeed, speed),
    bump, thrust, stamina, poleSide, rhythm, pushes,
    poleClock: pushed ? 0 : poleClock,
  };
}
