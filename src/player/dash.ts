import type { Bounds } from "../core/coords.ts";
import { toLatLon, toLocal } from "../core/coords.ts";
import { FIXED_DT } from "../core/fixedStep.ts";
import type { WorldCollision } from "../world/types.ts";
import { createPlayer, stepPlayer, teleportPlayer, type PlayerState } from "./controller.ts";

/** SPEC.md §5.5 McGill adaptation candidates (decision FEAT-207.1). */
export interface DashCheckpoint {
  id: string;
  name: string;
  /** WGS84; converted by callers that have coords helpers. */
  lat: number;
  lon: number;
}

/** Building centroid (solid); dash uses the walkable approach beside PLAY_SPAWN. */
const RODDICK_GATE = toLocal({ lat: 45.50337, lon: -73.57468 });
const RODDICK_APPROACH = toLatLon({ x: RODDICK_GATE.x - 22, z: RODDICK_GATE.z + 10 });

/**
 * #decision FEAT-207.1: use the SPEC-recommended Campus Dash set.
 * Reversible by editing this list; Codex HUD may read the same ids.
 */
export const DASH_CHECKPOINTS: readonly DashCheckpoint[] = [
  // Was ~170 m NW of the gates and not standable at the building centre.
  { id: "roddick", name: "Roddick Gates", lat: RODDICK_APPROACH.lat, lon: RODDICK_APPROACH.lon },
  { id: "arts-steps", name: "Arts steps", lat: 45.50495, lon: -73.57735 },
  { id: "redpath-museum", name: "Redpath Museum", lat: 45.50435, lon: -73.57755 },
  { id: "y-intersection", name: "Y-Intersection", lat: 45.50455, lon: -73.57685 },
  { id: "three-bares", name: "Three Bares", lat: 45.50472, lon: -73.57615 },
] as const;

export interface CheckpointEvaluation {
  id: string;
  safe: boolean;
  reachable: boolean;
  reasons: string[];
}

/** True when the xz is standable, in bounds, and not in water. */
export function isCheckpointSafe(
  collision: WorldCollision,
  bounds: Bounds,
  x: number,
  z: number,
  probe: PlayerState,
): boolean {
  if (collision.waterAt(x, z)) return false;
  return teleportPlayer(probe, x, z, collision, bounds) !== probe;
}

/**
 * Steer from `from` toward (targetX, targetZ) for up to `maxSeconds`.
 * Reach means within `radius` metres of the target on the ground.
 */
export function canReachPoint(
  collision: WorldCollision,
  bounds: Bounds,
  from: PlayerState,
  targetX: number,
  targetZ: number,
  maxSeconds = 90,
  radius = 3,
): boolean {
  let state = from;
  const steps = Math.ceil(maxSeconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    const dx = targetX - state.position.x;
    const dz = targetZ - state.position.z;
    if (Math.hypot(dx, dz) <= radius && state.mode === "ground") return true;
    const yaw = Math.atan2(dx, -dz);
    state = stepPlayer(
      state,
      { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: yaw },
      collision,
      bounds,
      FIXED_DT,
    );
  }
  return Math.hypot(targetX - state.position.x, targetZ - state.position.z) <= radius;
}

export function evaluateDashCheckpoints(
  collision: WorldCollision,
  bounds: Bounds,
  points: readonly { id: string; x: number; z: number }[],
  spawnX = 0,
  spawnZ = 0,
): CheckpointEvaluation[] {
  const probe = createPlayer(collision, spawnX, spawnZ);
  return points.map((point) => {
    const reasons: string[] = [];
    const safe = isCheckpointSafe(collision, bounds, point.x, point.z, probe);
    if (!safe) reasons.push(collision.waterAt(point.x, point.z) ? "water" : "not-standable");
    const start = teleportPlayer(probe, spawnX, spawnZ, collision, bounds);
    const reachable = safe && canReachPoint(collision, bounds, start, point.x, point.z);
    if (safe && !reachable) reasons.push("unreachable-from-spawn");
    return { id: point.id, safe, reachable, reasons };
  });
}
