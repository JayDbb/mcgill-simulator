/**
 * Pulp & Paper Research Centre (3420 University Street), modelled by hand: a dark greystone
 * corner block with tall arched ground openings, a regular rectangular upper window grid, and a
 * flat roof. Lettering and AC units are left out.
 *
 * Plan: the OSM outline of way/20168780. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the University corner; other sides and
 * heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const PULP_PAPER_HEIGHT = { lobby: 5.2, storey: 3.6, storeys: 2, roof: 13.6 } as const;

/** Long University Street span (Commons façade). */
const FRONT = edgeWall([48.38, -196.24], [85.28, -171.20]);

const WALL: Paint = stone("greystone", "#7a828c");
const TRIM: Paint = stone("smooth", "#a8b0ba");
const DECK: Paint = { surface: "flat", color: "#6a7078" };
const FRAME = "#2a2e34";
const ARCH_GLASS: Paint = { surface: "smooth", color: "#232a3c", kind: KIND.bare };

type LongWall = Wall & { length: number };

function isStreet(wall: LongWall): boolean {
  return wall.length > 34;
}

/** Fat stone round-head so the arch reads under the pixel look (Commons ground cue). */
function fatArch(kit: Kit, wall: Wall, u: number, y0: number, spring: number, width: number, lit: number): void {
  const half = width / 2;
  kit.panel(wall, u - half - 0.45, u + half + 0.45, y0 - 0.2, spring + half + 0.55, 0.12, TRIM);
  roundArch(kit, wall, u, y0, spring, width, TRIM, {
    lit, frame: FRAME, opening: lit > 0.7 ? "portal" : undefined,
  });
  // Extra discs: thicker ring + taller head than stock roundArch alone.
  kit.halfDisc(wall, u, spring, half + 0.55, 0.18, TRIM);
  kit.halfDisc(wall, u, spring, half + 0.22, 0.22, ARCH_GLASS);
  kit.slab(wall, u - half - 0.35, u + half + 0.35, spring - 0.12, spring + 0.12, 0.32, TRIM);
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
      // Fewer, wider bays so each arch head fills more of the façade.
      const bays = street ? Math.max(5, Math.floor(wall.length / 5.8)) : Math.max(2, Math.floor(wall.length / 5.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const door = street && i === Math.floor(bays / 2);
        const width = Math.min(door ? 2.8 : 2.2, bayW - 0.55);
        // Spring mid-lobby so the round head is a large share of the opening.
        fatArch(kit, wall, u, door ? 0.2 : 0.45, door ? lobby - 0.55 : lobby - 0.7, width, door ? 0.9 : 0.45);
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.45;
          const y1 = lobby + (k + 1) * storey - 0.5;
          opening(kit, wall, u, y0, y1, Math.min(1.45, bayW - 1.1), {
            lit: 0.35, frame: FRAME, surround: "#8a929c", hood: "flat",
          });
        }
      }
      // Belt sits clearly above the arch crowns.
      kit.slab(wall, 0, wall.length, lobby + 0.05, lobby + 0.35, 0.28, TRIM);
      kit.slab(wall, 0, wall.length, roof - 0.45, roof + 0.2, 0.35, TRIM);
    });
    const mid = FRONT.length / 2;
    kit.slab(FRONT, 0.4, FRONT.length - 0.4, roof - 0.7, roof - 0.45, 0.4, TRIM);
    kit.slab(FRONT, mid - 2.0, mid + 2.0, 0.05, 0.4, 2.6, TRIM);
  },
};
