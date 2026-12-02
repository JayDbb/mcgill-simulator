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
import { ball, fold, level, limb, skin } from "./statueForms.ts";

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
    // Standing figure facing +X: a long flared coat, wide shoulders, round head, tricorn hat, a cane
    // in the right hand (+Z) and the left hand at the waist. Rings and tubes (see statueForms.ts).
    const Y = 2.05;
    const N = 9;
    const ring = (y: number, a: number, b: number, dx = 0) => level(CX + dx, y, CZ, a, b);
    // Shoes, then the coat from skirt to collar.
    skin(kit, [ring(Y, 0.3, 0.14, 0.38), ring(Y + 0.1, 0.22, 0.12, 0.32)], 6, SHADE, { first: SHADE, last: SHADE });
    ball(kit, [CX + 0.34, Y + 0.08, CZ + 0.22], 0.26, 0.09, 0.12, 6, SHADE, 0, 2);
    ball(kit, [CX + 0.34, Y + 0.08, CZ - 0.22], 0.26, 0.09, 0.12, 6, SHADE, 0, 2);
    skin(
      kit,
      [
        ring(Y + 0.08, 0.5, 0.6),
        ring(Y + 0.75, 0.43, 0.54),
        ring(Y + 1.25, 0.37, 0.46),
        ring(Y + 1.6, 0.36, 0.42), // waist
        ring(Y + 2.05, 0.38, 0.46),
        ring(Y + 2.38, 0.34, 0.56), // shoulders
        ring(Y + 2.52, 0.22, 0.34),
      ],
      N,
      BRONZE,
      { first: SHADE, last: BRONZE },
    );
    // Coat fronts open over a waistcoat; tails and a few skirt folds hanging behind and at the sides.
    fold(kit, [CX + 0.46, CZ - 0.2], [CX + 0.46, CZ + 0.2], [CX + 0.62, CZ], Y + 0.12, Y + 1.5, PATINA);
    for (const k of [-1, 1]) {
      fold(kit, [CX - 0.22, CZ + k * 0.14], [CX - 0.34, CZ + k * 0.34], [CX - 0.6, CZ + k * 0.3], Y + 0.1, Y + 1.0, SHADE);
    }
    // Neck, head with a nose and chin, and the hair at the back.
    skin(kit, [ring(Y + 2.45, 0.13, 0.13), ring(Y + 2.65, 0.12, 0.12)], 8, PATINA);
    ball(kit, [CX + 0.02, Y + 2.95, CZ], 0.25, 0.32, 0.22, 9, PATINA);
    ball(kit, [CX + 0.26, Y + 2.88, CZ], 0.06, 0.07, 0.05, 5, PATINA);
    ball(kit, [CX - 0.18, Y + 2.8, CZ], 0.14, 0.2, 0.2, 7, SHADE);
    // Tricorn hat: an upturned three-cornered brim with the point to the front, and a crown.
    kit.prism(ngon(CX + 0.02, CZ, 0.66, 3, 0), Y + 3.12, Y + 3.2, SHADE, BRONZE, SHADE);
    skin(
      kit,
      [ring(Y + 3.18, 0.3, 0.28), ring(Y + 3.42, 0.26, 0.25), ring(Y + 3.5, 0.2, 0.2)],
      8,
      BRONZE,
      { last: PATINA },
    );
    // Right arm (+Z) hangs to the cane; left arm (-Z) bends with the hand at the waist.
    const sh = Y + 2.28;
    limb(kit, [[CX, sh, CZ + 0.54], [CX + 0.05, Y + 1.7, CZ + 0.66], [CX + 0.36, Y + 1.28, CZ + 0.66]], [0.15, 0.13, 0.11], 8, BRONZE, { first: BRONZE });
    ball(kit, [CX + 0.42, Y + 1.2, CZ + 0.66], 0.12, 0.12, 0.1, 6, PATINA);
    limb(kit, [[CX + 0.42, Y, CZ + 0.66], [CX + 0.42, Y + 1.15, CZ + 0.66]], [0.045, 0.04], 6, SHADE, { first: SHADE });
    ball(kit, [CX + 0.42, Y + 1.32, CZ + 0.66], 0.08, 0.08, 0.08, 6, PATINA, 0, 2);
    limb(kit, [[CX, sh, CZ - 0.54], [CX - 0.02, Y + 1.8, CZ - 0.68], [CX + 0.34, Y + 1.6, CZ - 0.62]], [0.15, 0.13, 0.11], 8, BRONZE, { first: BRONZE });
    ball(kit, [CX + 0.46, Y + 1.58, CZ - 0.5], 0.12, 0.1, 0.1, 6, PATINA);
  },
};
