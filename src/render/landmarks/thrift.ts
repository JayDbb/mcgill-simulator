/**
 * Triangle-thrifty window pieces for the long, many-windowed landmarks (Harrington, Strathcona
 * Music and Anatomy). The stock `kit.window` with a surround adds a boxed sill, and `roundArch`
 * two 8-step discs: over a hundred bays that is most of a landmark's triangles. These draw the
 * same read, a frame, a sill line and a round head, from flat quads only.
 */
import { KIND } from "../facades/geometry.ts";
import type { Kit, Paint, Wall, WindowSpec } from "./kit.ts";
import { groundAt } from "./stonework.ts";

const HEAD_GLASS = (lit: boolean): Paint => lit
  ? { surface: "smooth", color: "#ffcf86", kind: KIND.lit, lit: 0.9 }
  : { surface: "smooth", color: "#232a3c", kind: KIND.bare };

/** A rectangular window with a flat stone frame and a sill line, unless the ground would bury it. */
export function framed(kit: Kit, wall: Wall, u: number, y0: number, y1: number, width: number, trim: Paint, spec: WindowSpec = {}): boolean {
  if (groundAt(kit, wall, u) > y0 - 0.2) return false;
  const half = width / 2;
  kit.panel(wall, u - half - 0.16, u + half + 0.16, y0 - 0.2, y1 + 0.2, 0.05, trim);
  kit.window(wall, u, y0, y1, width, { ...spec, surround: null });
  return true;
}

/** A round-headed window: the frame, a head from `steps` wedges and a dark or lit glass head. */
export function headed(kit: Kit, wall: Wall, u: number, y0: number, spring: number, width: number, trim: Paint, spec: WindowSpec = {},
  steps = 5): boolean {
  if (groundAt(kit, wall, u) > y0 - 0.2) return false;
  const half = width / 2;
  kit.panel(wall, u - half - 0.16, u + half + 0.16, y0 - 0.2, spring, 0.05, trim);
  kit.window(wall, u, y0, spring, width, { ...spec, surround: null });
  kit.halfDisc(wall, u, spring, half + 0.16, 0.06, trim, steps);
  kit.halfDisc(wall, u, spring, half, 0.15, HEAD_GLASS((spec.lit ?? 0.5) > 0.5), steps);
  return true;
}
