import type { Vec3, WorldCollision } from "../world/types.ts";

/** "Explore" preset from SPEC.md section 5.3. */
export const EXPLORE = { fov: 55, distance: 4.6, minZoom: 0.55, maxZoom: 4 } as const;

const MIN_PITCH = -0.35;
const MAX_PITCH = 1.35;
const TARGET_HEIGHT = 1.5;
const WALL_MARGIN = 0.25;
/** Half-extents of the extra probes. They cover the near plane (about 0.1 x 0.05 m) with room to spare. */
const PROBE_X = 0.2;
const PROBE_Y = 0.15;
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

  rotate(dx: number, dy: number, sensitivity = 0.0025): void {
    this.yaw += dx * sensitivity;
    this.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.pitch + dy * sensitivity));
  }

  scroll(deltaY: number): void {
    this.zoom = Math.max(EXPLORE.minZoom, Math.min(EXPLORE.maxZoom, this.zoom * Math.exp(deltaY * 0.001)));
  }

  /** Camera position and look target, pulled in when a wall or the ground is in the way. */
  place(feet: Vec3, collision: WorldCollision): { eye: Vec3; target: Vec3 } {
    const target = { x: feet.x, y: feet.y + TARGET_HEIGHT, z: feet.z };
    const back = {
      x: -Math.sin(this.yaw) * Math.cos(this.pitch),
      y: Math.sin(this.pitch),
      z: Math.cos(this.yaw) * Math.cos(this.pitch),
    };
    const wanted = EXPLORE.distance * this.zoom;
    // One ray down the middle plus four around it, so the edges of the view cannot cut into a wall.
    const right = { x: Math.cos(this.yaw), z: Math.sin(this.yaw) };
    let distance = wanted;
    for (const [side, up] of [[0, 0], [PROBE_X, 0], [-PROBE_X, 0], [0, PROBE_Y], [0, -PROBE_Y]] as const) {
      const from = { x: target.x + right.x * side, y: target.y + up, z: target.z + right.z * side };
      const hit = collision.raycast(from, back, wanted + WALL_MARGIN);
      if (hit) distance = Math.min(distance, Math.max(0.05, hit.distance - WALL_MARGIN));
    }
    const eye = { x: target.x + back.x * distance, y: target.y + back.y * distance, z: target.z + back.z * distance };
    eye.y = Math.max(eye.y, collision.terrainHeight(eye.x, eye.z) + GROUND_CLEARANCE);
    return { target, eye };
  }
}
