/**
 * The Falcon (1951) by Robert Tait McKenzie (FEAT-215.4): a verdigris-green winged athlete on a
 * sphere atop a grey stone pedestal, south of McLennan Library.
 *
 * Plan: Commons photos (docs/provenance/landmark-references.json). Pedestal lettering is left
 * out. Proportions are exaggerated so the standing figure + raised arm + back-wing read under
 * the pixel look.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type At, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const PEDESTAL: Paint = { surface: "smooth", color: "#9a978f", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#b3b0a6", kind: KIND.bare };
const BRONZE: Paint = { surface: "smooth", color: "#4e7b65", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#80ae98", kind: KIND.bare };

/** South of McLennan south face (z < 14.2) on the library court. */
const CX = -40;
const CZ = 8;

export const falcon: Landmark = {
  name: "the-falcon",
  replaces: [],
  needs: ["way/19912993"],
  build(kit) {
    kit.frame("the-falcon");
    kit.datum = kit.ground([CX, CZ]);
    // Tall dark pedestal — Commons cue.
    kit.prism(rect(CX - 1.35, CX + 1.35, CZ - 1.35, CZ + 1.35), 0, 0.4, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(rect(CX - 1.35, CX + 1.35, CZ - 1.35, CZ + 1.35), 0, 0.4);
    kit.prism(rect(CX - 0.85, CX + 0.85, CZ - 0.6, CZ + 0.6), 0.4, 1.9, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(rect(CX - 0.85, CX + 0.85, CZ - 0.6, CZ + 0.6), 0.4, 1.9);
    // Globe.
    kit.prism(ngon(CX, CZ, 0.55, 16), 1.75, 2.8, BRONZE, BRONZE, BRONZE);
    // Exaggerated mannequin so limbs stay readable at distance.
    // Left / right legs.
    kit.prism(rect(CX - 0.38, CX - 0.08, CZ - 0.14, CZ + 0.14), 2.7, 4.0, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX + 0.08, CX + 0.38, CZ - 0.14, CZ + 0.14), 2.7, 4.0, BRONZE, BRONZE, BRONZE);
    // Pelvis wider than legs.
    kit.prism(rect(CX - 0.45, CX + 0.45, CZ - 0.2, CZ + 0.2), 3.9, 4.45, BRONZE, PATINA, BRONZE);
    // Torso + shoulders (widest).
    kit.prism(rect(CX - 0.4, CX + 0.4, CZ - 0.22, CZ + 0.22), 4.4, 5.6, BRONZE, PATINA, BRONZE);
    kit.prism(rect(CX - 0.55, CX + 0.55, CZ - 0.24, CZ + 0.24), 5.5, 5.95, BRONZE, PATINA, BRONZE);
    // Big head.
    kit.prism(ngon(CX, CZ + 0.05, 0.28, 12), 5.9, 6.55, BRONZE, BRONZE, BRONZE);
    // Raised left arm holding a ring (thick vertical then short horizontal).
    kit.prism(rect(CX - 0.7, CX - 0.42, CZ - 0.12, CZ + 0.12), 5.55, 7.0, BRONZE, BRONZE, BRONZE);
    kit.prism(ngon(CX - 0.56, CZ, 0.22, 10), 6.9, 7.3, PATINA, PATINA, PATINA);
    // Right arm outstretched to the side.
    kit.prism(rect(CX + 0.5, CX + 1.55, CZ - 0.12, CZ + 0.12), 5.55, 5.85, BRONZE, BRONZE, BRONZE);
    // Back wing: two large triangular fans behind the shoulders (negative Z only).
    const wingL: [At, At, At] = [
      [CX - 0.1, 5.4, CZ - 0.2],
      [CX - 1.4, 7.2, CZ - 1.4],
      [CX - 0.1, 6.0, CZ - 0.9],
    ];
    const wingR: [At, At, At] = [
      [CX + 0.1, 5.4, CZ - 0.2],
      [CX + 1.4, 7.2, CZ - 1.4],
      [CX + 0.1, 6.0, CZ - 0.9],
    ];
    kit.triangle(wingL, [0, 0.2, -1], PATINA);
    kit.triangle([wingL[0], wingL[2], wingL[1]], [0, 0.2, 1], BRONZE);
    kit.triangle(wingR, [0, 0.2, -1], PATINA);
    kit.triangle([wingR[0], wingR[2], wingR[1]], [0, 0.2, 1], BRONZE);
    // Thick wing root so the triangles have body.
    kit.prism(rect(CX - 0.2, CX + 0.2, CZ - 0.7, CZ - 0.15), 5.2, 6.3, PATINA, PATINA, BRONZE);
  },
};
