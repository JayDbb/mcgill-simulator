/**
 * Smooth-ish figure parts for the bronze statues (James McGill, Queen Victoria, Three Graces,
 * The Falcon): rings joined by quads so torsos, limbs and heads read as rounded forms under the
 * pixel look, with a few hundred triangles per figure. Frame coordinates [s, y, d], like the kit.
 */
import type { At, Kit, Paint } from "./kit.ts";

/** One cross-section: a centre and two radius vectors spanning the ring's plane. */
export interface Ring {
  readonly c: At;
  readonly u: At;
  readonly v: At;
}

const sub = (a: At, b: At): At => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: At, b: At): At => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: At, k: number): At => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: At, b: At): At => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: At): At => scale(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));

/** A horizontal elliptical ring: `a` along heading `h` (radians from +s toward +d), `b` across it. */
export const level = (x: number, y: number, z: number, a: number, b: number, h = 0): Ring => ({
  c: [x, y, z],
  u: [Math.cos(h) * a, 0, Math.sin(h) * a],
  v: [-Math.sin(h) * b, 0, Math.cos(h) * b],
});

/** The ring's point at angle `t`. */
const around = (r: Ring, t: number): At => add(r.c, add(scale(r.u, Math.cos(t)), scale(r.v, Math.sin(t))));

/**
 * Skins consecutive rings with n-sided quads. Ends can be capped with a fan. Faces point away from
 * the ring centres, so any consistent ring order works.
 */
export function skin(kit: Kit, rings: readonly Ring[], n: number, paint: Paint, caps: { first?: Paint; last?: Paint } = {}): void {
  for (let k = 0; k + 1 < rings.length; k++) {
    const a = rings[k]!;
    const b = rings[k + 1]!;
    const axis = sub(b.c, a.c);
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2;
      const t1 = ((i + 1) / n) * Math.PI * 2;
      const q: [At, At, At, At] = [around(a, t0), around(a, t1), around(b, t1), around(b, t0)];
      const mid = scale(add(add(q[0], q[1]), add(q[2], q[3])), 0.25);
      const out = sub(mid, add(a.c, scale(axis, 0.5)));
      kit.quad(q, out, paint);
    }
  }
  const fan = (r: Ring, toward: At, p: Paint): void => {
    for (let i = 0; i < n; i++) {
      kit.triangle([r.c, around(r, (i / n) * Math.PI * 2), around(r, ((i + 1) / n) * Math.PI * 2)], toward, p);
    }
  };
  if (caps.first && rings.length > 1) fan(rings[0]!, sub(rings[0]!.c, rings[1]!.c), caps.first);
  if (caps.last && rings.length > 1) fan(rings[rings.length - 1]!, sub(rings[rings.length - 1]!.c, rings[rings.length - 2]!.c), caps.last);
}

/** A bent limb or rod through points with a radius at each: shared rings make the joints seamless. */
export function limb(kit: Kit, points: readonly At[], radii: readonly number[], n: number, paint: Paint, caps: { first?: Paint; last?: Paint } = {}): void {
  const first = unit(sub(points[1]!, points[0]!));
  const ref: At = Math.abs(first[1]) < 0.8 ? [0, 1, 0] : Math.abs(first[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
  const rings = points.map((p, i): Ring => {
    const before = i > 0 ? unit(sub(p, points[i - 1]!)) : first;
    const after = i + 1 < points.length ? unit(sub(points[i + 1]!, p)) : before;
    const d = unit(add(before, after));
    // Perpendicular to the direction, with the same reference everywhere so rings do not twist.
    const u = unit(cross(d, ref));
    const v = cross(d, u);
    return { c: p, u: scale(u, radii[i]!), v: scale(v, radii[i]!) };
  });
  skin(kit, rings, n, paint, caps);
}

/** A rounded blob (head, orb, hand): an ellipsoid of revolution about the vertical axis. */
export function ball(kit: Kit, c: At, a: number, h: number, b: number, n: number, paint: Paint, heading = 0, bands = 4): void {
  const rings: Ring[] = [];
  for (let k = 0; k <= bands; k++) {
    const t = -Math.PI / 2 + (k / bands) * Math.PI;
    const r = Math.max(Math.cos(t), 0.001);
    rings.push(level(c[0], c[1] + Math.sin(t) * h, c[2], a * r, b * r, heading));
  }
  skin(kit, rings, n, paint);
}

/** An upright wedge (drapery fold): a triangle in plan, y0 to y1, point at (px, pz). */
export function fold(kit: Kit, a: readonly [number, number], b: readonly [number, number], p: readonly [number, number], y0: number, y1: number, paint: Paint, top: Paint = paint): void {
  kit.prism([[a[0], a[1]], [b[0], b[1]], [p[0], p[1]]], y0, y1, paint, top, null);
}
