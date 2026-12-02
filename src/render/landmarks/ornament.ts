/** Cheap carved detail shared by the hand-built landmarks: flat quads and thin slabs, nothing that blocks movement. */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";

const SHADOW: Paint = { surface: "smooth", color: "#4d4a45", kind: KIND.bare };

/** A row of small blocks under a cornice: dark gaps with pale teeth. */
export function dentils(kit: Kit, wall: Wall, u0: number, u1: number, y: number, tooth: Paint, step = 0.55, height = 0.3, out = 0.2): void {
  kit.panel(wall, u0, u1, y, y + height, out - 0.05, SHADOW);
  for (let u = u0 + step * 0.25; u + step * 0.5 <= u1; u += step) {
    kit.panel(wall, u, u + step * 0.5, y, y + height, out, tooth);
  }
}

/** Alternating long and short blocks up both sides of a corner where `a` ends and `b` begins. */
export function quoins(kit: Kit, walls: readonly [Wall & { length: number }, Wall & { length: number }], y0: number, y1: number,
  paint: Paint, course = 0.9): void {
  const [a, b] = walls;
  for (let y = y0, k = 0; y + course <= y1 + 1e-6; y += course, k++) {
    const long = k % 2 === 0 ? 0.95 : 0.55;
    const short = k % 2 === 0 ? 0.55 : 0.95;
    // PERF-503: a quoin stands 10 cm proud, so its sides, top and underside are under 3 art pixels from 15 m;
    // one front quad carries the long-and-short pattern that reads.
    kit.panel(a, a.length - long, a.length, y, y + course - 0.08, 0.1, paint);
    kit.panel(b, 0, short, y, y + course - 0.08, 0.1, paint);
  }
}

/** Quoins at every convex corner of an outline whose two walls are long enough to carry them. */
export function outlineQuoins(kit: Kit, outline: readonly P2[], y0: number, y1: number, paint: Paint, minLength = 3): void {
  const ring = ccw(outline);
  const walls = ring.map((a, i) => edgeWall(a, ring[(i + 1) % ring.length]!));
  walls.forEach((a, i) => {
    const b = walls[(i + 1) % walls.length]!;
    const turn = a.along[0] * b.along[1] - a.along[1] * b.along[0];
    if (turn > 0.5 && a.length >= minLength && b.length >= minLength) quoins(kit, [a, b], y0, y1, paint);
  });
}

/** A line of balusters between a rail and a plinth, drawn as light posts on a dark ground. */
export function balusters(kit: Kit, wall: Wall, u0: number, u1: number, y0: number, y1: number, post: Paint, out = 0.1, step = 0.45): void {
  kit.panel(wall, u0, u1, y0, y1, out - 0.04, SHADOW);
  for (let u = u0 + step * 0.5; u < u1; u += step) kit.panel(wall, u - 0.07, u + 0.07, y0, y1, out, post);
}

/**
 * A neutral carved panel: a raised frame round a recessed field with an even row of shallow flutes. It is a
 * plain repeated pattern, with no ring, rosette, emblem, crest, shield, arms or other heraldic charge.
 */
export function carvedPanel(kit: Kit, wall: Wall, u: number, y0: number, y1: number, width: number, stone: Paint): void {
  const half = width / 2;
  kit.panel(wall, u - half, u + half, y0, y1, 0.08, stone);
  kit.panel(wall, u - half + 0.22, u + half - 0.22, y0 + 0.22, y1 - 0.22, 0.12, SHADOW);
  const inner = half - Math.min(0.5, half * 0.2);
  const lift = Math.min(0.4, (y1 - y0) * 0.25);
  const flutes = Math.max(2, Math.floor(inner / 0.3));
  const step = (inner * 2) / flutes;
  for (let k = 0; k < flutes; k++) {
    const at = u - inner + (k + 0.5) * step;
    kit.panel(wall, at - step * 0.28, at + step * 0.28, y0 + lift, y1 - lift, 0.16, stone);
  }
  kit.slab(wall, u - half - 0.12, u + half + 0.12, y1, y1 + 0.2, 0.2, stone);
}

/** A round turret on a corner: a corbel, a shaft from `y0`, a cap ring and a conical roof. */
export function cornerTurret(kit: Kit, at: P2, radius: number, y0: number, y1: number, wall: Paint, roof: Paint, trim: Paint,
  apex: number, sides = 10): void {
  const ring = (r: number): P2[] => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    return [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r] as const;
  });
  kit.prism(ring(radius * 0.7), y0 - 0.9, y0, trim, trim, trim);
  kit.prism(ring(radius), y0, y1, wall, trim, null);
  kit.prism(ring(radius * 1.12), y1, y1 + 0.3, trim, trim, trim);
  const base = ring(radius * 1.15);
  base.forEach((a, i) => {
    const b = base[(i + 1) % sides]!;
    const e = edgeWall(a, b);
    kit.triangle([[a[0], y1 + 0.3, a[1]], [b[0], y1 + 0.3, b[1]], [at[0], apex, at[1]]], [e.out[0], 0.7, e.out[1]], roof);
  });
}
