/**
 * The Falcon (1951) by Robert Tait McKenzie (FEAT-215.4): a verdigris bronze falcon, wings raised,
 * perched on a globe atop a grey stone pedestal, south of McLennan Library.
 *
 * Plan: Commons photos (docs/provenance/landmark-references.json). Pedestal lettering is left
 * out. Proportions are exaggerated so the body, hooked beak, tail and raised wings read under
 * the pixel look.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type At, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const PEDESTAL: Paint = { surface: "smooth", color: "#a3a29c", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#8c8b86", kind: KIND.bare };
const BRONZE: Paint = { surface: "smooth", color: "#5f866f", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#82b298", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#456650", kind: KIND.bare };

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
    // Globe: stacked rings.
    kit.prism(ngon(CX, CZ, 0.4, 14), 1.75, 2.0, TRIM, TRIM, TRIM);
    kit.prism(ngon(CX, CZ, 0.55, 14), 2.0, 2.3, BRONZE, BRONZE, BRONZE);
    kit.prism(ngon(CX, CZ, 0.4, 14), 2.3, 2.55, BRONZE, PATINA, BRONZE);
    // The falcon, facing +Z, perched upright on the globe: tail down behind, body and breast,
    // head with a hooked beak, and two swept wings raised in a V. Read as a bird at 8-15 m.
    const ring = (dz: number, r: number, y0: number, y1: number, paint: Paint, top: Paint = paint) =>
      kit.prism(ngon(CX, CZ + dz, r, 10), y0, y1, paint, top, paint);
    ring(-0.1, 0.3, 2.55, 3.15, BRONZE, SHADE);
    ring(-0.05, 0.46, 3.15, 3.85, BRONZE, BRONZE);
    ring(0.05, 0.42, 3.85, 4.45, PATINA, BRONZE);
    ring(0.12, 0.28, 4.45, 4.95, PATINA, PATINA);
    // Beak: a short wedge pointing +Z, and a darker brow ridge.
    kit.prism([[CX - 0.12, CZ + 0.3], [CX + 0.12, CZ + 0.3], [CX, CZ + 0.78]], 4.55, 4.8, SHADE, SHADE, SHADE);
    kit.prism(rect(CX - 0.3, CX + 0.3, CZ + 0.12, CZ + 0.26), 4.78, 4.88, SHADE, SHADE, SHADE);
    // Tail: a long wedge slanting back and down.
    kit.quad([[CX - 0.14, 3.3, CZ - 0.3], [CX + 0.14, 3.3, CZ - 0.3], [CX + 0.38, 2.4, CZ - 1.25], [CX - 0.38, 2.4, CZ - 1.25]], [0, 0.6, -0.8], SHADE);
    kit.quad([[CX - 0.14, 3.3, CZ - 0.3], [CX - 0.38, 2.4, CZ - 1.25], [CX + 0.38, 2.4, CZ - 1.25], [CX + 0.14, 3.3, CZ - 0.3]], [0, -0.6, 0.8], BRONZE);
    // Wings: broad swept quads from the shoulder up and out to a pointed tip, plus a feather tier below.
    for (const k of [1, -1]) {
      const w = (x: number, y: number, z: number): At => [CX + k * x, y, CZ + z];
      const wing: [At, At, At, At] = [w(0.35, 4.3, 0.25), w(0.35, 3.5, -0.55), w(2.1, 5.7, -1.35), w(1.65, 6.0, -0.15)];
      kit.quad(wing, [k * 0.7, 0.6, 0.2], PATINA);
      kit.quad([wing[3], wing[2], wing[1], wing[0]], [-k * 0.7, -0.6, -0.2], BRONZE);
      const tier: [At, At, At, At] = [w(0.4, 3.9, -0.35), w(0.35, 3.3, -0.7), w(1.5, 4.7, -1.6), w(1.95, 5.0, -0.9)];
      kit.quad(tier, [k * 0.7, 0.6, 0.2], BRONZE);
      kit.quad([tier[3], tier[2], tier[1], tier[0]], [-k * 0.7, -0.6, -0.2], SHADE);
    }
  },
};
