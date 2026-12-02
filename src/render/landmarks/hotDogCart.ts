/**
 * The campus hot-dog cart that usually sits at the Y-intersection (FEAT-215.7): a small New
 * York-style cart on the paving at the edge of the Y plaza circle, off the walking line and not
 * on Lower Field grass. No lettering, logos or crests.
 *
 * Place: `Y_PLAZA` in the ground layer (~x -75.5, z -99). The cart sits on the south-east rim of
 * that circle. Proportions are approximated from campus descriptions; no usable openly licensed
 * photograph of the cart alone was found (docs/provenance/landmark-references.json).
 */
import { KIND } from "../facades/geometry.ts";
import { Y_PLAZA } from "../layers/ground/edges.ts";
import { ccw, rect, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

/** On the plaza paving, south-east of centre, clear of the avenue midline. */
export const CART_AT: P2 = [Y_PLAZA.x + 6.4, Y_PLAZA.z + 4.8];

const BODY: Paint = { surface: "smooth", color: "#c9ced4", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#8a9098", kind: KIND.bare };
const WHEEL: Paint = { surface: "smooth", color: "#1c1e22", kind: KIND.bare };
const UMBRELLA: Paint = { surface: "smooth", color: "#2f5f9e", kind: KIND.bare };
const POLE: Paint = { surface: "smooth", color: "#6a7078", kind: KIND.bare };

export const hotDogCart: Landmark = {
  name: "hot-dog-cart",
  replaces: [],
  // The Y sits on the avenue to Arts; skip the cart on empty test packs.
  needs: ["way/21340756"],
  build(kit) {
    kit.frame("hot-dog-cart");
    const [x, z] = CART_AT;
    kit.datum = kit.ground(CART_AT);
    const halfL = 1.05;
    const halfW = 0.55;
    const deck = 1.05;
    const top = deck + 0.55;
    const body = ccw(rect(x - halfL, x + halfL, z - halfW, z + halfW));
    // Drawn lids cover the collision solid (deck top at `top`).
    kit.prism(body, 0.35, deck, BODY, TRIM, BODY);
    kit.prism(body, deck, top, TRIM, BODY, TRIM);
    kit.solid(body, 0.35, top);

    for (const [sx, sz] of [
      [-0.75, -0.62],
      [0.75, -0.62],
      [-0.75, 0.62],
      [0.75, 0.62],
    ] as const) {
      const wheel = ccw(rect(x + sx - 0.12, x + sx + 0.12, z + sz - 0.08, z + sz + 0.08));
      kit.prism(wheel, 0, 0.38, WHEEL, WHEEL, WHEEL);
    }

    const pole = ccw(rect(x - 0.04, x + 0.04, z - 0.04, z + 0.04));
    kit.prism(pole, top, top + 1.15, POLE, POLE, POLE);
    // Low-poly umbrella canopy (cheap triangles).
    const canopyR = 1.15;
    const canopyY = top + 1.15;
    const ring: P2[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ring.push([x + Math.cos(a) * canopyR, z + Math.sin(a) * canopyR]);
    }
    kit.cap(ccw(ring), canopyY, UMBRELLA);
    kit.dome(x, z, canopyR * 0.95, canopyY - 0.05, 0.22, UMBRELLA, 8, 2);
  },
};
