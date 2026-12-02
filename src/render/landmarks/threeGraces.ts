/**
 * Friendship Fountain / The Three Graces (1931) by Gertrude Vanderbilt Whitney (FEAT-215.4):
 * three standing female figures in a tight ring on a round base, arms linked, in light verdigris
 * bronze, near the Sherbrooke / Roddick approach. Review 5 asked for figures, not a stone ring.
 *
 * Plan: Commons GPS on the photograph (docs/provenance/landmark-references.json). Fine carving
 * and pedestal lettering are left out. Proportions are exaggerated so the three figures
 * read under the pixel look.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { ball, fold, level, limb, skin } from "./statueForms.ts";

/** Base stone, and a light verdigris bronze for the group (lighter than the single-figure statues). */
const STONE: Paint = { surface: "smooth", color: "#cdc7ba", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#b9b4a8", kind: KIND.bare };
const BRONZE: Paint = { surface: "smooth", color: "#86b39c", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#a9d2bd", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#6a9a84", kind: KIND.bare };

/** Commons GPS on the Whitney fountain photograph. */
const CX = -117.23;
const CZ = -108.92;

export const threeGraces: Landmark = {
  name: "three-graces",
  replaces: [],
  needs: ["way/20168831"],
  build(kit) {
    kit.frame("three-graces");
    kit.datum = kit.ground([CX, CZ]);
    // Round base: the footprint and collision are unchanged (a solid disc at 0.5 m), with a lower
    // round plinth on it for the group. The three women stand close together, facing outward.
    const disc = ngon(CX, CZ, 2.55, 22);
    kit.prism(disc, 0.02, 0.5, STONE, STONE, STONE);
    kit.solid(disc, 0.02, 0.5);
    kit.prism(ngon(CX, CZ, 1.2, 14), 0.5, 0.72, TRIM, TRIM, TRIM);
    kit.prism(ngon(CX, CZ, 1.0, 14), 0.72, 0.9, STONE, TRIM, STONE);
    const Y = 0.9;
    const R = 0.58;
    const TAU = Math.PI * 2;
    const base = 0.35;
    const angle = (i: number): number => ((i % 3) / 3) * TAU + base;
    const spot = (i: number, r: number, side: number, y: number): [number, number, number] => {
      const a = angle(i);
      return [CX + Math.cos(a) * r - Math.sin(a) * side, Y + y, CZ + Math.sin(a) * r + Math.cos(a) * side];
    };
    for (let i = 0; i < 3; i++) {
      const a = angle(i);
      const ring = (y: number, f: number, w: number, r = R) => level(CX + Math.cos(a) * r, Y + y, CZ + Math.sin(a) * r, f, w, a);
      // Gown from the hem to the shoulders, then a neck and a round head with a hair knot.
      skin(
        kit,
        [ring(0, 0.3, 0.3), ring(0.5, 0.23, 0.25), ring(1.0, 0.14, 0.17), ring(1.25, 0.15, 0.2), ring(1.42, 0.11, 0.21), ring(1.52, 0.06, 0.07)],
        9,
        BRONZE,
        { first: SHADE },
      );
      skin(kit, [ring(1.5, 0.06, 0.06), ring(1.66, 0.055, 0.055)], 6, PATINA);
      const head = spot(i, R, 0, 1.82);
      ball(kit, head, 0.13, 0.16, 0.12, 8, PATINA, a);
      ball(kit, spot(i, R - 0.1, 0, 1.86), 0.1, 0.1, 0.1, 6, SHADE, a, 3);
      // Drapery folds at the hem and a lighter bodice front.
      for (const k of [-1, 1]) {
        const p0 = spot(i, R + 0.2, k * 0.08, 0.02);
        const p1 = spot(i, R + 0.2, k * 0.22, 0.02);
        const p2 = spot(i, R + 0.34, k * 0.16, 0.02);
        fold(kit, [p0[0], p0[2]], [p1[0], p1[2]], [p2[0], p2[2]], Y, Y + 0.32, k < 0 ? SHADE : BRONZE);
      }
      // Arms: one over the next woman's shoulders, one round her waist, linking the three in a ring.
      const next = (i + 1) % 3;
      const prev = (i + 2) % 3;
      const upper = spot(i, R, 0.2, 1.36);
      const arrive = spot(next, R, -0.2, 1.33);
      const bow = spot(i, R + 0.3, 0.2, 1.3);
      const mid: [number, number, number] = [(upper[0] + arrive[0]) / 2 + (bow[0] - upper[0]) * 0.5, 1.28 + Y - 0.0, (upper[2] + arrive[2]) / 2 + (bow[2] - upper[2]) * 0.5];
      limb(kit, [upper, mid, arrive], [0.065, 0.06, 0.05], 6, BRONZE);
      const lower = spot(i, R, -0.2, 1.3);
      const elbow = spot(i, R + 0.22, -0.3, 1.0);
      const hand = spot(prev, R + 0.1, 0.18, 1.0);
      limb(kit, [lower, elbow, hand], [0.065, 0.055, 0.05], 6, BRONZE);
    }
  },
};
