/**
 * Queen Victoria statue in front of Strathcona Music (FEAT-215.4): a tiered stone pedestal
 * and a verdigris bronze seated figure. Pedestal lettering and the bronze crest are left off;
 * the head wears a plain crown and veil.
 *
 * Plan: OSM monument way/143873202. Openly licensed photograph
 * (docs/provenance/landmark-references.json).
 */
import { KIND } from "../facades/geometry.ts";
import { rect, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { ball, fold, level, limb, skin } from "./statueForms.ts";

/** Bare paints — weathered stone would add thin snow ledges that read as clipping bars. */
const PEDESTAL: Paint = { surface: "smooth", color: "#cfc9bc", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#b8b2a6", kind: KIND.bare };
/** Verdigris bronze, mid green rather than near-black; stone is the pale grey of the Strathcona wall. */
const BRONZE: Paint = { surface: "smooth", color: "#5f866f", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#7fae94", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#456650", kind: KIND.bare };

const CX = 179.12;
const CZ = -215.7;

export const victoria: Landmark = {
  name: "queen-victoria",
  replaces: [],
  needs: ["way/80263147"],
  build(kit) {
    kit.frame("queen-victoria");
    kit.datum = kit.ground([CX, CZ]);
    // Tall stepped plinth (about 2.9 m): footing, a second step, a tall die and a cornice.
    // Thick closed tiers only: no slabs or thin ledges. Footprints and the tread floor are unchanged.
    const base = rect(CX - 1.5, CX + 1.5, CZ - 1.5, CZ + 1.5);
    const step = rect(CX - 1.28, CX + 1.28, CZ - 1.28, CZ + 1.28);
    const mid = rect(CX - 1.05, CX + 1.05, CZ - 1.05, CZ + 1.05);
    const top = rect(CX - 0.9, CX + 0.9, CZ - 0.9, CZ + 0.9);
    kit.prism(base, 0, 0.45, PEDESTAL, TRIM, PEDESTAL);
    kit.floor(base, 0.45);
    kit.prism(step, 0.45, 0.9, TRIM, PEDESTAL, TRIM);
    kit.floor(step, 0.9);
    kit.prism(mid, 0.9, 2.6, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(mid, 0.45, 2.6);
    kit.prism(top, 2.6, 2.95, TRIM, TRIM, TRIM);
    // Seated figure facing +Z: a tall throne back with a stepped crest, a seat, a gathered gown with
    // folds falling over the knees, a rounded torso, veil, crown, sceptre (+X) and orb (-X). No crest.
    const Y = 2.95;
    const N = 10;
    const at = (s: number, y: number, f: number): [number, number, number] => [CX + s, Y + y, CZ + f];
    const ring = (y: number, a: number, b: number, f = 0) => level(CX, Y + y, CZ + f, a, b, Math.PI / 2);
    // Throne: back with a stepped arched crest, seat block and two low arms.
    kit.prism(rect(CX - 0.62, CX + 0.62, CZ - 0.64, CZ - 0.36), Y, Y + 1.9, BRONZE, BRONZE, SHADE);
    kit.prism(rect(CX - 0.5, CX + 0.5, CZ - 0.64, CZ - 0.38), Y + 1.9, Y + 2.2, BRONZE, PATINA, SHADE);
    kit.prism(rect(CX - 0.3, CX + 0.3, CZ - 0.64, CZ - 0.4), Y + 2.2, Y + 2.42, BRONZE, PATINA, BRONZE);
    kit.prism(rect(CX - 0.6, CX + 0.6, CZ - 0.36, CZ + 0.55), Y, Y + 0.48, BRONZE, SHADE, BRONZE);
    for (const k of [-1, 1]) {
      kit.prism(rect(CX + k * 0.5 - 0.1, CX + k * 0.5 + 0.1, CZ - 0.36, CZ + 0.4), Y + 0.48, Y + 0.88, SHADE, BRONZE, SHADE);
    }
    // Torso: gown from the seat to the shoulders, narrow waist, and a high neck.
    skin(
      kit,
      [ring(0.45, 0.34, 0.46, -0.1), ring(0.85, 0.27, 0.34, -0.12), ring(1.2, 0.26, 0.31, -0.12), ring(1.5, 0.27, 0.45, -0.12), ring(1.66, 0.22, 0.36, -0.12), ring(1.75, 0.12, 0.13, -0.12)],
      N,
      BRONZE,
      { first: SHADE },
    );
    // Lap and thighs, shins down to the footstool, and the gown spread over them in folds.
    for (const k of [-1, 1]) {
      limb(kit, [at(k * 0.2, 0.72, -0.15), at(k * 0.22, 0.7, 0.35), at(k * 0.22, 0.62, 0.68)], [0.24, 0.22, 0.2], N, BRONZE, { last: BRONZE });
      limb(kit, [at(k * 0.22, 0.62, 0.7), at(k * 0.22, 0.2, 0.74)], [0.19, 0.16], 8, SHADE);
      ball(kit, at(k * 0.22, 0.1, 0.8), 0.18, 0.1, 0.12, 6, SHADE, Math.PI / 2, 2);
    }
    fold(kit, [CX - 0.5, CZ + 0.45], [CX - 0.15, CZ + 0.85], [CX - 0.45, CZ + 0.95], Y + 0.02, Y + 0.7, SHADE);
    fold(kit, [CX - 0.1, CZ + 0.5], [CX + 0.1, CZ + 0.9], [CX + 0.0, CZ + 1.0], Y + 0.02, Y + 0.62, BRONZE);
    fold(kit, [CX + 0.15, CZ + 0.5], [CX + 0.5, CZ + 0.85], [CX + 0.45, CZ + 0.95], Y + 0.02, Y + 0.7, SHADE);
    // Head, hair, veil falling behind, and a banded crown with five points.
    ball(kit, at(0, 2.0, -0.1), 0.2, 0.26, 0.19, 10, PATINA, Math.PI / 2);
    ball(kit, at(0, 2.02, -0.2), 0.17, 0.2, 0.18, 7, SHADE, Math.PI / 2);
    kit.quad([at(-0.2, 2.15, -0.32), at(0.2, 2.15, -0.32), at(0.45, 1.1, -0.5), at(-0.45, 1.1, -0.5)], [0, 0.2, -1], PATINA);
    kit.quad([at(-0.2, 2.15, -0.32), at(0.2, 2.15, -0.32), at(0.45, 1.1, -0.5), at(-0.45, 1.1, -0.5)], [0, -0.2, 1], SHADE);
    skin(kit, [ring(2.2, 0.21, 0.2, -0.1), ring(2.34, 0.2, 0.19, -0.1)], N, BRONZE, { last: SHADE });
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * Math.PI * 2;
      const x = Math.cos(t) * 0.17;
      const z = -0.1 + Math.sin(t) * 0.17;
      limb(kit, [at(x, 2.34, z), at(x, 2.52, z)], [0.055, 0.015], 4, PATINA, { last: PATINA });
    }
    // Right arm (+X) bent up to a long sceptre topped by an orb; left arm (-X) across the lap with an orb.
    limb(kit, [at(0.42, 1.52, -0.12), at(0.52, 1.1, 0.05), at(0.4, 1.2, 0.36)], [0.11, 0.09, 0.07], 8, BRONZE, { first: BRONZE });
    ball(kit, at(0.4, 1.2, 0.4), 0.08, 0.08, 0.08, 6, PATINA, 0, 2);
    limb(kit, [at(0.4, 0.6, 0.4), at(0.4, 2.3, 0.4)], [0.035, 0.03], 6, SHADE, { first: SHADE });
    ball(kit, at(0.4, 2.42, 0.4), 0.11, 0.11, 0.11, 7, PATINA, 0, 3);
    limb(kit, [at(-0.42, 1.52, -0.12), at(-0.52, 1.1, 0.05), at(-0.34, 0.98, 0.34)], [0.11, 0.09, 0.07], 8, BRONZE, { first: BRONZE });
    ball(kit, at(-0.3, 1.08, 0.4), 0.12, 0.12, 0.12, 7, PATINA, 0, 3);
  },
};
