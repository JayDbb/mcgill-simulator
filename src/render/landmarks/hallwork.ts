/**
 * Round-arched windows for Redpath Hall (photograph in assets/README.md, local only): one dark
 * glass shape that includes its rounded head, under a stone ring, with a stone mullion. The kit's
 * `arch` helper draws a rectangular pane with a differently coloured head, which read as a flat
 * window with an orange hood; this keeps pane and head one colour.
 */
import { KIND } from "../facades/geometry.ts";
import { onWall, type At, type Kit, type Paint, type Wall } from "./kit.ts";

const GLASS: Paint = { surface: "smooth", color: "#3b4b4f", kind: KIND.bare };
/**
 * A lit pane keeps the dark glass colour, so that it is glass by day: the facade shader glows a `lit` face in
 * its own colour times the shared window light (near zero in daylight), so a dark base with a strong `lit`
 * turns warm at dusk and night only. The old orange base colour showed as an orange block at noon.
 */
const LIT: Paint = { surface: "smooth", color: "#5a5a50", kind: KIND.lit, lit: 3.4 };

/** A fixed, repeatable pick of lit windows (about one in six), small ones only: a tall lit pane is a big orange block by day. */
const lit = (u: number, y: number, width: number): boolean => width < 1.6 && Math.abs(Math.floor(u * 3.7 + y * 1.3)) % 6 === 0;

/**
 * A window from `y0` to a round head springing at `spring`, `width` wide, in a ring of `trim` stone.
 * `mullion` adds one stone bar up the middle for the tall gable lights.
 */
export function roundWindow(
  kit: Kit, wall: Wall, u: number, y0: number, spring: number, width: number, trim: Paint, mullion = false, steps = 8, ring = 0.3,
): void {
  if (kit.ground(onWall(wall, u)) > y0 - 0.2) return;
  const half = width / 2;
  const facing: At = [wall.out[0], 0, wall.out[1]];
  const at = (du: number, y: number, out: number): At => {
    const [s, d] = onWall(wall, u + du, out);
    return [s, y, d];
  };
  const glass = lit(u, y0, width) ? LIT : GLASS;
  const head = (r: number, out: number, paint: Paint): void => {
    for (let i = 0; i < steps; i++) {
      const a0 = (i / steps) * Math.PI;
      const a1 = ((i + 1) / steps) * Math.PI;
      kit.triangle([at(0, spring, out), at(Math.cos(a0) * r, spring + Math.sin(a0) * r, out), at(Math.cos(a1) * r, spring + Math.sin(a1) * r, out)],
        facing, paint);
    }
  };
  // The stone ring first (behind), then the glass in front of it.
  head(half + ring, 0.09, trim);
  kit.panel(wall, u - half - ring, u - half, y0 - 0.1, spring, 0.09, trim);
  kit.panel(wall, u + half, u + half + ring, y0 - 0.1, spring, 0.09, trim);
  kit.quad([at(-half, y0, 0.14), at(half, y0, 0.14), at(half, spring, 0.14), at(-half, spring, 0.14)], facing, glass);
  head(half, 0.14, glass);
  if (mullion) kit.panel(wall, u - 0.08, u + 0.08, y0, spring + half, 0.19, trim);
  kit.sill(wall, u - half - 0.35, u + half + 0.35, y0 - 0.2, y0, 0.28, trim);
}
