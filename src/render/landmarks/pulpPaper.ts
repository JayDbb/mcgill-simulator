/**
 * Pulp & Paper Research Centre (3420 University Street), modelled by hand: a dark greystone
 * corner block with arched ground openings, a regular rectangular upper window grid, and a
 * flat roof. Lettering and AC units are left out.
 *
 * Plan: the OSM outline of way/20168780. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the University corner; other sides and
 * heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const PULP_PAPER_HEIGHT = { lobby: 4.6, storey: 3.7, storeys: 2, roof: 13.2 } as const;

/** Long University Street span (Commons façade). */
const FRONT = edgeWall([48.38, -196.24], [85.28, -171.20]);

const WALL: Paint = stone("greystone", "#7a828c");
const TRIM: Paint = stone("smooth", "#9aa2ac");
const DECK: Paint = { surface: "flat", color: "#6a7078" };
const FRAME = "#2a2e34";

type LongWall = Wall & { length: number };

function isStreet(wall: LongWall): boolean {
  return wall.length > 34;
}

export const pulpPaper: Landmark = {
  name: "pulp-paper",
  replaces: ["way/20168780"],
  build(kit) {
    kit.frame("pulp-paper");
    const building = kit.world.buildings.find((b) => b.id === "way/20168780");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = PULP_PAPER_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const street = isStreet(wall);
      const bays = street ? Math.max(6, Math.floor(wall.length / 4.2)) : Math.max(2, Math.floor(wall.length / 5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const door = street && i === Math.floor(bays / 2);
        if (door) {
          roundArch(kit, wall, u, 0.25, lobby - 0.25, Math.min(2.4, bayW - 0.7), TRIM, {
            lit: 0.85, opening: "portal", frame: FRAME,
          });
        } else {
          // Commons: arched ground openings along the street faces.
          roundArch(kit, wall, u, 0.55, lobby - 0.4, Math.min(1.7, bayW - 0.85), TRIM, {
            lit: 0.4, frame: FRAME,
          });
        }
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.55, bayW - 0.9), {
            lit: 0.35, frame: FRAME, surround: "#8a929c", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, lobby - 0.15, lobby + 0.15, 0.22, TRIM);
      kit.slab(wall, 0, wall.length, roof - 0.45, roof + 0.2, 0.35, TRIM);
    });
    // Slight cornice break so the flat roof reads against the dark wall.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, 0.4, FRONT.length - 0.4, roof - 0.7, roof - 0.45, 0.4, TRIM);
    kit.slab(FRONT, mid - 1.8, mid + 1.8, 0.05, 0.35, 2.4, TRIM);
  },
};
