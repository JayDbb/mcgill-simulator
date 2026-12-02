/**
 * Helpers for the campus-coverage buildings (Royal Victoria College, Ferrier, Rutherford Physics):
 * roofs and rooftop pieces over an irregular OSM outline, whose walls are not square to the frame.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, type Kit, type P2, type Paint } from "./kit.ts";

/** Drops vertices that leave an edge shorter than `min`, so an inset cannot fold over itself. */
export function simplifyRing(ring: readonly P2[], min: number): P2[] {
  let out = [...ring];
  for (let again = true; again && out.length > 4;) {
    again = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[i]!;
      const b = out[(i + 1) % out.length]!;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < min) {
        // Drop the vertex whose removal bends the outline least.
        const turn = (p: P2, k: number): number => {
          const q = out[(k + out.length - 1) % out.length]!;
          const r = out[(k + 1) % out.length]!;
          return Math.abs((p[0] - q[0]) * (r[1] - p[1]) - (p[1] - q[1]) * (r[0] - p[0]));
        };
        out.splice(turn(a, i) <= turn(b, (i + 1) % out.length) ? i : (i + 1) % out.length, 1);
        again = true;
        break;
      }
    }
  }
  // Merge points that are nearly collinear.
  out = out.filter((p, i) => {
    const q = out[(i + out.length - 1) % out.length]!;
    const r = out[(i + 1) % out.length]!;
    const cross = (p[0] - q[0]) * (r[1] - p[1]) - (p[1] - q[1]) * (r[0] - p[0]);
    return Math.abs(cross) > 0.4;
  });
  return out;
}

/** The ring moved `dist` toward its inside (mitred), for a positively wound ring. */
export function insetRing(ring: readonly P2[], dist: number): P2[] {
  return ring.map((p, i) => {
    const prev = edgeWall(ring[(i + ring.length - 1) % ring.length]!, p);
    const next = edgeWall(p, ring[(i + 1) % ring.length]!);
    // Inward normals are the negated outward ones.
    const n1: P2 = [-prev.out[0], -prev.out[1]];
    const n2: P2 = [-next.out[0], -next.out[1]];
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const m = Math.min(3, dist / Math.max(k, 0.5));
    return [p[0] + (n1[0] + n2[0]) * m, p[1] + (n1[1] + n2[1]) * m] as const;
  });
}

/** A mansard-style roof: a steep skirt from the eave to an inset ring, then a flat deck. */
export function skirtRoof(kit: Kit, ring: readonly P2[], eave: number, inset: number, rise: number, slate: Paint, deck: Paint): P2[] {
  const base = ccw(ring);
  const top = insetRing(base, inset);
  base.forEach((a, i) => {
    const j = (i + 1) % base.length;
    const wall = edgeWall(a, base[j]!);
    kit.quad([[a[0], eave, a[1]], [base[j]![0], eave, base[j]![1]], [top[j]![0], eave + rise, top[j]![1]], [top[i]![0], eave + rise, top[i]![1]]],
      [wall.out[0], 0.7, wall.out[1]], slate);
  });
  kit.cap(top, eave + rise, deck);
  return top;
}

/** The inward direction at a ring vertex, unit length. */
export function inward(ring: readonly P2[], i: number): P2 {
  const p = ring[i]!;
  const q = insetRing(ring, 1)[i]!;
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
}

/** Flat dark glass, for ribbon windows that carry no light of their own. */
export const GLASS: Paint = { surface: "smooth", color: "#2c3a4a", kind: KIND.bare };
