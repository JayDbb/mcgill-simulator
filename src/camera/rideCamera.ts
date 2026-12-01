/**
 * Camera feel while riding: it swings round behind the bike unless the player is looking about,
 * and the view widens a little with speed. Reduced motion keeps the follow, slower, and never widens.
 */
import type { RideMotion } from "../player/bike.ts";
import type { OrbitCamera } from "./orbit.ts";

export const RIDE_CAMERA = {
  /** The view starts to widen above this speed and is widest at `fullSpeed`, in m/s. */
  fovFrom: 4,
  fullSpeed: 11,
  /** The widest view is this much wider than the preset's, as a share of it. */
  fovGain: 0.13,
  fovRate: 2.5,
  /** Follow rates per second. */
  followRate: 2.2,
  gentleFollowRate: 1,
  /** The camera follows only above this forward speed, so it holds still while manoeuvring. */
  followFrom: 1.2,
  /** Seconds the camera stays where the player put it. */
  lookHold: 1.6,
} as const;

export interface RideCamera {
  /** 0..1 share of the full speed widening now applied. */
  widen: number;
  hold: number;
  /** The yaw this left the camera at; any other value means the player has looked about. */
  yaw: number | null;
}

export function createRideCamera(): RideCamera {
  return { widen: 0, hold: 0, yaw: null };
}

/** What to multiply the preset's field of view by. */
export function rideFovScale(camera: RideCamera): number {
  return 1 + camera.widen * RIDE_CAMERA.fovGain;
}

/** One rendered frame. It may turn `orbit`; `ride` and `bikeYaw` are null on foot. */
export function stepRideCamera(
  camera: RideCamera,
  orbit: OrbitCamera,
  riding: { motion: RideMotion; yaw: number } | null,
  reducedMotion: boolean,
  dt: number,
): RideCamera {
  const speed = riding?.motion.speed ?? 0;
  const wanted = reducedMotion || orbit.firstPerson
    ? 0
    : Math.max(0, Math.min(1, (speed - RIDE_CAMERA.fovFrom) / (RIDE_CAMERA.fullSpeed - RIDE_CAMERA.fovFrom)));
  const widen = reducedMotion ? 0 : camera.widen + (wanted - camera.widen) * Math.min(1, RIDE_CAMERA.fovRate * dt);
  if (!riding) return { widen, hold: 0, yaw: null };

  const looked = camera.yaw !== null && Math.abs(orbit.yaw - camera.yaw) > 1e-6;
  const hold = looked ? RIDE_CAMERA.lookHold : Math.max(0, camera.hold - dt);
  if (hold === 0 && speed > RIDE_CAMERA.followFrom) {
    // The short way round.
    const apart = Math.atan2(Math.sin(riding.yaw - orbit.yaw), Math.cos(riding.yaw - orbit.yaw));
    const rate = reducedMotion ? RIDE_CAMERA.gentleFollowRate : RIDE_CAMERA.followRate;
    orbit.yaw += apart * (1 - Math.exp(-rate * dt));
  }
  return { widen, hold, yaw: orbit.yaw };
}
