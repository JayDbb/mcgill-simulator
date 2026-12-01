/** Air-only movement tuning for the Fun Mode glider (FEAT-401.5). */
export const GLIDER = {
  /** Lift reduces effective gravity while the canopy is held open. */
  gravityScale: 0.3,
  /** Passive forward glide speed along the player's facing direction. */
  forwardSpeed: 2.4,
  /** Aerodynamic drag prevents an indefinitely increasing fall speed. */
  maxFallSpeed: 3.8,
} as const;

export interface GliderStep {
  moveX: number;
  moveZ: number;
  verticalSpeed: number;
}

/** Apply one fixed step of glider lift, forward drift, and vertical drag. */
export function stepGlider(
  verticalSpeed: number,
  facing: number,
  gravity: number,
  dt: number,
): GliderStep {
  const nextVerticalSpeed = Math.max(
    -GLIDER.maxFallSpeed,
    verticalSpeed - gravity * GLIDER.gravityScale * dt,
  );
  return {
    moveX: Math.sin(facing) * GLIDER.forwardSpeed * dt,
    moveZ: -Math.cos(facing) * GLIDER.forwardSpeed * dt,
    verticalSpeed: nextVerticalSpeed,
  };
}
