import { PLAYER, type PlayerState } from "./controller.ts";
import { BIKE } from "./bike.ts";
import { activityTopSpeed } from "./poseActivity.ts";

export interface PoseSample {
  state: PlayerState;
  /** Seconds since an arbitrary epoch; only deltas matter. */
  time: number;
  /** Activity code of the pose frame (poseActivity.ts); omitted is 0, none. */
  activity?: number;
}

export interface PlausibilityResult {
  ok: boolean;
  reasons: string[];
}

export interface PlausibilityOptions {
  /** When true, allow Fun Mode roll/zip/charge envelopes (FEAT-402.2). */
  fun?: boolean;
}

/**
 * Reject impossible movement between two snapshots (FEAT-301.3).
 * Uses generous margins over walk/sprint/bike speeds for latency.
 */
export function checkMovementPlausibility(
  from: PoseSample,
  to: PoseSample,
  options: PlausibilityOptions = {},
): PlausibilityResult {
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
  const fun = Boolean(options.fun);
  const walkingTop = fun
    ? Math.max(PLAYER.rollSpeed, PLAYER.webZipSpeed, PLAYER.sprintSpeed)
    : PLAYER.sprintSpeed;
  // An activity (sled, skis, flight) has its own top speed; either end of the step may claim it.
  const activityTop = Math.max(activityTopSpeed(from.activity ?? 0), activityTopSpeed(to.activity ?? 0));
  const onBike = to.state.mounted || from.state.mounted;
  const maxSpeed = Math.max(onBike ? BIKE.maxSpeed : walkingTop, activityTop) * 1.35;
  if (horizontal > maxSpeed * Math.max(dt, 1 / 30) + 1.5) {
    reasons.push("horizontal-speed");
  }

  const dy = to.state.position.y - from.state.position.y;
  const jumpBoost = fun ? 1 + PLAYER.chargeJumpBoost : 1;
  // Climbing on skis or in flight can be as fast as the craft; on foot only a jump goes up fast.
  const climbSpeed = Math.max(PLAYER.jumpSpeed * jumpBoost * 1.25, activityTop * 1.35);
  const maxUp = climbSpeed * Math.max(dt, 1 / 30) + PLAYER.stepHeight + 0.5;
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

/** Convenience wrapper for Fun Mode / Fun tag sessions (FEAT-402.2). */
export function checkFunMovementPlausibility(from: PoseSample, to: PoseSample): PlausibilityResult {
  return checkMovementPlausibility(from, to, { fun: true });
}
