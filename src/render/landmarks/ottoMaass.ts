/**
 * Otto Maass Chemistry Building (FEAT-215.6), modelled by hand: mid-century concrete mass
 * with continuous horizontal ribbon windows, a recessed glass ground storey, and a flat
 * canopy on the Sherbrooke face.
 *
 * Plan: the OSM outline of way/20168778. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the Sherbrooke approach; other sides and
 * heights are guesses. Lettering and logos are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const MAASS_HEIGHT = { lobby: 4.8, storey: 3.5, storeys: 6, roof: 27.5 } as const;

/** Approximate Sherbrooke (south) span for the entrance canopy. */
const FRONT = edgeWall([87.8, -73.91], [70.31, -85.75]);

const PANEL: Paint = stone("concrete", "#c2bbb0");
const BAND: Paint = stone("smooth", "#a8a298");
const DARK: Paint = { surface: "smooth", color: "#3a3c42", kind: KIND.bare };
const FRAME = "#6a7078";
const DECK: Paint = { surface: "flat", color: "#9a968e" };
const CANOPY: Paint = { surface: "smooth", color: "#b0aaa0", kind: KIND.bare };

export const ottoMaass: Landmark = {
  name: "otto-maass",
  replaces: ["way/20168778"],
  build(kit) {
    kit.frame("otto-maass");
    const building = kit.world.buildings.find((b) => b.id === "way/20168778");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([100, -120]);
    const { lobby, storey, storeys, roof } = MAASS_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      // Recessed glass ground storey.
      const portals = Math.max(1, Math.floor(wall.length / 4.2));
      for (let i = 0; i < portals; i++) {
        const u = ((i + 0.5) * wall.length) / portals;
        opening(kit, wall, u, 0.35, lobby - 0.45, Math.min(3.4, wall.length / portals - 0.6), {
          lit: 0.7, frame: FRAME, opening: "portal",
        });
      }
      kit.slab(wall, 0, wall.length, lobby - 0.2, lobby + 0.25, 0.35, BAND);
      // Continuous horizontal ribbon windows per storey.
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.45;
        const y1 = lobby + (k + 1) * storey - 0.55;
        const count = Math.max(1, Math.floor(wall.length / 3.6));
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) * wall.length) / count;
          opening(kit, wall, u, y0, y1, Math.min(2.9, wall.length / count - 0.5), {
            lit: 0.35, frame: FRAME, surround: null,
          });
        }
        kit.slab(wall, 0, wall.length, y0 - 0.2, y0, 0.16, DARK);
        kit.slab(wall, 0, wall.length, y1, y1 + 0.2, 0.16, BAND);
      }
      kit.slab(wall, 0, wall.length, roof - 0.45, roof + 0.15, 0.28, BAND);
    });
    // Flat entrance canopy on the Sherbrooke face.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 6, mid + 6, lobby - 0.15, lobby + 0.4, 4.2, CANOPY);
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 5.2 - 0.15, mid + side * 5.2 + 0.15, 0.1, lobby - 0.15, 3.8, DARK);
    }
    // Low plant screen on the roof.
    kit.box(85, 115, -140, -110, roof, roof + 2.2, PANEL, DECK);
  },
};
