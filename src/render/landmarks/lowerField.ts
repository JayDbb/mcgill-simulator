/**
 * Furniture of the Lower Field lawn (OSM way/19912775, which already draws the grass): the white
 * football goalpost seen on the lawn in the summer photograph of the Redpath Museum.
 *
 * Verified: the lawn outline. Approximated: the goalpost's place (inside the lawn, away from the
 * paths) and orientation (crossbar parallel to the lawn's north-west edge, which runs along the
 * Museum front), its proportions (5.6 m between uprights, crossbar at 3 m, uprights to about 9 m)
 * and the tilted base legs. It has no collision: the posts are thin and walkable through.
 */
import { KIND } from "../facades/geometry.ts";
import type { Kit, P2, Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

/** Foot of the goalpost, local x, z in metres. */
export const GOALPOST: P2 = [-52, -31];
/** World direction of the crossbar, along the lawn's north-west edge. */
const AXIS: P2 = [68, -51];

const WHITE: Paint = { surface: "smooth", color: "#f1f1ec", kind: KIND.bare };

export const lowerField: Landmark = {
  name: "lower-field",
  replaces: [],
  build(kit: Kit) {
    kit.frame("lower-field", AXIS);
    const [s, d] = kit.toFrame(GOALPOST);
    kit.datum = kit.ground([s, d]);
    const half = 2.8;
    const tube = 0.1;
    const box = (s0: number, s1: number, d0: number, d1: number, y0: number, y1: number): void =>
      kit.box(s0, s1, d0, d1, y0, y1, WHITE);
    // Uprights, crossbar and the post that carries them, set back from the goal line.
    for (const side of [-1, 1]) box(s + side * half - tube, s + side * half + tube, d - tube, d + tube, 3, 9);
    box(s - half, s + half, d - tube, d + tube, 2.93, 3.07);
    box(s - tube * 1.4, s + tube * 1.4, d - 0.9, d - 0.9 + tube * 2.8, 0, 3);
    box(s - tube, s + tube, d - 0.9, d, 2.95, 3.05);
    // The base: a low rectangular frame and the two raked legs of the crossbar.
    box(s - half, s + half, d - 1.5 - tube, d - 1.5 + tube, 0, 0.14);
    for (const side of [-1, 1]) {
      box(s + side * half - tube, s + side * half + tube, d - 1.5, d, 0, 0.14);
      box(s + side * half - tube, s + side * half + tube, d - tube, d + tube, 0, 3);
    }
  },
};
