/** Cutting a landmark outline into parts along a line of constant s or d, so that each part gets its own height. */
import type { P2 } from "./kit.ts";

/** Keeps the part of a polygon on one side of `axis` = `value` (Sutherland-Hodgman; exact when the line crosses the outline twice). */
export function clipHalf(poly: readonly P2[], axis: 0 | 1, value: number, keep: "above" | "below"): P2[] {
  const inside = (p: P2): boolean => (keep === "above" ? p[axis] >= value : p[axis] <= value);
  const out: P2[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) {
      const t = (value - a[axis]) / (b[axis] - a[axis]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}

/** The part of a polygon inside a box of s and d. */
export function clipBox(poly: readonly P2[], s0: number, s1: number, d0: number, d1: number): P2[] {
  let part = clipHalf(poly, 0, s0, "above");
  part = clipHalf(part, 0, s1, "below");
  part = clipHalf(part, 1, d0, "above");
  return clipHalf(part, 1, d1, "below");
}

/** An outline edge that lies on a cutting line: it is inside the building, so it gets no wall. */
export function onCut(a: P2, b: P2, cuts: readonly { axis: 0 | 1; value: number }[]): boolean {
  return cuts.some(({ axis, value }) => Math.abs(a[axis] - value) < 1e-6 && Math.abs(b[axis] - value) < 1e-6);
}
