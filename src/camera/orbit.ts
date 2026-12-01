import type { Vec3, WorldCollision } from "../world/types.ts";
import { BASE_SENSITIVITY } from "./sensitivity.ts";

/** "Explore" preset from SPEC.md section 5.3. */
export const EXPLORE = { fov: 55, distance: 4.6, minZoom: 0.55, maxZoom: 4, near: 0.1 } as const;

const MIN_PITCH = -0.35;
const MAX_PITCH = 1.35;
const TARGET_HEIGHT = 1.5;
const WALL_MARGIN = 0.25;
const MIN_PROBE_X = 0.2;
const MIN_PROBE_Y = 0.15;
const GROUND_CLEARANCE = 0.15;

export class OrbitCamera {
  /** Same convention as MoveIntent.cameraYaw. */
  yaw: number;
  /** Radians above the horizon. */
  pitch = 0.25;
  zoom = 1;

  constructor(yaw = 0) {
    this.yaw = yaw;
  }

  rotate(dx: number, dy: number, sensitivity = BASE_SENSITIVITY): void {
    this.yaw += dx * sensitivity;
    this.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.pitch + dy * sensitivity));
  }

  scroll(deltaY: number): void {
    this.zoom = Math.max(EXPLORE.minZoom, Math.min(EXPLORE.maxZoom, this.zoom * Math.exp(deltaY * 0.001)));
  }

  /** Camera position and look target, pulled in when a wall or the ground is in the way. */
  place(feet: Vec3, collision: WorldCollision, aspect = 1): { eye: Vec3; target: Vec3 } {
    const target = { x: feet.x, y: feet.y + TARGET_HEIGHT, z: feet.z };
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);
    const sinPitch = Math.sin(this.pitch);
    const cosPitch = Math.cos(this.pitch);
    const back = { x: -sinYaw * cosPitch, y: sinPitch, z: cosYaw * cosPitch };
    const right = { x: cosYaw, z: sinYaw };
    const up = { x: sinYaw * sinPitch, y: cosPitch, z: -cosYaw * sinPitch };
    const nearHalfHeight = EXPLORE.near * Math.tan(EXPLORE.fov * Math.PI / 360);
    const nearHalfWidth = nearHalfHeight * aspect;
    const probes = [
      [0, 0], [-MIN_PROBE_X, 0], [MIN_PROBE_X, 0], [0, -MIN_PROBE_Y], [0, MIN_PROBE_Y],
      [-nearHalfWidth, -nearHalfHeight], [-nearHalfWidth, nearHalfHeight],
      [nearHalfWidth, -nearHalfHeight], [nearHalfWidth, nearHalfHeight],
    ] as const;
    const wanted = EXPLORE.distance * this.zoom;
    let distance = wanted;
    // Include the four corners of the near plane even when the camera tilts.
    for (const [side, height] of probes) {
      const from = {
        x: target.x + right.x * side + up.x * height,
        y: target.y + up.y * height,
        z: target.z + right.z * side + up.z * height,
      };
      const hit = collision.raycast(from, back, wanted + WALL_MARGIN);
      if (hit) distance = Math.min(distance, Math.max(0.05, hit.distance - WALL_MARGIN));
    }
    const eye = { x: target.x + back.x * distance, y: target.y + back.y * distance, z: target.z + back.z * distance };
    eye.y = Math.max(eye.y, collision.terrainHeight(eye.x, eye.z) + GROUND_CLEARANCE);
    return { target, eye };
  }
}
