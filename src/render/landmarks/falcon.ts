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
import { ball, level, limb, skin } from "./statueForms.ts";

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
    // Same figure as before (exaggerated athlete, raised ring arm, side arm), now with rounded
    // limbs: tapered legs, a waisted torso, a head with a neck and a ring held overhead.
    const N = 9;
    const ring = (y: number, a: number, b: number, dz = 0) => level(CX, y, CZ + dz, a, b);
    for (const k of [-1, 1]) {
      limb(kit, [[CX + k * 0.25, 2.75, CZ], [CX + k * 0.23, 3.4, CZ + 0.02], [CX + k * 0.21, 4.05, CZ]], [0.15, 0.13, 0.15], N, BRONZE, { first: BRONZE });
    }
    skin(
      kit,
      [ring(3.95, 0.34, 0.2), ring(4.45, 0.36, 0.22), ring(4.95, 0.33, 0.2), ring(5.5, 0.4, 0.23), ring(5.88, 0.2, 0.15), ring(5.98, 0.1, 0.1)],
      10,
      BRONZE,
      { first: BRONZE },
    );
    skin(kit, [ring(5.9, 0.1, 0.1), ring(6.2, 0.09, 0.09)], 6, PATINA);
    ball(kit, [CX, 6.4, CZ + 0.04], 0.26, 0.32, 0.25, 10, PATINA, 0, 4);
    // Raised left arm holding a ring overhead; right arm outstretched to the side.
    limb(kit, [[CX - 0.5, 5.65, CZ], [CX - 0.7, 6.3, CZ], [CX - 0.58, 6.95, CZ]], [0.17, 0.14, 0.11], 8, BRONZE, { first: BRONZE });
    skin(kit, [level(CX - 0.56, 6.9, CZ, 0.22, 0.22), level(CX - 0.56, 7.3, CZ, 0.22, 0.22)], 10, PATINA);
    limb(kit, [[CX + 0.45, 5.65, CZ], [CX + 1.0, 5.8, CZ], [CX + 1.55, 5.75, CZ]], [0.16, 0.12, 0.09], 8, BRONZE, { first: BRONZE, last: PATINA });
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
    // A shorter second tier of feathers under each wing, for a stepped wing edge.
    for (const k of [-1, 1]) {
      const tier: [At, At, At] = [
        [CX + k * 0.1, 5.2, CZ - 0.25],
        [CX + k * 1.25, 6.2, CZ - 1.5],
        [CX + k * 0.1, 5.6, CZ - 1.0],
      ];
      kit.triangle(tier, [0, 0.2, -1], BRONZE);
      kit.triangle([tier[0], tier[2], tier[1]], [0, 0.2, 1], PATINA);
    }
    // Thick wing root so the triangles have body.
    kit.prism(rect(CX - 0.2, CX + 0.2, CZ - 0.7, CZ - 0.15), 5.2, 6.3, PATINA, PATINA, BRONZE);
  },
};
