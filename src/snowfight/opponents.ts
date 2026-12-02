/**
 * Offline snow fight opponents (FEAT-226): campus students that step out of their ambient routine, close in
 * to a throwing distance, throw at the player with human-like inaccuracy and a cooldown, take hits, sit in
 * the snow for a few seconds and get up again. Pure: no DOM, no three. Movement goes through `WorldCollision`
 * so they never pass walls, water or barriers. Their balls are the ordinary snowballs of activities/snowball.ts.
 */
import { SNOWBALL } from "../activities/snowball.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import { applyHit, createFighter, FIGHT, stepFighter, type Fighter } from "./rules.ts";

export type Difficulty = "easy" | "normal";

export const OPPONENTS = {
  /** At most this many fight at once. */
  max: 6,
  /** Students this close at the start are recruited. */
  recruitRange: 40,
  /** A recruit that ends up farther than this goes back to strolling. */
  releaseRange: 70,
  /** They close in to between these distances and stay there. */
  nearMin: 12,
  nearMax: 20,
  /** Nobody throws from closer or farther than this. */
  throwMin: 6,
  throwMax: 24,
  speed: 1.7,
  backSpeed: 1.2,
  hp: 40,
  radius: 0.3,
  /** Forgiving radius for the player's snowballs: the throw line crosses the crosshair at 15 m and drifts 0.5 m by 40 m. */
  hitRadius: 0.6,
  height: 1.7,
  /** Hand height above the feet. */
  hand: 1.45,
  windupSeconds: 0.55,
  /** Seconds between throws, by difficulty. */
  cooldown: { easy: 3.6, normal: 2.2 },
  /** Aim error in radians (one standard deviation), by difficulty. */
  spread: { easy: 0.14, normal: 0.07 },
  throwSpeed: SNOWBALL.speed,
  gravity: SNOWBALL.gravity,
  /** The throw size of an opponent (0..1, see `damageForSize`). */
  ballSize: 0.5,
  /** Seconds after the first approach before a recruit's first throw. */
  firstDelay: 1.5,
} as const;

export type OpponentMode = "approach" | "windup" | "down";

export interface Opponent {
  id: string;
  /** Index of the ambient walker it came from. */
  walker: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  fighter: Fighter;
  mode: OpponentMode;
  /** Seconds until the next throw is allowed. */
  cooldown: number;
  /** Seconds into the wind-up. */
  windup: number;
  /** +1 or -1: which way it sidesteps while waiting. */
  strafe: 1 | -1;
  /** 0..1: how covered in snow it is (grows with hits, fades a little while it stands). */
  snow: number;
}

/** A throw an opponent makes: the ball leaves `from` with `velocity`. */
export interface ThrowCommand { from: Vec3; velocity: Vec3; size: number; yaw: number; by: string }

export interface OpponentEnv {
  /** The player's feet; `targetable` is false while they are snowed under, protected or the fight is paused. */
  player: Vec3 & { targetable: boolean };
  difficulty: Difficulty;
  /** Uniform 0..1. */
  random(): number;
  /** The nearest legal position when walking from one point toward another (never through walls, water or barriers). */
  move(fromX: number, fromZ: number, toX: number, toZ: number): { x: number; z: number };
  /** Whether nothing solid lies between the two points. */
  clearLine(from: Vec3, to: Vec3): boolean;
  heightAt(x: number, z: number): number;
}

export function createOpponent(id: string, walker: number, x: number, y: number, z: number, random: () => number): Opponent {
  return {
    id, walker, x, y, z, yaw: 0, fighter: createFighter(id, OPPONENTS.hp), mode: "approach",
    cooldown: OPPONENTS.firstDelay + random() * 1.5, windup: 0, strafe: random() < 0.5 ? 1 : -1, snow: 0,
  };
}

/** Which students to recruit: the nearest within range, never more than `OPPONENTS.max` in all. */
export function chooseRecruits(
  students: ReadonlyArray<{ index: number; x: number; z: number }>,
  player: { x: number; z: number },
  taken: ReadonlySet<number>,
  open: number,
): number[] {
  if (open <= 0) return [];
  return students
    .filter((s) => !taken.has(s.index))
    .map((s) => ({ index: s.index, d: Math.hypot(s.x - player.x, s.z - player.z) }))
    .filter((s) => s.d <= OPPONENTS.recruitRange)
    .sort((a, b) => a.d - b.d || a.index - b.index)
    .slice(0, open)
    .map((s) => s.index);
}

function gaussian(random: () => number): number {
  const u = Math.max(1e-9, random());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
}

/**
 * The velocity of a throw from `from` at `to`: the flat arc that reaches the point at `speed` under gravity
 * (the 45 degree lob when out of reach), then the aim error added to yaw and elevation.
 */
export function aimThrow(
  from: Vec3, to: Vec3, errorYaw = 0, errorPitch = 0, speed: number = OPPONENTS.throwSpeed, gravity: number = OPPONENTS.gravity,
): { velocity: Vec3; yaw: number; elevation: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.max(0.5, Math.hypot(dx, dz));
  const dy = to.y - from.y;
  const v2 = speed * speed;
  const disc = v2 * v2 - gravity * (gravity * d * d + 2 * dy * v2);
  // The low arc: tan(theta) = (v^2 - sqrt(disc)) / (g d)
  const elevation = disc >= 0 ? Math.atan((v2 - Math.sqrt(disc)) / (gravity * d)) : Math.PI / 4;
  const yaw = Math.atan2(dx, -dz) + errorYaw;
  const theta = elevation + errorPitch;
  const flat = Math.cos(theta) * speed;
  return { velocity: { x: Math.sin(yaw) * flat, y: Math.sin(theta) * speed, z: -Math.cos(yaw) * flat }, yaw, elevation: theta };
}

/** A hit by a ball of `damage`. Knocked out, it sits `FIGHT.opponentDownSeconds`. */
export function hitOpponent(o: Opponent, damage: number): { opponent: Opponent; result: "hit" | "knockout" | "protected" | "down" } {
  const out = applyHit(o.fighter, damage, FIGHT.opponentDownSeconds);
  if (out.result === "protected" || out.result === "down") return { opponent: o, result: out.result };
  const snow = Math.min(1, o.snow + (out.result === "knockout" ? 1 : 0.35));
  return {
    opponent: { ...o, fighter: out.fighter, snow, mode: out.result === "knockout" ? "down" : o.mode, windup: out.result === "knockout" ? 0 : o.windup },
    result: out.result,
  };
}

/** One step of an opponent: walks, waits, winds up and throws. Returns the throw it makes this step, if any. */
export function stepOpponent(o: Opponent, env: OpponentEnv, dt: number): { opponent: Opponent; throwing: ThrowCommand | null } {
  const stepped = stepFighter(o.fighter, dt);
  let next: Opponent = { ...o, fighter: stepped.fighter, snow: Math.max(0, o.snow - dt * 0.01) };
  if (next.fighter.status === "snowed") return { opponent: { ...next, mode: "down" }, throwing: null };
  if (stepped.rose || next.mode === "down") next = { ...next, mode: "approach", cooldown: Math.max(next.cooldown, 1.2), windup: 0, snow: 0.3 };

  const dx = env.player.x - next.x;
  const dz = env.player.z - next.z;
  const dist = Math.hypot(dx, dz);
  next.yaw = Math.atan2(dx, -dz);
  next.cooldown = Math.max(0, next.cooldown - dt);

  let throwing: ThrowCommand | null = null;
  const from: Vec3 = { x: next.x, y: next.y + OPPONENTS.hand, z: next.z };
  const chest: Vec3 = { x: env.player.x, y: env.player.y + 1.2, z: env.player.z };
  const canSee = dist >= OPPONENTS.throwMin && dist <= OPPONENTS.throwMax && env.player.targetable && env.clearLine(from, chest);

  if (next.mode === "windup") {
    // A wound-up throw is called off if the player vanishes behind something or is out of play.
    if (!canSee) next = { ...next, mode: "approach", windup: 0 };
    else {
      const windup = next.windup + dt;
      if (windup >= OPPONENTS.windupSeconds) {
        const spread = OPPONENTS.spread[env.difficulty];
        // Farther throws miss by more, the way a person's do.
        const scale = 0.6 + dist / 30;
        const aim = aimThrow(from, chest, gaussian(env.random) * spread * scale, gaussian(env.random) * spread * 0.6 * scale);
        throwing = { from, velocity: aim.velocity, size: OPPONENTS.ballSize, yaw: aim.yaw, by: next.id };
        const base = OPPONENTS.cooldown[env.difficulty];
        next = { ...next, mode: "approach", windup: 0, cooldown: base * (0.8 + env.random() * 0.45) };
      } else next = { ...next, windup };
    }
    return { opponent: next, throwing };
  }

  // Positioning: close in to nearMax, back off inside nearMin, sidestep in between.
  let mx: number;
  let mz: number;
  const ux = dist > 1e-3 ? dx / dist : 0;
  const uz = dist > 1e-3 ? dz / dist : 0;
  if (dist > OPPONENTS.nearMax) { mx = ux * OPPONENTS.speed; mz = uz * OPPONENTS.speed; }
  else if (dist < OPPONENTS.nearMin) { mx = -ux * OPPONENTS.backSpeed; mz = -uz * OPPONENTS.backSpeed; }
  else { mx = -uz * next.strafe * 0.6; mz = ux * next.strafe * 0.6; }
  if (mx !== 0 || mz !== 0) {
    const to = env.move(next.x, next.z, next.x + mx * dt, next.z + mz * dt);
    // Stuck behind something while sidestepping: try the other way next time.
    if (Math.abs(to.x - next.x - mx * dt) + Math.abs(to.z - next.z - mz * dt) > 1e-6 && dist <= OPPONENTS.nearMax) next.strafe = next.strafe === 1 ? -1 : 1;
    next = { ...next, x: to.x, z: to.z, y: env.heightAt(to.x, to.z) };
  }
  if (next.cooldown <= 0 && canSee) next = { ...next, mode: "windup", windup: 0 };
  return { opponent: next, throwing };
}

const MOVE_RADIUS = OPPONENTS.radius;

/** The `move` of `OpponentEnv` on the world's collision: slides along walls, never enters water or a solid. */
export function collisionMover(collision: WorldCollision): OpponentEnv["move"] {
  const free = (fx: number, fz: number, tx: number, tz: number): boolean => {
    if (collision.waterAt(tx, tz)) return false;
    const a = { x: fx, y: collision.terrainHeight(fx, fz), z: fz };
    const b = { x: tx, y: collision.terrainHeight(tx, tz), z: tz };
    // Too steep to walk up: the world says so by its steepUphill hint.
    const steep = collision.steepUphill?.(tx, tz);
    if (steep && (tx - fx) * steep.x + (tz - fz) * steep.z > 0) return false;
    return collision.sweepCapsule(a, b, MOVE_RADIUS, OPPONENTS.height).length === 0;
  };
  return (fx, fz, tx, tz) => {
    if (free(fx, fz, tx, tz)) return { x: tx, z: tz };
    if (free(fx, fz, tx, fz)) return { x: tx, z: fz };
    if (free(fx, fz, fx, tz)) return { x: fx, z: tz };
    return { x: fx, z: fz };
  };
}

/** The `clearLine` of `OpponentEnv` on the world's collision. */
export function collisionLine(collision: WorldCollision): OpponentEnv["clearLine"] {
  return (from, to) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    if (length < 1e-3) return true;
    const dir = { x: (to.x - from.x) / length, y: (to.y - from.y) / length, z: (to.z - from.z) / length };
    return collision.raycast(from, dir, length) === null;
  };
}
