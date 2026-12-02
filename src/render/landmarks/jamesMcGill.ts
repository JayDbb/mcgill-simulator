/**
 * James McGill statue (FEAT-215.4): a dark bronze walking figure in a coat and tricorn hat,
 * cane in one hand, on a rough grey stone pedestal near Lower Field / Arts.
 *
 * Plan: Commons GPS on the photograph (docs/provenance/landmark-references.json). Pedestal
 * lettering and the bronze plaque are left out. Proportions are exaggerated so the stride,
 * coat, hat and cane read under the pixel look.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const PEDESTAL: Paint = { surface: "smooth", color: "#a8a298", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#8e887e", kind: KIND.bare };
const BRONZE: Paint = { surface: "smooth", color: "#2a2820", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#3a4838", kind: KIND.bare };

/** Commons GPS on the Jeangagnon statue photograph. */
const CX = 21.1;
const CZ = -46.57;

export const jamesMcGill: Landmark = {
  name: "james-mcgill",
  replaces: [],
  needs: ["way/143798969"],
  build(kit) {
    kit.frame("james-mcgill");
    kit.datum = kit.ground([CX, CZ]);
    // Rough-hewn multi-tier pedestal — Commons cue (no plaque text).
    kit.prism(rect(CX - 1.4, CX + 1.4, CZ - 1.4, CZ + 1.4), 0, 0.45, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(rect(CX - 1.4, CX + 1.4, CZ - 1.4, CZ + 1.4), 0, 0.45);
    kit.prism(rect(CX - 1.05, CX + 1.05, CZ - 1.05, CZ + 1.05), 0.4, 1.55, PEDESTAL, TRIM, PEDESTAL);
    kit.solid(rect(CX - 1.05, CX + 1.05, CZ - 1.05, CZ + 1.05), 0.4, 1.55);
    kit.prism(rect(CX - 0.85, CX + 0.85, CZ - 0.85, CZ + 0.85), 1.5, 2.05, TRIM, TRIM, TRIM);
    // Walking figure facing +X (toward Burnside in the Commons shot).
    // Striding legs.
    kit.prism(rect(CX - 0.55, CX - 0.15, CZ - 0.16, CZ + 0.16), 2.0, 3.55, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX + 0.05, CX + 0.55, CZ - 0.16, CZ + 0.16), 2.0, 3.4, BRONZE, BRONZE, BRONZE);
    // Coat body + flared rear tails (-Z).
    kit.prism(rect(CX - 0.42, CX + 0.42, CZ - 0.22, CZ + 0.28), 3.35, 5.15, BRONZE, PATINA, BRONZE);
    kit.prism(rect(CX - 0.35, CX + 0.15, CZ - 0.7, CZ - 0.15), 3.4, 4.9, BRONZE, PATINA, BRONZE);
    // Shoulders + head + tricorn hat.
    kit.prism(rect(CX - 0.5, CX + 0.5, CZ - 0.24, CZ + 0.24), 5.05, 5.55, BRONZE, PATINA, BRONZE);
    kit.prism(ngon(CX, CZ + 0.02, 0.26, 10), 5.5, 6.15, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX - 0.42, CX + 0.42, CZ - 0.28, CZ + 0.28), 6.05, 6.45, BRONZE, BRONZE, BRONZE);
    // Left arm holding hat brim; right arm on cane.
    kit.prism(rect(CX - 0.75, CX - 0.4, CZ - 0.12, CZ + 0.12), 4.9, 6.2, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX + 0.4, CX + 0.7, CZ - 0.12, CZ + 0.12), 3.5, 5.2, BRONZE, BRONZE, BRONZE);
    // Cane.
    kit.prism(rect(CX + 0.58, CX + 0.72, CZ - 0.06, CZ + 0.06), 2.05, 5.15, PATINA, PATINA, PATINA);
  },
};
