/**
 * The photo mode camera: an orbit around the frozen player that can go higher, lower and further
 * than the game camera, but never through a wall, a ceiling or the ground. It places the eye with
 * the game camera's own wall and ground clearance (`OrbitCamera.place`), and only moves the point
 * it looks at, which it keeps out of ceilings.
 */
import { OrbitCamera } from "../camera/orbit.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";

export const PHOTO = {
  /** Radians above the horizon: a little below it, to look up at a roof, to nearly straight down. */
  minPitch: -0.2,
  maxPitch: 1.45,
  /** Multiples of the Explore distance (4.6 m): about 1.6 m to 16 m. */
  minZoom: 0.35,
  maxZoom: 3.5,
  /** Metres the point looked at is moved from the player's head height. */
  minHeight: -1,
  maxHeight: 4.5,
  /** The head, from the feet: where `OrbitCamera.place` aims, and where a ceiling is looked for. */
  head: 1.5,
  /** Room kept between the point looked at and a ceiling. */
  ceilingMargin: 0.35,
} as const;

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export class PhotoCamera {
  private readonly orbit = new OrbitCamera();
  /** Metres above (or below) the player's head that the camera looks at. */
  height = 0;

  get yaw(): number {
    return this.orbit.yaw;
  }

  get pitch(): number {
    return this.orbit.pitch;
  }

  get zoom(): number {
    return this.orbit.zoom;
  }

  /** Starts from the game camera's view, so entering does not jump. */
  start(from: Pick<OrbitCamera, "yaw" | "pitch" | "zoom">): void {
    this.orbit.setPreset("explore");
    this.orbit.shoulder = 0;
    this.orbit.firstPerson = false;
    this.orbit.yaw = from.yaw;
    this.orbit.pitch = clamp(from.pitch, PHOTO.minPitch, PHOTO.maxPitch);
    this.orbit.zoom = clamp(from.zoom, PHOTO.minZoom, PHOTO.maxZoom);
    this.height = 0;
  }

  /** Radians; a drag or a key. */
  turn(dYaw: number, dPitch: number): void {
    this.orbit.yaw += dYaw;
    this.orbit.pitch = clamp(this.orbit.pitch + dPitch, PHOTO.minPitch, PHOTO.maxPitch);
  }

  setYaw(yaw: number): void {
    this.orbit.yaw = yaw;
  }

  setPitch(pitch: number): void {
    this.orbit.pitch = clamp(pitch, PHOTO.minPitch, PHOTO.maxPitch);
  }

  setHeight(height: number): void {
    this.height = clamp(height, PHOTO.minHeight, PHOTO.maxHeight);
  }

  /** `factor` above 1 moves the camera away. */
  zoomBy(factor: number): void {
    this.orbit.zoom = clamp(this.orbit.zoom * factor, PHOTO.minZoom, PHOTO.maxZoom);
  }

  setZoom(zoom: number): void {
    this.orbit.zoom = clamp(zoom, PHOTO.minZoom, PHOTO.maxZoom);
  }

  fov(aspect: number): number {
    return this.orbit.fov(aspect);
  }

  /** How far above the head the camera can look at: stops short of a ceiling over the player. */
  reachableHeight(feet: Vec3, collision: WorldCollision): number {
    if (this.height <= 0) return this.height;
    const hit = collision.raycast({ x: feet.x, y: feet.y + PHOTO.head, z: feet.z }, { x: 0, y: 1, z: 0 }, this.height + PHOTO.ceilingMargin);
    return hit ? Math.max(0, Math.min(this.height, hit.distance - PHOTO.ceilingMargin)) : this.height;
  }

  /** The eye and the point looked at, pulled in from walls, ceilings and the ground. */
  place(feet: Vec3, collision: WorldCollision, aspect = 1): { eye: Vec3; target: Vec3 } {
    const lifted = { x: feet.x, y: feet.y + this.reachableHeight(feet, collision), z: feet.z };
    return this.orbit.place(lifted, collision, aspect);
  }
}
