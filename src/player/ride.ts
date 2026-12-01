import type { WorldCollision } from "../world/types.ts";
import { createBike, type BikeState } from "./bike.ts";
import type { PlayerState } from "./controller.ts";

/** Metres: within this distance Codex may show the Ride prompt. */
export const RIDE_PROMPT_DISTANCE = 2.2;

/** Update the Ride-prompt flag from bike proximity (FEAT-202.4 physics half). */
export function withRideAvailability(state: PlayerState, bike: BikeState | null): PlayerState {
  if (state.mounted || !bike) return { ...state, rideAvailable: false };
  const distance = Math.hypot(state.position.x - bike.position.x, state.position.z - bike.position.z);
  return { ...state, rideAvailable: distance <= RIDE_PROMPT_DISTANCE };
}

/** Mount when in range and grounded. Rider snaps onto the bike frame. */
export function mountBike(
  state: PlayerState,
  bike: BikeState,
): { player: PlayerState; bike: BikeState } | null {
  if (state.mounted || state.mode !== "ground") return null;
  const distance = Math.hypot(state.position.x - bike.position.x, state.position.z - bike.position.z);
  if (distance > RIDE_PROMPT_DISTANCE) return null;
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
    bike: { ...bike, speed: 0, verticalSpeed: 0, mode: "ground" },
  };
}

/** Dismount beside the bike, facing the same way. */
export function dismountBike(
  state: PlayerState,
  bike: BikeState,
  collision: WorldCollision,
): { player: PlayerState; bike: BikeState } | null {
  if (!state.mounted) return null;
  const side = 0.9;
  const x = bike.position.x + Math.cos(bike.yaw) * side;
  const z = bike.position.z + Math.sin(bike.yaw) * side;
  const y = collision.surfaceHeight(x, z, bike.position.y);
  return {
    player: {
      ...state,
      position: { x, y, z },
      facing: bike.yaw,
      verticalSpeed: 0,
      mode: "ground",
      mounted: false,
      rideAvailable: true,
      anim: "idle",
    },
    bike: { ...bike, speed: 0, mode: "ground", verticalSpeed: 0 },
  };
}

/** Whistle/call: snap the bike near the player when the stand point is clear of water. */
export function callBike(
  state: PlayerState,
  bike: BikeState,
  collision: WorldCollision,
): BikeState {
  if (state.mounted) return bike;
  const behind = 1.5;
  const x = state.position.x - Math.sin(state.facing) * behind;
  const z = state.position.z + Math.cos(state.facing) * behind;
  if (collision.waterAt(x, z)) return bike;
  return createBike(collision, x, z, state.facing);
}
