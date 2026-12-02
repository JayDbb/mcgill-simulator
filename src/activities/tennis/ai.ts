/**
 * A simple opponent for the -z end. It watches the ball, runs to where it will be after the bounce,
 * and hits it back with human-like error: slower when stretched, sometimes late or wide.
 */
import { aimedVelocity, stepBall, type BallState, type Vec3 } from "./ball.ts";
import { COURT } from "./court.ts";
import { gauss, type Rng } from "./rng.ts";
import { SWING } from "./swing.ts";

export interface AiState {
  x: number;
  z: number;
  /** Seconds before it may hit again. */
  cooldown: number;
  /** Where it is heading. */
  goal: { x: number; z: number };
}

export interface AiLevel {
  /** Running speed, m/s. */
  speed: number;
  /** Chance of missing an easy ball; grows with the stretch. */
  miss: number;
  /** Aim spread in metres at an easy ball. */
  spread: number;
  /** Groundstroke speed range, m/s. */
  shot: readonly [number, number];
}

export const LEVELS = {
  /** Practice partner: returns nearly everything, gently. */
  feeder: { speed: 6.5, miss: 0.01, spread: 0.8, shot: [11, 14] },
  easy: { speed: 4.6, miss: 0.14, spread: 1.6, shot: [11, 17] },
  normal: { speed: 5.4, miss: 0.08, spread: 1.2, shot: [12, 21] },
} as const satisfies Record<string, AiLevel>;

export type LevelName = keyof typeof LEVELS;

const HOME_Z = -COURT.halfLength + 1.5;

export function createAi(): AiState {
  return { x: 0, z: HOME_Z, cooldown: 0, goal: { x: 0, z: HOME_Z } };
}

/** Where the ball will be about to rise to hitting height after its next bounce on the -z half. */
export function predictIntercept(ball: BallState): { x: number; z: number; t: number } | null {
  let b = ball;
  let t = 0;
  let bounced = b.bounces > 0;
  for (let i = 0; i < 240; i++) {
    const r = stepBall(b, 1 / 60);
    b = r.ball;
    t += 1 / 60;
    if (r.events.some((e) => e.type === "bounce")) bounced = true;
    if (bounced && b.vel.y < 0.5 && b.pos.y < 1.3 && b.pos.z < 0) return { x: b.pos.x, z: b.pos.z, t };
    if (b.pos.z > 1.5 || b.dead) break;
  }
  return null;
}

export interface AiStep {
  ai: AiState;
  /** Set when the AI strikes the ball: its new velocity from `from`. */
  hit: { from: Vec3; vel: Vec3 } | null;
}

/**
 * One step. `incoming` is true while the ball is coming toward the AI's end (hit by the player
 * and not yet returned). `player` is the human's court position, used to aim away from them.
 */
export function stepAi(ai: AiState, ball: BallState, incoming: boolean, player: { x: number; z: number }, level: AiLevel, rng: Rng, dt: number): AiStep {
  let goal = ai.goal;
  if (incoming) {
    const hit = predictIntercept(ball);
    if (hit) goal = { x: hit.x, z: Math.max(-COURT.halfLength - 1.5, Math.min(-1.2, hit.z - 0.4)) };
  } else {
    // Back to a spot behind the middle, a little toward the player's side of the court.
    goal = { x: player.x * -0.25, z: HOME_Z };
  }
  const dx = goal.x - ai.x, dz = goal.z - ai.z;
  const dist = Math.hypot(dx, dz);
  const step = Math.min(dist, level.speed * dt);
  const x = dist > 1e-6 ? ai.x + (dx / dist) * step : ai.x;
  const z = dist > 1e-6 ? ai.z + (dz / dist) * step : ai.z;
  const next: AiState = { x, z, goal, cooldown: Math.max(0, ai.cooldown - dt) };

  if (!incoming || next.cooldown > 0) return { ai: next, hit: null };
  const reach = Math.hypot(ball.pos.x - x, ball.pos.z - z);
  const afterBounce = ball.bounces > 0;
  if (!afterBounce && ball.pos.y > 1.2) return { ai: next, hit: null };
  if (reach > 1.7 || ball.pos.y > SWING.maxHeight || ball.pos.y < SWING.minHeight || ball.pos.z > 0) return { ai: next, hit: null };
  // Swing at the ball once it has slowed up through the hitting zone.
  if (ball.vel.y > 0.5 && ball.pos.y < 0.5 && afterBounce) return { ai: next, hit: null };

  const stretch = Math.min(1, reach / 1.7);
  const missChance = level.miss + stretch * 0.25;
  const cooled: AiState = { ...next, cooldown: 0.6 };
  if (rng() < missChance) return { ai: { ...cooled, cooldown: 0.4 }, hit: null };

  const power = rng();
  const speed = (level.shot[0] + (level.shot[1] - level.shot[0]) * power) * (1 - stretch * 0.25);
  // Aim for the side the human is not on.
  const side = player.x > 0 ? -1 : 1;
  const spread = level.spread * (1 + stretch * 1.2);
  const target = {
    x: side * (1 + rng() * 2.6) + gauss(rng) * spread,
    z: 4 + rng() * 6.5 + gauss(rng) * spread * 0.7,
  };
  const from = { x: ball.pos.x, y: Math.max(0.4, ball.pos.y), z: ball.pos.z };
  return { ai: cooled, hit: { from, vel: aimedVelocity(from, target, speed) } };
}

/** An AI serve toward the box: occasional faults. `fault` makes it miss the box. */
export function aiServe(box: { zSign: 1 | -1; xSign: 1 | -1 }, from: Vec3, secondServe: boolean, level: AiLevel, rng: Rng): Vec3 {
  const faultChance = secondServe ? 0.04 : 0.2 + level.miss;
  const long = rng() < faultChance;
  const target = {
    x: box.xSign * (1 + rng() * 2.6),
    z: box.zSign * (long ? COURT.serviceLine + 1 + rng() * 1.5 : 3.2 + rng() * 2.8),
  };
  return aimedVelocity(from, target, secondServe ? 16 : 20);
}
