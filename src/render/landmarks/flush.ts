/**
 * PERF-503: faces that stand against a wall. The side of a sill, cornice or quoin that touches the wall
 * points into it and can never be seen, as long as wall faces really cover it. This checks that: a
 * candidate triangle is dropped only if its middle and three points near its corners all lie, within a
 * centimetre, on a triangle of the same landmark that faces the other way. Anything that sticks out past
 * the wall (a cornice above an eave, a canopy standing off it) is kept.
 */
import type { Buffers } from "../facades/geometry.ts";

type V = [number, number, number];
const CELL = 4;
const PLANE = 0.01;
/** How far outside a covering triangle's edge a point may lie and still count as inside, in metres. */
const EDGE = 0.005;

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

interface Face {
  t: [V, V, V];
  n: V;
}

/** The candidate vertex ranges (each whole triangles) that are fully covered, from `from` the start of the landmark. */
export function coveredRanges(out: Buffers, candidates: readonly (readonly [number, number])[], from: number): [number, number][] {
  const p = out.position;
  const vertex = (i: number): V => [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
  const face = (first: number): Face => {
    const t: [V, V, V] = [vertex(first), vertex(first + 1), vertex(first + 2)];
    const c = cross(sub(t[1], t[0]), sub(t[2], t[0]));
    const l = Math.hypot(...c) || 1;
    return { t, n: [c[0] / l, c[1] / l, c[2] / l] };
  };
  // Only triangles facing the opposite way matter, so a grid of all of them is enough.
  const grid = new Map<string, Face[]>();
  const cellsOf = (t: V[]): string[] => {
    const keys: string[] = [];
    const x = t.map((v) => v[0]), z = t.map((v) => v[2]);
    for (let gx = Math.floor(Math.min(...x) / CELL); gx <= Math.floor(Math.max(...x) / CELL); gx++) {
      for (let gz = Math.floor(Math.min(...z) / CELL); gz <= Math.floor(Math.max(...z) / CELL); gz++) keys.push(`${gx},${gz}`);
    }
    return keys;
  };
  for (let v = from; v + 2 < out.count; v += 3) {
    const f = face(v);
    for (const key of cellsOf(f.t)) (grid.get(key) ?? grid.set(key, []).get(key)!).push(f);
  }
  const inside = (q: V, { t, n }: Face): boolean => t.every((a, i) => {
    const b = t[(i + 1) % 3]!;
    return dot(cross(sub(b, a), sub(q, a)), n) >= -EDGE * Math.hypot(...sub(b, a));
  });

  const removed: [number, number][] = [];
  for (const [start, end] of candidates) {
    let all = end > start;
    for (let v = start; all && v + 2 < end; v += 3) {
      const f = face(v);
      const c: V = [(f.t[0][0] + f.t[1][0] + f.t[2][0]) / 3, (f.t[0][1] + f.t[1][1] + f.t[2][1]) / 3, (f.t[0][2] + f.t[1][2] + f.t[2][2]) / 3];
      const samples: V[] = [c, ...f.t.map((a): V => [a[0] * 0.9 + c[0] * 0.1, a[1] * 0.9 + c[1] * 0.1, a[2] * 0.9 + c[2] * 0.1])];
      all = samples.every((q) => (grid.get(`${Math.floor(q[0] / CELL)},${Math.floor(q[2] / CELL)}`) ?? []).some((g) =>
        dot(f.n, g.n) < -0.99 && Math.abs(dot(sub(q, g.t[0]), g.n)) < PLANE && inside(q, g)));
    }
    if (all) removed.push([start, end]);
  }
  return removed;
}
