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
import type { Landmark } from "./landmark.ts";

/** Bare paints — weathered stone would add thin snow ledges that read as clipping bars. */
const PEDESTAL: Paint = { surface: "smooth", color: "#cfc9bc", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#b8b2a6", kind: KIND.bare };
const BRONZE: Paint = { surface: "smooth", color: "#3a3428", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#4a5a48", kind: KIND.bare };

const CX = 179.12;
const CZ = -215.7;

export const victoria: Landmark = {
  name: "queen-victoria",
  replaces: [],
  needs: ["way/80263147"],
  build(kit) {
    kit.frame("queen-victoria");
    kit.datum = kit.ground([CX, CZ]);
    // Thick closed tiers only — no slabs or thin ledges.
    const base = rect(CX - 1.5, CX + 1.5, CZ - 1.5, CZ + 1.5);
    const mid = rect(CX - 1.05, CX + 1.05, CZ - 1.05, CZ + 1.05);
    const top = rect(CX - 0.85, CX + 0.85, CZ - 0.85, CZ + 0.85);
    kit.prism(base, 0, 0.45, PEDESTAL, TRIM, PEDESTAL);
    kit.floor(base, 0.45);
    kit.prism(mid, 0.45, 1.8, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(mid, 0.45, 1.8);
    kit.prism(top, 1.8, 2.1, TRIM, TRIM, TRIM);
    // One chair volume, one torso, one head — fused masses, no arm bars.
    kit.prism(rect(CX - 0.6, CX + 0.6, CZ - 0.15, CZ + 0.6), 2.1, 2.65, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.4, CX + 0.4, CZ - 0.25, CZ + 0.35), 2.5, 3.55, BRONZE, PATINA, BRONZE);
    kit.prism(ngon(CX, CZ + 0.05, 0.26, 12), 3.55, 4.05, BRONZE, BRONZE, BRONZE);
  },
};
