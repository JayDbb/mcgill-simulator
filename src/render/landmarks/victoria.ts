/**
 * Queen Victoria statue in front of Strathcona Music (FEAT-215.4): a tiered stone pedestal
 * and a dark bronze seated figure. Pedestal lettering and the bronze crest are left off;
 * the head is a plain oval without a crown.
 *
 * Plan: OSM monument way/143873202. Openly licensed photograph
 * (docs/provenance/landmark-references.json).
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type Kit, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";

const PEDESTAL: Paint = stone("greystone", "#cfc9bc");
const TRIM: Paint = stone("smooth", "#b8b2a6");
const BRONZE: Paint = { surface: "smooth", color: "#3a3428", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#4a5a48", kind: KIND.bare };

const CX = 179.12;
const CZ = -215.7;

export const victoria: Landmark = {
  name: "queen-victoria",
  replaces: [],
  build(kit) {
    kit.frame("queen-victoria");
    kit.datum = kit.ground([CX, CZ]);
    // Tiered pedestal.
    kit.prism(rect(CX - 1.6, CX + 1.6, CZ - 1.6, CZ + 1.6), 0, 0.45, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(rect(CX - 1.6, CX + 1.6, CZ - 1.6, CZ + 1.6), 0, 0.45);
    kit.prism(rect(CX - 1.15, CX + 1.15, CZ - 1.15, CZ + 1.15), 0.45, 1.85, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(rect(CX - 1.15, CX + 1.15, CZ - 1.15, CZ + 1.15), 0.45, 1.85);
    kit.prism(rect(CX - 0.95, CX + 0.95, CZ - 0.95, CZ + 0.95), 1.85, 2.15, TRIM, TRIM, TRIM);
    // Seated figure: blocky bronze masses (no crest, no lettering, no crown).
    kit.prism(rect(CX - 0.55, CX + 0.55, CZ - 0.45, CZ + 0.55), 2.15, 2.55, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.4, CX + 0.4, CZ - 0.25, CZ + 0.35), 2.55, 3.55, BRONZE, PATINA, BRONZE);
    // Lap and skirt.
    kit.prism(rect(CX - 0.7, CX + 0.7, CZ - 0.15, CZ + 0.7), 2.15, 2.7, BRONZE, BRONZE, BRONZE);
    // Arms / shoulders.
    kit.prism(rect(CX - 0.75, CX - 0.35, CZ - 0.1, CZ + 0.35), 2.9, 3.45, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX + 0.35, CX + 0.75, CZ - 0.1, CZ + 0.35), 2.9, 3.45, BRONZE, BRONZE, BRONZE);
    // Head as a plain oval mass.
    kit.prism(ngon(CX, CZ + 0.05, 0.22, 10), 3.55, 4.05, BRONZE, BRONZE, BRONZE);
  },
};
