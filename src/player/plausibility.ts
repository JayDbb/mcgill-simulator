import { PLAYER, type PlayerState } from "./controller.ts";
import { BIKE } from "./bike.ts";

export interface PoseSample {
  state: PlayerState;
  /** Seconds since an arbitrary epoch; only deltas matter. */
  time: number;
}

export interface PlausibilityResult {
  ok: boolean;
  reasons: string[];
}

/**
 * Reject impossible movement between two snapshots (FEAT-301.3).
 * Uses generous margins over walk/sprint/bike speeds for latency.
 */
export function checkMovementPlausibility(from: PoseSample, to: PoseSample): PlausibilityResult {
  const reasons: string[] = [];
  const dt = to.time - from.time;
  if (dt <= 0) {
    return { ok: false, reasons: ["non-positive-dt"] };
  }
  if (dt > 2) {
    // Large gap: only reject if displacement is extreme for the gap.
    // Soft-accept reconnect windows up to 2s without speed checks.
  }

  const dx = to.state.position.x - from.state.position.x;
  const dz = to.state.position.z - from.state.position.z;
  const horizontal = Math.hypot(dx, dz);
  const maxSpeed = (to.state.mounted || from.state.mounted ? BIKE.maxSpeed : PLAYER.sprintSpeed) * 1.35;
  if (horizontal > maxSpeed * Math.max(dt, 1 / 30) + 1.5) {
    reasons.push("horizontal-speed");
  }

  const dy = to.state.position.y - from.state.position.y;
  const maxUp = PLAYER.jumpSpeed * 1.25 * Math.max(dt, 1 / 30) + PLAYER.stepHeight + 0.5;
  if (dy > maxUp) reasons.push("vertical-ascent");

  // Instant mount/dismount without proximity is suspicious when both samples are dense.
  if (dt < 0.25 && from.state.mounted !== to.state.mounted) {
    const gap = Math.hypot(
      to.state.position.x - from.state.position.x,
      to.state.position.z - from.state.position.z,
    );
    if (gap > 4) reasons.push("mount-teleport");
  }

  return { ok: reasons.length === 0, reasons };
}
