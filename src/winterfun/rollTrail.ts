/**
 * The clean strip a rolled snowball leaves in the ground snow. A pure store of short segments: the rolling
 * adds them, `src/render/layers/snowRoll.ts` draws them (one draw call), the same way the bike tracks and the
 * snow angels are kept. One store per scene.
 */
export const ROLL_TRAIL = { count: 240, step: 0.25, life: 150 } as const;

export interface TrailSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Width of the strip: the ball's diameter, a little less. */
  width: number;
  age: number;
}

export class RollTrail {
  readonly segments: TrailSegment[] = [];
  private last: { x: number; z: number } | null = null;

  /** Call each frame with the ball's ground position and radius, or null while no ball is being rolled. */
  step(ball: { x: number; z: number; radius: number } | null, dt: number): void {
    for (const segment of this.segments) segment.age += dt;
    while (this.segments.length && this.segments[0]!.age >= ROLL_TRAIL.life) this.segments.shift();
    if (!ball) {
      this.last = null;
      return;
    }
    const from = this.last;
    if (!from || Math.hypot(ball.x - from.x, ball.z - from.z) > 4) {
      this.last = { x: ball.x, z: ball.z };
      return;
    }
    if (Math.hypot(ball.x - from.x, ball.z - from.z) < ROLL_TRAIL.step) return;
    this.segments.push({ ax: from.x, az: from.z, bx: ball.x, bz: ball.z, width: ball.radius * 1.8, age: 0 });
    while (this.segments.length > ROLL_TRAIL.count) this.segments.shift();
    this.last = { x: ball.x, z: ball.z };
  }

  clear(): void {
    this.segments.length = 0;
    this.last = null;
  }
}

/** One trail per scene, found by the rolling and the layer alike. */
export function rollTrailOf(scene: { userData: Record<string, unknown> }): RollTrail {
  const found = scene.userData.snowRollTrail as RollTrail | undefined;
  if (found) return found;
  const made = new RollTrail();
  scene.userData.snowRollTrail = made;
  return made;
}
