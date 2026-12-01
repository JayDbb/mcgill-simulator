import type { Bounds } from "../core/coords.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";

export const PLAYER = {
  radius: 0.35,
  height: 1.75,
  walkSpeed: 3.2,
  sprintSpeed: 7,
  jumpSpeed: 5.5,
  gravity: 18,
  /** Largest drop that keeps the feet on the ground while walking downhill. */
  groundSnap: 0.3,
} as const;

export interface MoveIntent {
  /** -1..1, positive is camera-forward. */
  forward: number;
  /** -1..1, positive is camera-right. */
  right: number;
  sprint: boolean;
  jump: boolean;
  /** Radians. 0 faces north (-z); positive turns toward east. */
  cameraYaw: number;
}

export type MoveMode = "ground" | "air";

export interface PlayerState {
  position: Vec3;
  verticalSpeed: number;
  mode: MoveMode;
  /** Same convention as cameraYaw. */
  facing: number;
}

function clampAxis(value: number): number {
  if (value > 1) return 1;
  if (value < -1) return -1;
  return value;
}

export function createPlayer(collision: WorldCollision, x: number, z: number, facing = 0): PlayerState {
  return { position: { x, y: collision.surfaceHeight(x, z), z }, verticalSpeed: 0, mode: "ground", facing };
}

/** One fixed simulation step of the kinematic capsule. Deterministic for equal inputs. */
export function stepPlayer(
  state: PlayerState, intent: MoveIntent, collision: WorldCollision, bounds: Bounds, dt: number,
): PlayerState {
  const forward = clampAxis(intent.forward);
  const right = clampAxis(intent.right);
  const length = Math.hypot(forward, right);
  const scale = length > 1 ? 1 / length : 1;
  const speed = intent.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const sin = Math.sin(intent.cameraYaw);
  const cos = Math.cos(intent.cameraYaw);
  const moveX = (forward * sin + right * cos) * scale * speed * dt;
  const moveZ = (-forward * cos + right * sin) * scale * speed * dt;

  const from = state.position;
  let position = { x: from.x + moveX, y: from.y, z: from.z + moveZ };
  const [hit] = collision.sweepCapsule(from, position, PLAYER.radius, PLAYER.height);
  if (hit) {
    // Slide: keep the part of the remaining motion that does not push into the wall.
    const remainingX = position.x - hit.position.x;
    const remainingZ = position.z - hit.position.z;
    const into = Math.min(0, remainingX * hit.normal.x + remainingZ * hit.normal.z);
    const slid = {
      x: hit.position.x + remainingX - into * hit.normal.x,
      y: from.y,
      z: hit.position.z + remainingZ - into * hit.normal.z,
    };
    const [second] = collision.sweepCapsule(hit.position, slid, PLAYER.radius, PLAYER.height);
    position = second ? second.position : slid;
  }
  position.x = Math.max(bounds.minX, Math.min(bounds.maxX, position.x));
  position.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, position.z));

  let mode = state.mode;
  let verticalSpeed = state.verticalSpeed;
  if (mode === "ground" && intent.jump) {
    mode = "air";
    verticalSpeed = PLAYER.jumpSpeed;
  }
  const ground = collision.surfaceHeight(position.x, position.z, from.y);
  if (mode === "ground") {
    if (from.y - ground <= PLAYER.groundSnap) position.y = ground;
    else mode = "air";
  }
  if (mode === "air") {
    verticalSpeed -= PLAYER.gravity * dt;
    position.y = from.y + verticalSpeed * dt;
    if (position.y <= ground) {
      position.y = ground;
      verticalSpeed = 0;
      mode = "ground";
    }
  }

  const moved = Math.hypot(moveX, moveZ) > 1e-6;
  return { position, verticalSpeed, mode, facing: moved ? Math.atan2(moveX, -moveZ) : state.facing };
}
