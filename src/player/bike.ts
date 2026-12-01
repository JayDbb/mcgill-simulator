import type { Bounds } from "../core/coords.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";

export const BIKE = {
  /** Distance between front and rear contact points (metres). */
  wheelBase: 1.1,
  /** Horizontal collision radius for the frame sweep. */
  radius: 0.4,
  height: 1.1,
  maxSpeed: 11,
  driveAccel: 5,
  brakeAccel: 9,
  drag: 1.2,
  hopSpeed: 4.5,
  gravity: 18,
  groundSnap: 0.35,
  maxSteer: 0.7,
  /** yaw rate scale: steer * speed / wheelBase (bicycle model). */
  steerResponsiveness: 1,
  maxRoll: 0.45,
} as const;

export interface BikeIntent {
  /** -1..1, positive throttle, negative brake/reverse. */
  drive: number;
  /** -1..1, positive steers right (toward +yaw). */
  steer: number;
  hop: boolean;
}

export interface BikeState {
  /** Frame origin near the rear contact, feet/ground reference. */
  position: Vec3;
  yaw: number;
  speed: number;
  pitch: number;
  roll: number;
  verticalSpeed: number;
  mode: "ground" | "air";
  frontY: number;
  rearY: number;
  /** True when either wheel contact is in water (FEAT-202.3). */
  inWater: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function wheelPoints(x: number, z: number, yaw: number): { front: { x: number; z: number }; rear: { x: number; z: number } } {
  const half = BIKE.wheelBase * 0.5;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return {
    front: { x: x + sin * half, z: z - cos * half },
    rear: { x: x - sin * half, z: z + cos * half },
  };
}

export function createBike(collision: WorldCollision, x: number, z: number, yaw = 0): BikeState {
  const wheels = wheelPoints(x, z, yaw);
  const frontY = collision.surfaceHeight(wheels.front.x, wheels.front.z);
  const rearY = collision.surfaceHeight(wheels.rear.x, wheels.rear.z);
  return {
    position: { x, y: rearY, z },
    yaw,
    speed: 0,
    pitch: Math.atan2(frontY - rearY, BIKE.wheelBase),
    roll: 0,
    verticalSpeed: 0,
    mode: "ground",
    frontY,
    rearY,
    inWater: Boolean(collision.waterAt(wheels.front.x, wheels.front.z) || collision.waterAt(wheels.rear.x, wheels.rear.z)),
  };
}

/** One fixed step of kinematic two-contact bike motion. */
export function stepBike(
  state: BikeState,
  intent: BikeIntent,
  collision: WorldCollision,
  bounds: Bounds,
  dt: number,
): BikeState {
  const drive = clamp(intent.drive, -1, 1);
  const steer = clamp(intent.steer, -1, 1) * BIKE.maxSteer;
  let speed = state.speed;
  if (drive > 0) speed += drive * BIKE.driveAccel * dt;
  else if (drive < 0) speed += drive * BIKE.brakeAccel * dt;
  else {
    const drag = Math.min(Math.abs(speed), BIKE.drag * dt);
    speed -= Math.sign(speed) * drag;
  }
  speed = clamp(speed, -BIKE.maxSpeed * 0.35, BIKE.maxSpeed);

  let yaw = state.yaw;
  if (state.mode === "ground" && Math.abs(speed) > 0.05) {
    yaw += (steer * speed / BIKE.wheelBase) * BIKE.steerResponsiveness * dt;
  }

  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const from = { x: state.position.x, y: state.position.y, z: state.position.z };
  let x = from.x + sin * speed * dt;
  let z = from.z - cos * speed * dt;
  const [hit] = collision.sweepCapsule(from, { x, y: from.y, z }, BIKE.radius, BIKE.height);
  if (hit) {
    x = hit.position.x;
    z = hit.position.z;
    // Kill the speed component into the wall.
    const into = Math.min(0, sin * hit.normal.x + -cos * hit.normal.z);
    speed *= 1 + into;
  }
  x = clamp(x, bounds.minX, bounds.maxX);
  z = clamp(z, bounds.minZ, bounds.maxZ);

  const wheels = wheelPoints(x, z, yaw);
  const frontY = collision.surfaceHeight(wheels.front.x, wheels.front.z, state.frontY);
  const rearY = collision.surfaceHeight(wheels.rear.x, wheels.rear.z, state.rearY);
  const pitch = Math.atan2(frontY - rearY, BIKE.wheelBase);
  const inWater = Boolean(
    collision.waterAt(wheels.front.x, wheels.front.z) || collision.waterAt(wheels.rear.x, wheels.rear.z),
  );
  // Lean into the turn; fade when nearly stopped.
  const roll = clamp(-steer * Math.min(1, Math.abs(speed) / 6), -BIKE.maxRoll, BIKE.maxRoll);
  // Water kills drive and bleeds speed (dismount/prompt is higher-level).
  if (inWater) speed *= Math.max(0, 1 - 3 * dt);

  let mode = state.mode;
  let verticalSpeed = state.verticalSpeed;
  let y = state.position.y;

  if (mode === "ground" && intent.hop) {
    mode = "air";
    verticalSpeed = BIKE.hopSpeed;
  }

  const support = (frontY + rearY) * 0.5;
  if (mode === "ground") {
    if (y - support <= BIKE.groundSnap) y = rearY;
    else mode = "air";
  }
  if (mode === "air") {
    verticalSpeed -= BIKE.gravity * dt;
    y = state.position.y + verticalSpeed * dt;
    if (y <= rearY) {
      y = rearY;
      verticalSpeed = 0;
      mode = "ground";
      speed *= 0.85;
    }
  }

  return {
    position: { x, y, z },
    yaw,
    speed,
    pitch,
    roll: mode === "ground" ? roll : state.roll * 0.9,
    verticalSpeed,
    mode,
    frontY,
    rearY,
    inWater,
  };
}
