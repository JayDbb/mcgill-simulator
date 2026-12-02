/**
 * The Falcon (1951) by Robert Tait McKenzie (FEAT-215.4): a dark bronze winged athlete on a
 * sphere atop a dark stone pedestal, south of McLennan Library.
 *
 * Plan: Commons photos (docs/provenance/landmark-references.json). Pedestal lettering and fine
 * anatomy are left out. The silhouette must read as a standing person with a back-wing, not a T.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const PEDESTAL: Paint = { surface: "smooth", color: "#2a2a2e", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#3a3a40", kind: KIND.bare };
const BRONZE: Paint = { surface: "smooth", color: "#243428", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#3a5642", kind: KIND.bare };

/** South of McLennan south face (z < 14.2) on the library court. */
const CX = -40;
const CZ = 8;

export const falcon: Landmark = {
  name: "the-falcon",
  replaces: [],
  build(kit) {
    kit.frame("the-falcon");
    kit.datum = kit.ground([CX, CZ]);
    // Pedestal: wide base, taller dark plinth — matches Commons.
    kit.prism(rect(CX - 1.2, CX + 1.2, CZ - 1.2, CZ + 1.2), 0, 0.35, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(rect(CX - 1.2, CX + 1.2, CZ - 1.2, CZ + 1.2), 0, 0.35);
    kit.prism(rect(CX - 0.75, CX + 0.75, CZ - 0.55, CZ + 0.55), 0.35, 1.7, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(rect(CX - 0.75, CX + 0.75, CZ - 0.55, CZ + 0.55), 0.35, 1.7);
    // Globe under the feet.
    kit.prism(ngon(CX, CZ, 0.48, 16), 1.55, 2.45, BRONZE, BRONZE, BRONZE);
    // Humanoid stack: feet → calves → thighs → pelvis → torso → head.
    kit.prism(rect(CX - 0.3, CX - 0.05, CZ - 0.1, CZ + 0.1), 2.35, 2.55, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX + 0.05, CX + 0.3, CZ - 0.1, CZ + 0.1), 2.35, 2.55, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.26, CX - 0.04, CZ - 0.1, CZ + 0.1), 2.55, 3.45, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX + 0.04, CX + 0.26, CZ - 0.1, CZ + 0.1), 2.55, 3.45, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.34, CX + 0.34, CZ - 0.16, CZ + 0.16), 3.35, 3.75, BRONZE, PATINA, BRONZE);
    kit.prism(rect(CX - 0.3, CX + 0.3, CZ - 0.18, CZ + 0.18), 3.7, 4.85, BRONZE, PATINA, BRONZE);
    kit.prism(ngon(CX, CZ + 0.04, 0.19, 10), 4.85, 5.35, BRONZE, BRONZE, BRONZE);
    // Raised arm (with ring) and side arm — thin, different heights, not a crossbar.
    kit.box(CX - 0.22, CX - 0.08, CZ - 0.08, CZ + 0.08, 4.5, 5.4, BRONZE, BRONZE);
    kit.box(CX - 0.55, CX - 0.18, CZ - 0.08, CZ + 0.08, 5.2, 5.4, BRONZE, BRONZE);
    kit.prism(ngon(CX - 0.55, CZ, 0.14, 8), 5.3, 5.55, PATINA, PATINA, PATINA);
    kit.box(CX + 0.28, CX + 1.05, CZ - 0.07, CZ + 0.07, 4.35, 4.52, BRONZE, BRONZE);
    // Wing behind the back only (negative Z): rises and spreads away from the body.
    kit.prism(rect(CX - 0.08, CX + 0.08, CZ - 0.45, CZ - 0.15), 3.8, 5.1, PATINA, PATINA, BRONZE);
    kit.prism(rect(CX - 0.5, CX + 0.5, CZ - 0.9, CZ - 0.4), 4.1, 5.35, PATINA, PATINA, BRONZE);
    kit.prism(rect(CX - 0.85, CX + 0.85, CZ - 1.25, CZ - 0.75), 4.4, 5.5, PATINA, BRONZE, BRONZE);
  },
};
