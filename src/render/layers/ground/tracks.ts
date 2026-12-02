/**
 * Where the snow is trodden or piled, as seeded strokes in world metres. The terrain shader reads
 * them from a mask (ART-116): shovelled strips along building fronts, drift piles along fences,
 * footprint trails beside some mapped paths and a desire line across the larger lawns.
 * Everything is a pure function of the pack, so every load draws the same ones.
 */
import type { Area, WorldData } from "../../../world/types.ts";
import { ribbonsOf } from "./ways.ts";

export interface Stroke {
  /** Flat [x, z, ...] polyline; a ring when `closed`. */
  points: number[];
  /** Metres. */
  width: number;
  closed?: boolean;
  /** Metres drawn, then metres skipped; a solid line when absent. */
  dash?: readonly [number, number];
}

export interface SnowStrokes {
  /** Snow heaped up: along fences, walls and railings. */
  piles: Stroke[];
  /** Snow shovelled or trampled flat. */
  trodden: Stroke[];
}

/** Width of a desire line across a lawn, in metres. */
export const DESIRE_LINE_WIDTH = 1.1;

/** Repeatable noise in [0, 1) for a text key. */
function hashOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

function insideRing(ring: Float32Array, x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i]!, zi = ring[i + 1]!, xj = ring[j]!, zj = ring[j + 1]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const insideArea = (area: Area, x: number, z: number): boolean =>
  area.rings.reduce((count, ring) => count + (insideRing(ring, x, z) ? 1 : 0), 0) % 2 === 1;

function ringArea(ring: Float32Array): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    sum += ring[j]! * ring[i + 1]! - ring[i]! * ring[j + 1]!;
  }
  return Math.abs(sum) / 2;
}

/** A line from a to b that wanders a little to either side, as a worn track does. */
function wander(ax: number, az: number, bx: number, bz: number, seed: string, sway: number): number[] {
  const length = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.round(length / 6));
  const nx = -(bz - az) / length, nz = (bx - ax) / length;
  const phase = hashOf(seed) * 6.28;
  const out: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const off = sway * Math.sin(t * Math.PI) * Math.sin(phase + t * 7);
    out.push(ax + (bx - ax) * t + nx * off, az + (bz - az) * t + nz * off);
  }
  return out;
}

/** Offsets a polyline sideways by `offset` metres, following its bends. */
function parallel(points: Float32Array, offset: number): number[] {
  const out: number[] = [];
  const count = points.length / 2;
  for (let i = 0; i < count; i++) {
    const a = Math.max(0, i - 1), b = Math.min(count - 1, i + 1);
    const dx = points[b * 2]! - points[a * 2]!, dz = points[b * 2 + 1]! - points[a * 2 + 1]!;
    const length = Math.hypot(dx, dz) || 1;
    out.push(points[i * 2]! - (dz / length) * offset, points[i * 2 + 1]! + (dx / length) * offset);
  }
  return out;
}

export function snowStrokes(world: WorldData): SnowStrokes {
  const piles: Stroke[] = [];
  const trodden: Stroke[] = [];

  for (const building of world.buildings) {
    for (const ring of building.rings) {
      if (ring.length >= 6) trodden.push({ points: Array.from(ring), width: 2.4, closed: true });
    }
  }
  for (const barrier of world.barriers ?? []) {
    if (barrier.kind === "retaining") continue;
    piles.push({ points: Array.from(barrier.points), width: barrier.kind === "wall" ? 1.6 : 2 });
  }
  for (const ribbon of ribbonsOf(world)) {
    if (ribbon.role !== "path" && ribbon.role !== "sidewalk") continue;
    if (ribbon.points.length < 8) continue;
    const roll = hashOf(ribbon.id);
    if (roll > 0.4) continue;
    const side = roll > 0.2 ? 1 : -1;
    trodden.push({
      points: parallel(ribbon.points, side * (ribbon.halfWidth + 0.9 + roll * 2)),
      width: 0.8, dash: [3.2, 0.9],
    });
  }
  for (const area of world.areas) {
    if (area.kind !== "green") continue;
    const ring = area.rings[0];
    if (!ring || ring.length < 12) continue;
    const size = ringArea(ring);
    if (size < 500) continue;
    const corners = ring.length / 2;
    const lines = size > 5000 ? 2 : 1;
    for (let line = 0; line < lines; line++) {
      // The first chord of the ring that stays on the lawn is the way people cut across it.
      for (let k = 0; k < corners; k++) {
        const i = (k + Math.floor((line * corners) / 3)) % corners;
        const j = (i + Math.floor(corners / 2) + (k % 3) - 1 + corners) % corners;
        const ax = ring[i * 2]!, az = ring[i * 2 + 1]!, bx = ring[j * 2]!, bz = ring[j * 2 + 1]!;
        if (Math.hypot(bx - ax, bz - az) < 25) continue;
        let on = 0;
        for (let s = 1; s < 20; s++) if (insideArea(area, ax + ((bx - ax) * s) / 20, az + ((bz - az) * s) / 20)) on++;
        if (on < 19) continue;
        trodden.push({
          points: wander(ax, az, bx, bz, `${area.id}#${line}`, 0.9), width: DESIRE_LINE_WIDTH, dash: [10, 2.2],
        });
        break;
      }
    }
  }
  return { piles, trodden };
}
