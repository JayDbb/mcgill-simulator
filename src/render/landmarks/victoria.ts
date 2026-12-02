/**
 * Queen Victoria statue in front of Strathcona Music (FEAT-215.4): a tiered stone pedestal
 * and a dark bronze seated figure. Pedestal lettering and the bronze crest are left off;
 * the head is a plain oval without a crown.
 *
 * Plan: OSM monument way/143873202. Openly licensed photograph
 * (docs/provenance/landmark-references.json).
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type Paint } from "./kit.ts";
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
    // Identity frame in world metres; keep every solid a thick closed mass (no thin bars).
    kit.frame("queen-victoria");
    kit.datum = kit.ground([CX, CZ]);
    const base = rect(CX - 1.55, CX + 1.55, CZ - 1.55, CZ + 1.55);
    const mid = rect(CX - 1.1, CX + 1.1, CZ - 1.1, CZ + 1.1);
    const top = rect(CX - 0.9, CX + 0.9, CZ - 0.9, CZ + 0.9);
    kit.prism(base, 0, 0.4, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(base, 0, 0.4);
    kit.prism(mid, 0.4, 1.75, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(mid, 0.4, 1.75);
    kit.prism(top, 1.75, 2.05, TRIM, TRIM, TRIM);
    // Compact seated bronze: one chair block, one torso, one lap, one head — no thin arm bars.
    kit.prism(rect(CX - 0.5, CX + 0.5, CZ - 0.35, CZ + 0.5), 2.05, 2.45, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.65, CX + 0.65, CZ - 0.05, CZ + 0.65), 2.05, 2.55, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.38, CX + 0.38, CZ - 0.2, CZ + 0.35), 2.45, 3.5, BRONZE, PATINA, BRONZE);
    kit.prism(ngon(CX, CZ + 0.05, 0.24, 12), 3.5, 4.0, BRONZE, BRONZE, BRONZE);
  },
};
