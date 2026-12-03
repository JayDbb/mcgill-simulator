/**
 * The sculpture of stacked, flat, pixel-edged human figures inside the Roddick Gates, beside
 * Sherbrooke Street (FEAT-215.18): cut-out figures in saturated colours (yellow, white, black,
 * grey, red, blue, green) stood on and against each other in a tapering stack on a round
 * concrete pad. Shape and colours read from an owner-supplied photo (private, not in repo,
 * docs/provenance/landmark-references.json); no lettering or plaques.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, ngon, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

/** Between the gates and the Leacock lawn, inside the iron fence along Sherbrooke. */
export const FIGURES_AT: P2 = [56, -37];

const paint = (color: string): Paint => ({ surface: "smooth", color, kind: KIND.bare });
const PAD = paint("#8d9096");
const COLOURS = ["#f2cc1c", "#f4f6f7", "#17181c", "#9aa0a8", "#d8301f", "#2a73d4", "#2eb55a"].map(paint);

export const humanFigures: Landmark = {
  name: "human-figures",
  replaces: [],
  needs: ["way/143798969"],
  build(kit) {
    kit.frame("human-figures");
    const [x, z] = FIGURES_AT;
    kit.datum = kit.ground(FIGURES_AT);
    kit.prism(ccw(ngon(x, z, 3.4, 16)), "ground", 0.14, PAD, PAD, PAD);

    // One cut-out figure, 2.15 m tall, flat plate 0.05 m thick facing `angle`; local u across, y up.
    const figure = (cx: number, cz: number, base: number, angle: number, p: Paint): void => {
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const plate = (u0: number, u1: number, y0: number, y1: number): void => {
        const pts: P2[] = [[u0, -0.03], [u1, -0.03], [u1, 0.03], [u0, 0.03]].map(([u, v]) => [cx + u! * ca - v! * sa, cz + u! * sa + v! * ca]);
        kit.prism(ccw(pts), base + y0, base + y1, p, p, p);
      };
      plate(-0.3, 0.3, 0.9, 1.5); // torso
      plate(-0.5, 0.5, 1.5, 1.75); // shoulders, stepped like pixels
      plate(-0.62, -0.5, 0.95, 1.75); // left arm
      plate(0.5, 0.62, 0.95, 1.75); // right arm
      plate(-0.16, 0.16, 1.75, 2.25); // head
      plate(-0.3, -0.04, 0, 0.9); // left leg
      plate(0.04, 0.3, 0, 0.9); // right leg
    };

    // Three tiers tapering upward: 9 on the pad, 5 above, 3 above, 1 at the top.
    const tiers: readonly [number, number, number][] = [
      [10, 2.1, 0.14],
      [7, 1.5, 2.3],
      [5, 0.95, 4.4],
      [2, 0.45, 6.5],
      [1, 0, 8.4],
    ];
    let k = 0;
    for (const [count, r, base] of tiers) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + base;
        figure(x + Math.cos(a) * r, z + Math.sin(a) * r, base, a + Math.PI / 2 + (i % 2) * 0.9, COLOURS[k++ % COLOURS.length]!);
      }
    }
    // A few loose figures standing on the pad's edge, as in the photograph.
    for (const [a, c] of [[0.4, 1], [2.6, 5], [4.4, 3]] as const) {
      figure(x + Math.cos(a) * 3, z + Math.sin(a) * 3, 0.14, a + 1.2, COLOURS[c]!);
    }
  },
};
