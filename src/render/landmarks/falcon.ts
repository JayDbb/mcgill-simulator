/**
 * The Falcon (1951) by Robert Tait McKenzie (FEAT-215.4): a dark bronze winged figure on a
 * sphere atop a dark stone pedestal, behind the Redpath–McLennan library complex.
 *
 * Plan: Commons object location near OSM node/11837836601. Openly licensed photographs
 * (docs/provenance/landmark-references.json). Pedestal lettering and fine anatomy are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const PEDESTAL: Paint = { surface: "smooth", color: "#2a2a2e", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#3a3a40", kind: KIND.bare };
const BRONZE: Paint = { surface: "smooth", color: "#2e3a30", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#3a5a48", kind: KIND.bare };

/**
 * South of McLennan (Commons lat/lon lands inside the McLennan footprint in our frame).
 * Placed on the paved court just outside the south face so the sculpture is walkable.
 */
const CX = -40;
const CZ = 8;

export const falcon: Landmark = {
  name: "the-falcon",
  replaces: [],
  build(kit) {
    kit.frame("the-falcon");
    kit.datum = kit.ground([CX, CZ]);
    const base = rect(CX - 1.1, CX + 1.1, CZ - 1.1, CZ + 1.1);
    const plinth = rect(CX - 0.7, CX + 0.7, CZ - 0.55, CZ + 0.55);
    kit.prism(base, 0, 0.35, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(base, 0, 0.35);
    kit.prism(plinth, 0.35, 1.55, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(plinth, 0.35, 1.55);
    // Sphere the figure stands on.
    const ball = ngon(CX, CZ, 0.38, 14);
    kit.prism(ball, 1.55, 2.25, BRONZE, BRONZE, BRONZE);
    // Legs / torso / head as fused upright masses.
    kit.prism(rect(CX - 0.22, CX + 0.22, CZ - 0.18, CZ + 0.18), 2.2, 3.5, BRONZE, PATINA, BRONZE);
    kit.prism(rect(CX - 0.32, CX + 0.32, CZ - 0.22, CZ + 0.22), 3.5, 4.55, BRONZE, PATINA, BRONZE);
    kit.prism(ngon(CX, CZ, 0.22, 10), 4.55, 5.05, BRONZE, BRONZE, BRONZE);
    // Outstretched arms (simple bars) and a wing plane behind the torso.
    kit.box(CX - 1.35, CX - 0.3, CZ - 0.08, CZ + 0.08, 4.0, 4.25, BRONZE, BRONZE);
    kit.box(CX + 0.3, CX + 1.35, CZ - 0.08, CZ + 0.08, 4.05, 4.3, BRONZE, BRONZE);
    const wing = rect(CX - 0.15, CX + 0.15, CZ - 0.95, CZ + 0.35);
    kit.prism(wing, 3.6, 5.1, PATINA, PATINA, BRONZE);
  },
};
