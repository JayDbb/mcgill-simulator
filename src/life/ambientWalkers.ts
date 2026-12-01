/** ART-111.1: offline ambient students walking mapped paths. Ghosts — no collision. */
import type { Way, WorldData } from "../world/types.ts";

export type AmbientDensity = "off" | "low" | "medium" | "high";

export interface AmbientWalker {
  /** Index into the path table. */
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
}

const COUNT: Record<AmbientDensity, number> = {
  off: 0,
  low: 8,
  medium: 20,
  high: 36,
};

const WALK_SPEED = 1.35;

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

/** Pick walkable path polylines long enough for a stroll. */
export function collectAmbientPaths(world: WorldData, minLength = 25): PathSpan[] {
  const out: PathSpan[] = [];
  for (const way of world.ways) {
    if (way.kind !== "path" && way.kind !== "road") continue;
    if (way.points.length < 4) continue;
    const { length, cum } = pathLength(way.points);
    if (length < minLength) continue;
    out.push({ points: way.points, length, cum });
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

export function createAmbientState(
  paths: PathSpan[],
  density: AmbientDensity,
  heightAt: (x: number, z: number) => number,
  seed = 1,
): AmbientState {
  const count = Math.min(COUNT[density], paths.length * 2);
  const walkers: AmbientWalker[] = [];
  for (let i = 0; i < count; i++) {
    if (paths.length === 0) break;
    const path = Math.floor(hash(seed + i * 17) * paths.length) % paths.length;
    const span = paths[path]!;
    const s = hash(seed + i * 31) * span.length;
    const dir: 1 | -1 = hash(seed + i * 47) < 0.5 ? 1 : -1;
    const sample = samplePath(span, s);
    walkers.push({
      path,
      s,
      dir,
      speed: WALK_SPEED * (0.85 + hash(seed + i * 61) * 0.3),
      x: sample.x,
      y: heightAt(sample.x, sample.z),
      z: sample.z,
      yaw: dir === 1 ? sample.yaw : sample.yaw + Math.PI,
    });
  }
  return { walkers, density };
}

export function stepAmbient(
  state: AmbientState,
  paths: PathSpan[],
  dt: number,
  heightAt: (x: number, z: number) => number,
): AmbientState {
  if (state.density === "off" || paths.length === 0) return state;
  const walkers = state.walkers.map((walker) => {
    const span = paths[walker.path];
    if (!span) return walker;
    let s = walker.s + walker.dir * walker.speed * dt;
    let dir = walker.dir;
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
  return samplePath({ points: way.points, length, cum }, s);
}
