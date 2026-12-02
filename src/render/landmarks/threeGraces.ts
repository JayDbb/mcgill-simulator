/**
 * Friendship Fountain / The Three Graces (1931) by Gertrude Vanderbilt Whitney (FEAT-215.4):
 * a pale marble fountain with three standing female figures around a central stem, arms raised
 * to support an upper basin, near the Sherbrooke / Roddick approach.
 *
 * Plan: Commons GPS on the photograph (docs/provenance/landmark-references.json). Fine carving
 * and pedestal lettering are left out. Proportions are exaggerated so the three figures + basin
 * read under the pixel look.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const MARBLE: Paint = { surface: "smooth", color: "#f2eee6", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#ddd6cc", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#c9c2b6", kind: KIND.bare };
const WATER: Paint = { surface: "smooth", color: "#7aa8c0", kind: KIND.bare };

/** Commons GPS on the Whitney fountain photograph. */
const CX = -117.23;
const CZ = -108.92;

export const threeGraces: Landmark = {
  name: "three-graces",
  replaces: [],
  needs: ["way/20168831"],
  build(kit) {
    kit.frame("three-graces");
    kit.datum = kit.ground([CX, CZ]);
    // Lower pool rim + water.
    const pool = ngon(CX, CZ, 2.55, 22);
    const poolInner = ngon(CX, CZ, 2.05, 22);
    kit.prism(pool, 0.02, 0.5, MARBLE, TRIM, MARBLE);
    kit.solid(pool, 0.02, 0.5);
    kit.prism(poolInner, 0.12, 0.4, WATER, WATER, WATER);
    // Central stem under the basin.
    kit.prism(ngon(CX, CZ, 0.35, 12), 0.45, 2.35, MARBLE, TRIM, MARBLE);
    // Upper basin the figures support.
    kit.prism(ngon(CX, CZ, 1.25, 18), 2.35, 2.75, MARBLE, TRIM, MARBLE);
    kit.prism(ngon(CX, CZ, 1.0, 16), 2.5, 2.65, WATER, WATER, WATER);
    // Small jet.
    kit.prism(ngon(CX, CZ, 0.14, 8), 2.65, 3.45, WATER, WATER, WATER);
    // Three standing figures around the stem (body + head + raised arms).
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.35;
      const fx = CX + Math.cos(a) * 1.15;
      const fz = CZ + Math.sin(a) * 1.15;
      const towardX = CX - fx;
      const towardZ = CZ - fz;
      const len = Math.hypot(towardX, towardZ) || 1;
      const nx = towardX / len;
      const nz = towardZ / len;
      // Legs.
      kit.prism(rect(fx - 0.18, fx - 0.02, fz - 0.12, fz + 0.12), 0.45, 1.55, MARBLE, SHADE, MARBLE);
      kit.prism(rect(fx + 0.02, fx + 0.18, fz - 0.12, fz + 0.12), 0.45, 1.55, MARBLE, SHADE, MARBLE);
      // Hip + torso (wider hips).
      kit.prism(rect(fx - 0.32, fx + 0.32, fz - 0.18, fz + 0.18), 1.5, 1.95, MARBLE, SHADE, MARBLE);
      kit.prism(rect(fx - 0.26, fx + 0.26, fz - 0.16, fz + 0.16), 1.9, 2.55, MARBLE, TRIM, MARBLE);
      // Shoulders.
      kit.prism(rect(fx - 0.38, fx + 0.38, fz - 0.18, fz + 0.18), 2.45, 2.7, MARBLE, TRIM, MARBLE);
      // Head.
      kit.prism(ngon(fx, fz, 0.18, 10), 2.65, 3.05, MARBLE, MARBLE, MARBLE);
      // Raised arms reaching inward/up to the basin rim.
      const ax0 = fx - nx * 0.05;
      const az0 = fz - nz * 0.05;
      const ax1 = fx + nx * 0.55;
      const az1 = fz + nz * 0.55;
      kit.box(
        Math.min(ax0, ax1) - 0.1,
        Math.max(ax0, ax1) + 0.1,
        Math.min(az0, az1) - 0.1,
        Math.max(az0, az1) + 0.1,
        2.5,
        2.85,
        MARBLE,
        SHADE,
      );
      // Hands under the basin rim.
      kit.prism(ngon(fx + nx * 0.7, fz + nz * 0.7, 0.16, 8), 2.35, 2.55, MARBLE, MARBLE, MARBLE);
    }
  },
};
