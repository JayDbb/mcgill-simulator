/**
 * James McGill statue (FEAT-215.4): a verdigris bronze standing figure in a coat and tricorn hat,
 * cane in one hand, on a rough grey stone pedestal near Lower Field / Arts.
 *
 * Plan: Commons GPS on the photograph (docs/provenance/landmark-references.json). Pedestal
 * lettering and the bronze plaque are left out. Proportions are exaggerated so the stride,
 * coat, hat and cane read under the pixel look.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const PEDESTAL: Paint = { surface: "smooth", color: "#b9b4a8", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#a09a8e", kind: KIND.bare };
/** Verdigris bronze: mid green-teal body, lighter face and hat top, darker coat shadow. Never near-black. */
const BRONZE: Paint = { surface: "smooth", color: "#5f866f", kind: KIND.bare };
const PATINA: Paint = { surface: "smooth", color: "#7fae94", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#456650", kind: KIND.bare };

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
    // Standing figure facing +X in a long coat (flared skirt, narrower chest), tricorn hat, cane.
    // Built from stacked cones and boxes (about 250 triangles) so the silhouette reads at 8-15 m.
    const at = (r: number, y0: number, y1: number, paint = BRONZE, top: Paint = PATINA) =>
      kit.prism(ngon(CX, CZ, r, 10), y0, y1, paint, top, paint);
    at(0.72, 2.05, 2.8, SHADE, BRONZE); // coat skirt, flared
    at(0.58, 2.8, 3.6);
    at(0.46, 3.6, 4.4);
    // Coat tails behind (-X) and a front lapel seam of the coat (+X).
    kit.prism(rect(CX - 0.85, CX - 0.2, CZ - 0.3, CZ + 0.3), 2.05, 3.3, SHADE, BRONZE, SHADE);
    // Shoulders wider than the chest (across Z), then neck and head.
    kit.prism(rect(CX - 0.3, CX + 0.3, CZ - 0.66, CZ + 0.66), 4.25, 4.85, BRONZE, PATINA, BRONZE);
    kit.prism(ngon(CX, CZ, 0.17, 8), 4.85, 5.0, PATINA, PATINA, PATINA);
    kit.prism(ngon(CX + 0.02, CZ, 0.3, 10), 5.0, 5.55, PATINA, PATINA, PATINA);
    // Tricorn hat: a wide three-cornered brim and a low crown.
    kit.prism(ngon(CX, CZ, 0.68, 3, 0), 5.5, 5.68, SHADE, BRONZE, SHADE);
    kit.prism(ngon(CX, CZ, 0.3, 8), 5.68, 5.95, BRONZE, PATINA, BRONZE);
    // Right arm (+Z) down to the cane held out in front; left arm (-Z) bent at the waist.
    kit.prism(rect(CX - 0.15, CX + 0.2, CZ + 0.5, CZ + 0.82), 3.5, 4.7, BRONZE, BRONZE, BRONZE);
    kit.prism(rect(CX + 0.15, CX + 0.6, CZ + 0.5, CZ + 0.82), 3.4, 3.75, PATINA, PATINA, BRONZE);
    kit.prism(rect(CX + 0.2, CX + 0.34, CZ + 0.54, CZ + 0.68), 2.05, 3.5, SHADE, PATINA, SHADE);
    kit.prism(rect(CX - 0.15, CX + 0.55, CZ - 0.82, CZ - 0.5), 3.3, 3.65, BRONZE, PATINA, BRONZE);
    kit.prism(rect(CX - 0.15, CX + 0.2, CZ - 0.82, CZ - 0.5), 3.5, 4.7, BRONZE, BRONZE, BRONZE);
  },
};
