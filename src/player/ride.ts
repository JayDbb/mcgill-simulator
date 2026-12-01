import type { Vec3, WorldCollision } from "../world/types.ts";
import { bikeFits, createBike, type BikeState } from "./bike.ts";
import { PLAYER, type PlayerState } from "./controller.ts";

/** Metres: within this distance Codex may show the Ride prompt. */
export const RIDE_PROMPT_DISTANCE = 2.2;

/** Update the Ride-prompt flag from bike proximity (FEAT-202.4 physics half). */
export function withRideAvailability(state: PlayerState, bike: BikeState | null): PlayerState {
  if (state.mounted || !bike) return { ...state, rideAvailable: false };
  const distance = Math.hypot(state.position.x - bike.position.x, state.position.z - bike.position.z);
  return { ...state, rideAvailable: distance <= RIDE_PROMPT_DISTANCE };
}

/** True when a person can walk straight from `from` to the spot without meeting anything solid. */
function reachable(collision: WorldCollision, from: Vec3, to: Vec3, radius: number): boolean {
  return !collision.steepUphill?.(to.x, to.z) && collision.sweepCapsule(from, to, radius, PLAYER.height).length === 0;
}

/** The bike left standing: upright, still, with nobody pushing it. */
export function parkBike(bike: BikeState): BikeState {
  return {
    ...bike, speed: 0, verticalSpeed: 0, mode: "ground", roll: 0, steer: 0,
    pedaling: false, braking: false, sprinting: false, stillTime: 0,
  };
}

/** Mount when in range and grounded. Rider snaps onto the bike frame. */
export function mountBike(
  state: PlayerState,
  bike: BikeState,
  collision?: WorldCollision,
): { player: PlayerState; bike: BikeState } | null {
  if (state.mounted || state.mode !== "ground") return null;
  const distance = Math.hypot(state.position.x - bike.position.x, state.position.z - bike.position.z);
  if (distance > RIDE_PROMPT_DISTANCE) return null;
  // Not through a wall: a thin probe from the rider to the bike must be clear.
  if (collision?.sweepCapsule(state.position, { ...bike.position, y: state.position.y }, 0.05, PLAYER.height).length) return null;
  return {
    player: {
      ...state,
      position: { ...bike.position },
      facing: bike.yaw,
      verticalSpeed: 0,
      mounted: true,
      rideAvailable: false,
      anim: "bike",
    },
    bike: parkBike(bike),
  };
}

/** Where the rider may step off, as [to the right, forward] of the bike, in order of preference. */
const STEP_OFF = [[0.9, 0], [-0.9, 0], [0, -0.9], [0.65, -0.65], [-0.65, -0.65], [0, 0.9]] as const;

/** The point `right` and `forward` metres from `origin` for something facing `yaw`. */
function beside(origin: Vec3, yaw: number, right: number, forward: number): { x: number; z: number } {
  return {
    x: origin.x + Math.cos(yaw) * right + Math.sin(yaw) * forward,
    z: origin.z + Math.sin(yaw) * right - Math.cos(yaw) * forward,
  };
}

/** Dismount beside the bike, facing the same way. */
export function dismountBike(
  state: PlayerState,
  bike: BikeState,
  collision: WorldCollision,
): { player: PlayerState; bike: BikeState } | null {
  if (!state.mounted) return null;
  // With no free spot around, the rider stands where the bike is, which is known to be clear.
  let position: Vec3 = { ...bike.position };
  for (const [right, forward] of STEP_OFF) {
    const { x, z } = beside(bike.position, bike.yaw, right, forward);
    if (!reachable(collision, bike.position, { x, y: bike.position.y, z }, PLAYER.radius)) continue;
    position = { x, y: collision.surfaceHeight(x, z, bike.position.y), z };
    break;
  }
  return {
    player: {
      ...state,
      position,
      facing: bike.yaw,
      verticalSpeed: 0,
      mode: "ground",
      mounted: false,
      rideAvailable: true,
      anim: "idle",
      ride: undefined,
    },
    bike: parkBike(bike),
  };
}

/** Where a called bike may arrive, as [to the right, forward] of the player: behind comes first. */
const CALL_SPOTS = [[0, -1.5], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1], [1, 0], [-1, 0], [0, 1]] as const;

/** Whistle/call: snap the bike near the player, to a dry spot the player can walk to. */
export function callBike(
  state: PlayerState,
  bike: BikeState,
  collision: WorldCollision,
): BikeState {
  if (state.mounted) return bike;
  for (const [right, forward] of CALL_SPOTS) {
    const { x, z } = beside(state.position, state.facing, right, forward);
    if (collision.waterAt(x, z) || !reachable(collision, state.position, { x, y: state.position.y, z }, PLAYER.radius)) continue;
    const y = collision.surfaceHeight(x, z, state.position.y);
    // Along the player's heading where it fits, else across it.
    for (const turn of [0, Math.PI / 2]) {
      if (bikeFits(collision, { x, y, z }, state.facing + turn)) return createBike(collision, x, z, state.facing + turn);
    }
  }
  return bike;
}
