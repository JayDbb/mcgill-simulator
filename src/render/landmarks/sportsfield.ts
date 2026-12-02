/**
 * Helpers for the upper-campus playing surfaces (Rutherford pitch, tennis courts, Forbes Field):
 * flat or terrain-following turf and court surfaces, painted lines, goal frames and light poles.
 * Everything is a flat quad or a thin box in the one buildings mesh, so it adds no draw calls.
 * Surfaces use `KIND.bare`, so roof snow never lies on them and the turf and court stay green
 * and red under the winter default (a cleared surface is our choice, not a photograph).
 */
import { KIND } from "../facades/geometry.ts";
import type { At, Kit, P2, Paint } from "./kit.ts";

export const TURF: Paint = { surface: "smooth", color: "#53874f", kind: KIND.bare };
export const TURF_DARK: Paint = { surface: "smooth", color: "#3f6f48", kind: KIND.bare };
export const TURF_LIGHT: Paint = { surface: "smooth", color: "#5f9759", kind: KIND.bare };
export const LINE: Paint = { surface: "smooth", color: "#f4f6ec", kind: KIND.bare };
export const LINE_YELLOW: Paint = { surface: "smooth", color: "#d9d480", kind: KIND.bare };
const POST: Paint = { surface: "smooth", color: "#f1f3f6", kind: KIND.bare };
const NET: Paint = { surface: "smooth", color: "#c8ccd4", kind: KIND.bare };
const STEEL: Paint = { surface: "smooth", color: "#8a909c", kind: KIND.bare };
const LAMP_HEAD: Paint = { surface: "smooth", color: "#fff1c9", kind: KIND.lit, lit: 1.3 };

/**
 * Whether a point of the landmark frame has terrain under it. The sky backdrop's slopes begin at the
 * terrain's edge and hide what lies beyond, so tall thin pieces such as fence posts, floodlights and
 * goal frames are left out there: they would stand in the air against the haze.
 */
export function onTerrain(kit: Kit, p: P2, margin = 0.5): boolean {
  const { minX, minZ, cellSize, cols, rows } = kit.world.terrain;
  const [x, z] = kit.toWorld(p);
  return x > minX + margin && z > minZ + margin && x < minX + (cols - 1) * cellSize - margin
    && z < minZ + (rows - 1) * cellSize - margin;
}

/** A line `width` wide from `a` to `b`, lying `y` above the datum. */
export function stripe(kit: Kit, a: P2, b: P2, y: number, width: number, paint: Paint): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length < 1e-6) return;
  const n: P2 = [(-(b[1] - a[1]) / length) * (width / 2), ((b[0] - a[0]) / length) * (width / 2)];
  const at = (p: P2, k: number): At => [p[0] + n[0] * k, y, p[1] + n[1] * k];
  kit.quad([at(a, -1), at(b, -1), at(b, 1), at(a, 1)], [0, 1, 0], paint);
}

/** A closed or open polyline of stripes, such as the boundary of a rectangle. */
export function polyline(kit: Kit, points: readonly P2[], y: number, width: number, paint: Paint, closed = false): void {
  const last = closed ? points.length : points.length - 1;
  for (let i = 0; i < last; i++) stripe(kit, points[i]!, points[(i + 1) % points.length]!, y, width, paint);
}

/** An arc of a circle as a polyline; angles in radians, from +s toward +d. */
export function arc(kit: Kit, centre: P2, radius: number, from: number, to: number, y: number, width: number,
  paint: Paint, steps = 24): void {
  const points = Array.from({ length: steps + 1 }, (_, i): P2 => {
    const a = from + ((to - from) * i) / steps;
    return [centre[0] + Math.cos(a) * radius, centre[1] + Math.sin(a) * radius];
  });
  polyline(kit, points, y, width, paint);
}

export const outlineRect = (s0: number, s1: number, d0: number, d1: number): P2[] =>
  [[s0, d0], [s1, d0], [s1, d1], [s0, d1]];

/** A thin upright post, drawn as a box in the frame. */
export const post = (kit: Kit, s: number, d: number, half: number, y0: number, y1: number, paint: Paint): void =>
  kit.prism(outlineRect(s - half, s + half, d - half, d + half), y0, y1, paint, paint, null);

/**
 * A football goal frame on the goal line `s`, facing along `face` (+1 or -1 along s): two posts,
 * a crossbar and a thin back frame. Drawn only; the player walks through it.
 */
export function goal(kit: Kit, s: number, d: number, face: 1 | -1, y: number, width = 7.32, height = 2.44): void {
  if (!onTerrain(kit, [s, d]) || !onTerrain(kit, [s - face * 1.6, d])) return;
  const half = width / 2;
  const t = 0.07;
  const back = s - face * 1.6;
  for (const side of [-1, 1]) post(kit, s, d + side * half, t, y, y + height, POST);
  kit.prism(outlineRect(s - t, s + t, d - half, d + half), y + height - t * 2, y + height, POST, POST, null);
  // The net: a sloping roof panel from the crossbar to the ground behind, seen from above and below.
  const roof: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]] =
    [[s, y + height, d - half], [s, y + height, d + half], [back, y + 0.1, d + half], [back, y + 0.1, d - half]];
  kit.quad(roof, [-face, 1, 0], NET);
  kit.quad(roof, [face, -1, 0], NET);
}

/** A tall floodlight pole with a lit head; a solid prism so that nobody walks through it. */
export function lightPole(kit: Kit, s: number, d: number, y: number, height: number, toward: P2): void {
  if (!onTerrain(kit, [s, d], 3)) return;
  const w = 0.22;
  kit.box(s - w, s + w, d - w, d + w, y, y + height, STEEL);
  kit.solid([[s - w, d - w], [s + w, d - w], [s + w, d + w], [s - w, d + w]], "ground", y + height);
  const len = Math.hypot(toward[0], toward[1]) || 1;
  const ts = toward[0] / len, td = toward[1] / len;
  // One broad lamp head, offset toward the field.
  const cs = s + ts * 0.8, cd = d + td * 0.8;
  const [hs, hd] = [Math.abs(td) * 1.1 + Math.abs(ts) * 0.4, Math.abs(ts) * 1.1 + Math.abs(td) * 0.4];
  kit.box(cs - hs, cs + hs, cd - hd, cd + hd, y + height - 0.3, y + height + 0.4, LAMP_HEAD);
}
