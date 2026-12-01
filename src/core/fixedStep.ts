export const FIXED_DT = 1 / 60;

/**
 * Runs the simulation in fixed steps so behaviour does not depend on frame rate.
 * `advance` returns the interpolation factor (0..1) between the last two steps.
 */
export class FixedStepper {
  private accumulator = 0;
  private readonly step: () => void;
  private readonly dt: number;
  private readonly maxFrame: number;

  constructor(step: () => void, dt = FIXED_DT, maxFrame = 0.25) {
    this.step = step;
    this.dt = dt;
    this.maxFrame = maxFrame;
  }

  advance(frameSeconds: number): number {
    // Clamping avoids a long catch-up spiral after a background tab resumes.
    this.accumulator += Math.min(Math.max(frameSeconds, 0), this.maxFrame);
    while (this.accumulator >= this.dt - 1e-9) {
      this.step();
      this.accumulator -= this.dt;
    }
    return Math.max(0, this.accumulator / this.dt);
  }
}
