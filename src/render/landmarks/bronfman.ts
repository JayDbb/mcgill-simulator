/**
 * Samuel Bronfman Building / Desautels (FEAT-215.6), modelled by hand: tall pale concrete with
 * vertical column strips and recessed window bays. The red branded gateway and any McGill crest
 * or lettering are left out.
 *
 * Plan: the OSM outline of way/20169169. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the garden-side concrete flank; other sides
 * and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const BRONFMAN_HEIGHT = { lobby: 5.0, storey: 3.6, storeys: 5, roof: 26 } as const;

/** Long north-west garden / path flank from the Commons shot. */
const FRONT = edgeWall([-73.03, 164.29], [-101.05, 144.52]);

const PANEL: Paint = stone("concrete", "#c8c4bc");
const RECESS: Paint = { surface: "smooth", color: "#3a3c40", kind: KIND.bare };
const FRAME = "#9aa0a4";
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const BAND: Paint = stone("smooth", "#b4b0a8");

export const bronfman: Landmark = {
  name: "bronfman",
  replaces: ["way/20169169"],
  build(kit) {
    kit.frame("bronfman");
    const building = kit.world.buildings.find((b) => b.id === "way/20169169");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = BRONFMAN_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const bays = Math.max(2, Math.floor(wall.length / 3.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const mid = (i + 0.5) * bayW;
        const u0 = i * bayW + 0.25;
        const u1 = (i + 1) * bayW - 0.25;
        // Vertical concrete column strips (Commons brutalist cue).
        if (i > 0) {
          kit.slab(wall, i * bayW - 0.22, i * bayW + 0.22, 0.2, roof - 0.4, 0.35, PANEL);
        }
        kit.panel(wall, u0, u1, lobby - 0.1, roof - 0.8, 0.06, RECESS);
        opening(kit, wall, mid, 0.35, lobby - 0.45, Math.min(2.8, bayW - 0.8), {
          lit: 0.7, frame: FRAME, opening: "portal", surround: null,
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          opening(kit, wall, mid, y0, y1, Math.min(2.4, bayW - 0.9), {
            lit: 0.4, frame: FRAME, surround: null,
          });
        }
      }
      kit.slab(wall, 0, wall.length, lobby - 0.1, lobby + 0.2, 0.2, BAND);
      kit.slab(wall, 0, wall.length, roof - 0.45, roof + 0.15, 0.28, BAND);
    });
    // Flat canopy over the garden-path approach (no logo frame).
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 6, mid + 6, lobby - 0.05, lobby + 0.4, 3.5, BAND);
  },
};
