/** ART-111: offline ambient students and squirrels. Ghosts — no collision. */
import type { Way, WorldData } from "../world/types.ts";

export type AmbientDensity = "off" | "low" | "medium" | "high";
export type AmbientKind = "student" | "squirrel" | "car";

export interface AmbientWalker {
  kind: AmbientKind;
  /** Index into the path table (foot paths for walkers; roads for cars). */
  path: number;
  /** Distance along the path polyline (metres). */
  s: number;
  /** +1 or -1 along the polyline. */
  dir: 1 | -1;
  speed: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface AmbientState {
  walkers: AmbientWalker[];
  density: AmbientDensity;
}

interface PathSpan {
  points: Float32Array;
  length: number;
  /** Cumulative length at each vertex. */
  cum: Float32Array;
  kind: "path" | "road" | "steps";
}

const STUDENT_COUNT: Record<AmbientDensity, number> = {
  off: 0,
  low: 8,
  medium: 20,
  high: 36,
};

const SQUIRREL_COUNT: Record<AmbientDensity, number> = {
  off: 0,
  low: 4,
  medium: 10,
  high: 16,
};

/** UX-204: a few original cars on mapped roads at medium (same count on every quality). */
const CAR_COUNT: Record<AmbientDensity, number> = {
  off: 0,
  low: 3,
  medium: 6,
  high: 6,
};

const WALK_SPEED = 1.35;
const SQUIRREL_SPEED = 2.8;
const CAR_SPEED = 5.5;
const FLEE_RADIUS = 8;

function pathLength(points: Float32Array): { length: number; cum: Float32Array } {
  const n = points.length / 2;
  const cum = new Float32Array(n);
  let total = 0;
  for (let i = 1; i < n; i++) {
    const dx = points[i * 2]! - points[(i - 1) * 2]!;
    const dz = points[i * 2 + 1]! - points[(i - 1) * 2 + 1]!;
    total += Math.hypot(dx, dz);
    cum[i] = total;
  }
  return { length: total, cum };
}

function samplePath(span: PathSpan, s: number): { x: number; z: number; yaw: number } {
  const target = ((s % span.length) + span.length) % span.length;
  const cum = span.cum;
  const points = span.points;
  let i = 1;
  while (i < cum.length && cum[i]! < target) i += 1;
  const i0 = Math.max(0, i - 1);
  const i1 = Math.min(cum.length - 1, i);
  const s0 = cum[i0]!;
  const s1 = cum[i1]!;
  const t = s1 > s0 ? (target - s0) / (s1 - s0) : 0;
  const x0 = points[i0 * 2]!;
  const z0 = points[i0 * 2 + 1]!;
  const x1 = points[i1 * 2]!;
  const z1 = points[i1 * 2 + 1]!;
  const x = x0 + (x1 - x0) * t;
  const z = z0 + (z1 - z0) * t;
  const yaw = Math.atan2(x1 - x0, -(z1 - z0));
  return { x, z, yaw };
}

/** Pick walkable path polylines long enough for a stroll (and roads for cars). */
export function collectAmbientPaths(world: WorldData, minLength = 25): PathSpan[] {
  const out: PathSpan[] = [];
  for (const way of world.ways) {
    if (way.kind !== "path" && way.kind !== "road") continue;
    if (way.points.length < 4) continue;
    const { length, cum } = pathLength(way.points);
    if (length < minLength) continue;
    out.push({ points: way.points, length, cum, kind: way.kind });
  }
  return out;
}

function hash(seed: number): number {
  let x = seed | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function densityForQuality(quality: "low" | "medium" | "high", reducedMotion: boolean): AmbientDensity {
  if (reducedMotion) return "off";
  if (quality === "low") return "low";
  if (quality === "medium") return "medium";
  return "high";
}

/**
 * ART-111.4 / UX-204: campus life stays at medium on every quality preset.
 * "auto", "low", and "high" resolve to medium; reduced motion still turns life off.
 */
export function resolveAmbientDensity(
  setting: AmbientDensity | "auto",
  _quality: "low" | "medium" | "high",
  reducedMotion: boolean,
): AmbientDensity {
  if (reducedMotion) return "off";
  if (setting === "off") return "off";
  return "medium";
}

function spawnWalker(
  kind: AmbientKind,
  paths: PathSpan[],
  eligible: number[],
  heightAt: (x: number, z: number) => number,
  seed: number,
  index: number,
): AmbientWalker | null {
  if (eligible.length === 0) return null;
  const path = eligible[Math.floor(hash(seed + index * 17) * eligible.length) % eligible.length]!;
  const span = paths[path]!;
  const s = hash(seed + index * 31) * span.length;
  const dir: 1 | -1 = hash(seed + index * 47) < 0.5 ? 1 : -1;
  const sample = samplePath(span, s);
  const base = kind === "squirrel" ? SQUIRREL_SPEED : kind === "car" ? CAR_SPEED : WALK_SPEED;
  return {
    kind,
    path,
    s,
    dir,
    speed: base * (0.85 + hash(seed + index * 61) * 0.3),
    x: sample.x,
    y: heightAt(sample.x, sample.z),
    z: sample.z,
    yaw: dir === 1 ? sample.yaw : sample.yaw + Math.PI,
  };
}

export function createAmbientState(
  paths: PathSpan[],
  density: AmbientDensity,
  heightAt: (x: number, z: number) => number,
  seed = 1,
): AmbientState {
  const walkers: AmbientWalker[] = [];
  const footIdx = paths.map((_, i) => i);
  const roadIdx = paths.flatMap((p, i) => (p.kind === "road" ? [i] : []));
  const carIdx = roadIdx.length > 0 ? roadIdx : footIdx;
  const students = Math.min(STUDENT_COUNT[density], Math.max(0, footIdx.length * 2));
  for (let i = 0; i < students; i++) {
    const walker = spawnWalker("student", paths, footIdx, heightAt, seed, i);
    if (walker) walkers.push(walker);
  }
  const squirrels = Math.min(SQUIRREL_COUNT[density], Math.max(0, footIdx.length));
  for (let i = 0; i < squirrels; i++) {
    const walker = spawnWalker("squirrel", paths, footIdx, heightAt, seed + 1000, i);
    if (walker) walkers.push(walker);
  }
  const cars = Math.min(CAR_COUNT[density], Math.max(0, carIdx.length));
  for (let i = 0; i < cars; i++) {
    const car = spawnWalker("car", paths, carIdx, heightAt, seed + 2000, i);
    if (car) walkers.push(car);
  }
  return { walkers, density };
}

export function stepAmbient(
  state: AmbientState,
  paths: PathSpan[],
  dt: number,
  heightAt: (x: number, z: number) => number,
  player?: { x: number; z: number },
): AmbientState {
  if (state.density === "off" || paths.length === 0) return state;
  const walkers = state.walkers.map((walker) => {
    const span = paths[walker.path];
    if (!span) return walker;
    let dir = walker.dir;
    let speed = walker.speed;
    if (walker.kind === "squirrel" && player) {
      const dx = walker.x - player.x;
      const dz = walker.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < FLEE_RADIUS && dist > 1e-3) {
        // Flee along the path away from the player.
        const awayYaw = Math.atan2(dx, -dz);
        const along = samplePath(span, walker.s);
        const facingDot = Math.cos(along.yaw) * Math.cos(awayYaw) + Math.sin(along.yaw) * Math.sin(awayYaw);
        dir = facingDot >= 0 ? 1 : -1;
        speed = SQUIRREL_SPEED * 1.6;
      }
    }
    let s = walker.s + dir * speed * dt;
    if (s > span.length) {
      s = span.length;
      dir = -1;
    } else if (s < 0) {
      s = 0;
      dir = 1;
    }
    const sample = samplePath(span, s);
    return {
      ...walker,
      s,
      dir,
      x: sample.x,
      y: heightAt(sample.x, sample.z),
      z: sample.z,
      yaw: dir === 1 ? sample.yaw : sample.yaw + Math.PI,
    };
  });
  return { walkers, density: state.density };
}

/** Test helper: expose path sampling without exporting PathSpan guts. */
export function sampleAmbientPathForTests(way: Way, s: number): { x: number; z: number } {
  const { length, cum } = pathLength(way.points);
  return samplePath({ points: way.points, length, cum, kind: way.kind }, s);
}
