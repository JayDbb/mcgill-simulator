import type { Vec3, WorldCollision } from "../world/types.ts";
import { BASE_SENSITIVITY } from "./sensitivity.ts";

export type ViewPresetId = "explore" | "cinematic" | "poster" | "ultrawide";

export interface ViewPreset {
  id: ViewPresetId;
  /** Vertical FOV in degrees when set; Ultrawide derives this from horizontal FOV. */
  fovVertical?: number;
  /** Horizontal FOV in degrees (Ultrawide). */
  fovHorizontal?: number;
  distance: number;
  minZoom: number;
  maxZoom: number;
  near: number;
}

/** Presets from SPEC.md §5.3 (FEAT-203.1). */
export const VIEW_PRESETS: readonly ViewPreset[] = [
  { id: "explore", fovVertical: 55, distance: 4.6, minZoom: 0.55, maxZoom: 4, near: 0.1 },
  { id: "cinematic", fovVertical: 30, distance: 9, minZoom: 0.55, maxZoom: 4, near: 0.1 },
  { id: "poster", fovVertical: 13, distance: 21, minZoom: 0.55, maxZoom: 4, near: 0.15 },
  { id: "ultrawide", fovHorizontal: 100, distance: 5.2, minZoom: 0.55, maxZoom: 4, near: 0.1 },
] as const;

/** "Explore" preset from SPEC.md section 5.3 (compat export). */
export const EXPLORE = {
  fov: 55,
  distance: 4.6,
  minZoom: 0.55,
  maxZoom: 4,
  near: 0.1,
} as const;

const MIN_PITCH = -0.35;
const MAX_PITCH = 1.35;
const TARGET_HEIGHT = 1.5;
const WALL_MARGIN = 0.25;
const MIN_PROBE_X = 0.2;
const MIN_PROBE_Y = 0.15;
const GROUND_CLEARANCE = 0.15;
const FIRST_PERSON_FORWARD = 0.12;
export const EXPLORE_PITCH = 0.25;

function clearDistance(
  collision: WorldCollision,
  target: Vec3,
  back: Vec3,
  right: Pick<Vec3, "x" | "z">,
  up: Vec3,
  probes: readonly (readonly [number, number])[],
  wanted: number,
): number {
  let distance = wanted;
  for (const [side, height] of probes) {
    const from = {
      x: target.x + right.x * side + up.x * height,
      y: target.y + up.y * height,
      z: target.z + right.z * side + up.z * height,
    };
    const hit = collision.raycast(from, back, wanted + WALL_MARGIN);
    if (hit) distance = Math.min(distance, Math.max(0.05, hit.distance - WALL_MARGIN));
  }
  return distance;
}

/** Vertical FOV degrees for a preset at the given aspect (width/height). */
export function presetFovVertical(preset: ViewPreset, aspect: number): number {
  if (preset.fovVertical !== undefined) return preset.fovVertical;
  const h = ((preset.fovHorizontal ?? 100) * Math.PI) / 180;
  const v = 2 * Math.atan(Math.tan(h / 2) / Math.max(0.2, aspect));
  return (v * 180) / Math.PI;
}

export class OrbitCamera {
  /** Same convention as MoveIntent.cameraYaw. */
  yaw: number;
  /** Radians above the horizon. */
  pitch = EXPLORE_PITCH;
  zoom = 1;
  /** Flight (FEAT-223) pulls the camera back and widens the view with speed; 1 and 1 otherwise. The wheel's `zoom` is kept apart. */
  extraZoom = 1;
  fovScale = 1;
  /** Radians the view rolls with a flying bank; 0 otherwise. Applied by the caller after `lookAt`. */
  roll = 0;
  /** Index into VIEW_PRESETS. */
  presetIndex = 0;
  firstPerson = false;

  constructor(yaw = 0) {
    this.yaw = yaw;
  }

  reset(yaw: number): void {
    this.setPreset("explore");
    this.yaw = yaw;
    this.pitch = EXPLORE_PITCH;
    this.firstPerson = false;
  }

  preset(): ViewPreset {
    return VIEW_PRESETS[this.presetIndex] ?? VIEW_PRESETS[0]!;
  }

  /** F cycles Explore → Cinematic → Poster → Ultrawide. */
  cyclePreset(): ViewPreset {
    this.presetIndex = (this.presetIndex + 1) % VIEW_PRESETS.length;
    this.zoom = 1;
    return this.preset();
  }

  setPreset(id: ViewPresetId): ViewPreset {
    const index = VIEW_PRESETS.findIndex((p) => p.id === id);
    if (index >= 0) {
      this.presetIndex = index;
      this.zoom = 1;
    }
    return this.preset();
  }

  toggleFirstPerson(): boolean {
    this.firstPerson = !this.firstPerson;
    return this.firstPerson;
  }

  rotate(dx: number, dy: number, sensitivity = BASE_SENSITIVITY): void {
    this.yaw += dx * sensitivity;
    this.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.pitch + dy * sensitivity));
  }

  scroll(deltaY: number): void {
    const preset = this.preset();
    this.zoom = Math.max(preset.minZoom, Math.min(preset.maxZoom, this.zoom * Math.exp(deltaY * 0.001)));
  }

  fov(aspect: number): number {
    return presetFovVertical(this.preset(), aspect) * this.fovScale;
  }

  /** Camera position and look target, pulled in when a wall or the ground is in the way. */
  place(feet: Vec3, collision: WorldCollision, aspect = 1): { eye: Vec3; target: Vec3 } {
    const target = { x: feet.x, y: feet.y + TARGET_HEIGHT, z: feet.z };
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);
    const sinPitch = Math.sin(this.pitch);
    const cosPitch = Math.cos(this.pitch);
    const forward = { x: sinYaw * cosPitch, y: -sinPitch, z: -cosYaw * cosPitch };
    const back = { x: -sinYaw * cosPitch, y: sinPitch, z: cosYaw * cosPitch };
    const right = { x: cosYaw, z: sinYaw };
    const up = { x: sinYaw * sinPitch, y: cosPitch, z: -cosYaw * sinPitch };

    if (this.firstPerson) {
      const eye = {
        x: feet.x + forward.x * FIRST_PERSON_FORWARD,
        y: feet.y + TARGET_HEIGHT,
        z: feet.z + forward.z * FIRST_PERSON_FORWARD,
      };
      const look = {
        x: eye.x + forward.x,
        y: eye.y + forward.y,
        z: eye.z + forward.z,
      };
      eye.y = Math.max(eye.y, collision.terrainHeight(eye.x, eye.z) + GROUND_CLEARANCE);
      return { eye, target: look };
    }

    const preset = this.preset();
    const fov = presetFovVertical(preset, aspect);
    const nearHalfHeight = preset.near * Math.tan((fov * Math.PI) / 360);
    const nearHalfWidth = nearHalfHeight * aspect;
    const probes = [
      [0, 0], [-MIN_PROBE_X, 0], [MIN_PROBE_X, 0], [0, -MIN_PROBE_Y], [0, MIN_PROBE_Y],
      [-nearHalfWidth, -nearHalfHeight], [-nearHalfWidth, nearHalfHeight],
      [nearHalfWidth, -nearHalfHeight], [nearHalfWidth, nearHalfHeight],
    ] as const;
    const wanted = preset.distance * this.zoom * this.extraZoom;
    const distance = clearDistance(collision, target, back, right, up, probes, wanted);
    const eye = {
      x: target.x + back.x * distance,
      y: target.y + back.y * distance,
      z: target.z + back.z * distance,
    };
    eye.y = Math.max(eye.y, collision.terrainHeight(eye.x, eye.z) + GROUND_CLEARANCE);
      return { eye, target: look };
    }

    const preset = this.preset();
    const fov = presetFovVertical(preset, aspect);
    const nearHalfHeight = preset.near * Math.tan((fov * Math.PI) / 360);
    const nearHalfWidth = nearHalfHeight * aspect;
    const probes = [
      [0, 0], [-MIN_PROBE_X, 0], [MIN_PROBE_X, 0], [0, -MIN_PROBE_Y], [0, MIN_PROBE_Y],
      [-nearHalfWidth, -nearHalfHeight], [-nearHalfWidth, nearHalfHeight],
      [nearHalfWidth, -nearHalfHeight], [nearHalfWidth, nearHalfHeight],
    ] as const;
    const wanted = preset.distance * this.zoom * this.extraZoom;
    const distance = clearDistance(collision, target, back, right, up, probes, wanted);
    const lateral = SHOULDER_OFFSET * this.shoulder;
    // Keep eye–target distance equal to the preset by shortening the back axis.
    const along = Math.sqrt(Math.max(0.05 ** 2, distance * distance - lateral * lateral));
    let eye = {
      x: target.x + back.x * along + right.x * lateral,
      y: target.y + back.y * along,
      z: target.z + back.z * along + right.z * lateral,
    };
    if (lateral !== 0) {
      // The shifted eye points back at the player, rotating the near plane with it.
      const toEye = { x: eye.x - target.x, y: eye.y - target.y, z: eye.z - target.z };
      const span = Math.hypot(toEye.x, toEye.y, toEye.z);
      const dir = { x: toEye.x / span, y: toEye.y / span, z: toEye.z / span };
      const horizontal = Math.hypot(dir.x, dir.z);
      const viewRight = { x: dir.z / horizontal, z: -dir.x / horizontal };
      const viewUp = { x: dir.y * viewRight.z, y: horizontal, z: -dir.y * viewRight.x };
      const pulled = clearDistance(collision, target, dir, viewRight, viewUp, probes, span);
      eye = {
        x: target.x + dir.x * pulled,
        y: target.y + dir.y * pulled,
        z: target.z + dir.z * pulled,
      };
    }
    eye.y = Math.max(eye.y, collision.terrainHeight(eye.x, eye.z) + GROUND_CLEARANCE);
    return { target, eye };
  }
}
