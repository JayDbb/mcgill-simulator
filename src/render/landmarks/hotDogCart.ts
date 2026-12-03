/**
 * The campus hot-dog cart that usually sits at the Y-intersection (FEAT-215.7): a folding
 * table stand on the paving at the edge of the Y plaza circle, off the walking line and not
 * on Lower Field grass. No lettering, logos or crests.
 *
 * Place: `Y_PLAZA` in the ground layer (~x -75.5, z -99). The cart sits on the south-east rim of
 * that circle. Rebuilt from an owner-supplied photo (private, not in repo): black folding table,
 * two grey coolers and two red umbrellas (docs/provenance/landmark-references.json).
 */
import { KIND } from "../facades/geometry.ts";
import { Y_PLAZA } from "../layers/ground/edges.ts";
import { ccw, rect, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

/** On the plaza paving, south-east of centre, clear of the avenue midline. */
export const CART_AT: P2 = [Y_PLAZA.x + 6.4, Y_PLAZA.z + 4.8];

const TABLE: Paint = { surface: "smooth", color: "#1d1f24", kind: KIND.bare };
const COOLER: Paint = { surface: "smooth", color: "#858b93", kind: KIND.bare };
const COOLER_LID: Paint = { surface: "smooth", color: "#a3a9b0", kind: KIND.bare };
const TRAY: Paint = { surface: "smooth", color: "#c8603c", kind: KIND.bare };
const UMBRELLA: Paint = { surface: "smooth", color: "#d63a36", kind: KIND.bare };
const GRILL: Paint = { surface: "smooth", color: "#3a3d42", kind: KIND.bare };
const POLE: Paint = { surface: "smooth", color: "#2a2d33", kind: KIND.bare };

export const hotDogCart: Landmark = {
  name: "hot-dog-cart",
  replaces: [],
  // The Y sits on the avenue to Arts; skip the cart on empty test packs.
  needs: ["way/21340756"],
  build(kit) {
    kit.frame("hot-dog-cart");
    const [x, z] = CART_AT;
    kit.datum = kit.ground(CART_AT);
    // Owner photo "the hotdag stand thats at the Y" (private, not in repo): two long black folding
    // tables in a row, big grey chest coolers, a tray and condiment bottles, shaded by two big red
    // umbrellas on weighted square bases, one at the front edge and one set back to the right.
    const halfL = 2.1;
    const halfW = 0.42;
    const deck = 0.74;
    const table = (cz: number, l0: number, l1: number): void => {
      const top = ccw(rect(x + l0, x + l1, z + cz - halfW, z + cz + halfW));
      kit.prism(top, deck - 0.05, deck, TABLE, TABLE, TABLE);
      for (const lx of [l0 + 0.1, l1 - 0.1]) {
        for (const lz of [cz - halfW + 0.06, cz + halfW - 0.06]) {
          kit.prism(ccw(rect(x + lx - 0.035, x + lx + 0.035, z + lz - 0.035, z + lz + 0.035)), 0, deck - 0.05, POLE, POLE, POLE);
        }
      }
    };
    table(0, -halfL, halfL);
    table(-1.3, -0.6, 1.8);
    for (const [cx, cz, h] of [[-1.2, 0, 0.42], [0.8, 0, 0.62], [0.5, -1.3, 0.42]] as const) {
      const box = ccw(rect(x + cx - 0.46, x + cx + 0.46, z + cz - 0.3, z + cz + 0.3));
      kit.prism(box, deck, deck + h, COOLER, COOLER_LID, COOLER);
    }
    // Grill box and a rack behind the coolers, a bin and a planter on the paving beside the stand.
    kit.prism(ccw(rect(x + 0.9, x + 1.6, z - 1.35, z - 0.95)), deck, deck + 0.5, GRILL, GRILL, GRILL);
    kit.prism(ccw(rect(x + 2.5, x + 3.0, z - 0.2, z + 0.3)), 0, 0.85, GRILL, GRILL, GRILL);
    kit.prism(ccw(rect(x + 3.4, x + 3.9, z - 0.25, z + 0.25)), 0, 0.4, GRILL, TRAY, GRILL);
    kit.prism(ccw(rect(x - 0.4, x - 0.05, z - 0.2, z + 0.2)), deck, deck + 0.1, TRAY, TRAY, TRAY);
    for (let i = 0; i < 6; i++) {
      const bx = x + 1.5 + i * 0.1;
      kit.prism(ccw(rect(bx - 0.03, bx + 0.03, z + 0.3, z + 0.36)), deck, deck + 0.22, i % 2 ? TRAY : UMBRELLA, TRAY, TRAY);
    }

    // Two red umbrellas, wide and shallow, each on a black pole with a square base.
    for (const [ux, uz, r, h] of [[-0.7, 0.55, 1.9, 2.3], [1.5, -1.3, 1.5, 2.1]] as const) {
      const px = x + ux;
      const pz = z + uz;
      kit.prism(ccw(rect(px - 0.3, px + 0.3, pz - 0.3, pz + 0.3)), 0, 0.07, POLE, POLE, POLE);
      kit.prism(ccw(rect(px - 0.03, px + 0.03, pz - 0.03, pz + 0.03)), 0.07, h, POLE, POLE, POLE);
      const ring: P2[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ring.push([px + Math.cos(a) * r, pz + Math.sin(a) * r]);
      }
      kit.cap(ccw(ring), h, UMBRELLA);
      kit.dome(px, pz, r * 0.97, h - 0.02, 0.7, UMBRELLA, 8, 3);
    }
  },
};
