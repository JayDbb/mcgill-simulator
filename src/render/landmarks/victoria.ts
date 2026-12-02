/**
 * Queen Victoria statue in front of Strathcona Music (FEAT-215.4): a tiered stone pedestal
 * and a verdigris bronze seated figure. Pedestal lettering and the bronze crest are left off;
 * the head wears a plain crown and veil.
 *
 * Plan: OSM monument way/143873202. Openly licensed photograph
 * (docs/provenance/landmark-references.json).
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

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
    kit.solid(step, 0.45, 0.9);
    kit.prism(mid, 0.9, 2.6, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(mid, 0.45, 2.6);
    kit.prism(top, 2.6, 2.95, TRIM, TRIM, TRIM);
    // Seated figure facing +Z: tall throne back, seat and arm blocks, skirts spilling forward,
    // torso, veil, crown, sceptre in the right hand (+X) and orb in the left. Plain shapes, no crest.
    const Y = 2.95;
    kit.prism(rect(CX - 0.6, CX + 0.6, CZ - 0.62, CZ - 0.3), Y, Y + 2.05, SHADE, BRONZE, SHADE);
    kit.prism(rect(CX - 0.46, CX + 0.46, CZ - 0.66, CZ - 0.55), Y + 2.05, Y + 2.3, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.6, CX + 0.6, CZ - 0.3, CZ + 0.5), Y, Y + 0.5, BRONZE, SHADE, BRONZE);
    kit.prism(rect(CX - 0.68, CX - 0.5, CZ - 0.3, CZ + 0.4), Y + 0.5, Y + 0.85, SHADE, BRONZE, SHADE);
    kit.prism(rect(CX + 0.5, CX + 0.68, CZ - 0.3, CZ + 0.4), Y + 0.5, Y + 0.85, SHADE, BRONZE, SHADE);
    // Skirts: a lap and a flare falling to the front of the seat.
    kit.prism(rect(CX - 0.52, CX + 0.52, CZ - 0.1, CZ + 0.85), Y + 0.5, Y + 0.95, BRONZE, PATINA, BRONZE);
    kit.prism(rect(CX - 0.6, CX + 0.6, CZ + 0.5, CZ + 0.95), Y, Y + 0.5, SHADE, BRONZE, SHADE);
    // Torso, shoulders, neck and head.
    kit.prism(ngon(CX, CZ - 0.05, 0.4, 10), Y + 0.95, Y + 1.6, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.52, CX + 0.52, CZ - 0.3, CZ + 0.2), Y + 1.4, Y + 1.7, BRONZE, PATINA, BRONZE);
    kit.prism(ngon(CX, CZ - 0.05, 0.28, 10), Y + 1.7, Y + 2.15, PATINA, PATINA, PATINA);
    // Veil falling behind the head, then the crown on top.
    kit.prism(rect(CX - 0.34, CX + 0.34, CZ - 0.34, CZ - 0.2), Y + 0.9, Y + 2.0, PATINA, PATINA, PATINA);
    kit.prism(ngon(CX, CZ - 0.05, 0.3, 8), Y + 2.15, Y + 2.3, SHADE, BRONZE, SHADE);
    kit.prism(ngon(CX, CZ - 0.05, 0.22, 5), Y + 2.3, Y + 2.52, PATINA, PATINA, PATINA);
    // Arms: right forearm up to a long sceptre with a small orb; left forearm across the lap with an orb.
    kit.prism(rect(CX + 0.38, CX + 0.62, CZ + 0.1, CZ + 0.4), Y + 1.0, Y + 1.4, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX + 0.5, CX + 0.6, CZ + 0.4, CZ + 0.5), Y + 0.7, Y + 2.35, SHADE, PATINA, SHADE);
    kit.prism(ngon(CX + 0.55, CZ + 0.45, 0.12, 6), Y + 2.35, Y + 2.55, PATINA, PATINA, PATINA);
    kit.prism(rect(CX - 0.6, CX - 0.34, CZ + 0.1, CZ + 0.45), Y + 0.95, Y + 1.25, BRONZE, BRONZE, BRONZE);
    kit.prism(ngon(CX - 0.5, CZ + 0.5, 0.13, 6), Y + 0.95, Y + 1.28, PATINA, PATINA, PATINA);
  },
};
