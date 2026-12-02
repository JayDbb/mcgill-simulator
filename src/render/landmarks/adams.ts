/**
 * Frank Dawson Adams Building (FEAT-215.6), modelled by hand: pale stone panel bays with
 * olive-green window frames in a regular mid-century grid, flat roof, on University Street.
 *
 * Plan: the OSM outline of way/112976640. Openly licensed photograph
 * (docs/provenance/landmark-references.json). Signs and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const ADAMS_HEIGHT = { lobby: 4.2, storey: 3.6, storeys: 4, roof: 20.5 } as const;

/** Long University Street span (Commons façade). */
const FRONT = edgeWall([-6.97, -234.25], [30.97, -207.98]);

const PANEL: Paint = stone("concrete", "#ddd8cc");
const OLIVE: Paint = { surface: "smooth", color: "#4a5230", kind: KIND.bare };
const DARK: Paint = { surface: "smooth", color: "#3a3c38", kind: KIND.bare };
const FRAME = "#4a5230";
const DECK: Paint = { surface: "flat", color: "#9a968c" };
const BAND: Paint = stone("smooth", "#c8c2b6");

export const adams: Landmark = {
  name: "adams",
  replaces: ["way/112976640"],
  build(kit) {
    kit.frame("adams");
    const building = kit.world.buildings.find((b) => b.id === "way/112976640");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = ADAMS_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const portals = Math.max(1, Math.floor(wall.length / 5.5));
      for (let i = 0; i < portals; i++) {
        const u = ((i + 0.5) * wall.length) / portals;
        opening(kit, wall, u, 0.3, lobby - 0.35, Math.min(3.0, wall.length / portals - 0.55), {
          lit: 0.7, frame: FRAME, opening: "portal", surround: null,
        });
      }
      kit.slab(wall, 0, wall.length, lobby - 0.1, lobby + 0.25, 0.2, BAND);
      // Regular bay grid: olive frames on pale panels — Commons mid-century cue.
      const bays = Math.max(2, Math.floor(wall.length / 3.8));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const mid = (i + 0.5) * bayW;
        if (i > 0) {
          kit.slab(wall, i * bayW - 0.14, i * bayW + 0.14, lobby + 0.2, roof - 0.35, 0.22, PANEL);
        }
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, mid, y0, y1, Math.min(2.5, bayW - 0.7), {
            lit: 0.45, frame: FRAME, surround: null,
          });
        }
      }
      // Continuous olive sill bands so the green frames read under the pixel look.
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.25;
        kit.slab(wall, 0.3, wall.length - 0.3, y0, y0 + 0.18, 0.14, OLIVE);
      }
      kit.slab(wall, 0, wall.length, roof - 0.4, roof + 0.15, 0.25, DARK);
    });
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 4.5, mid + 4.5, lobby - 0.05, lobby + 0.4, 3.2, DARK);
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 3.8 - 0.15, mid + side * 3.8 + 0.15, 0.1, lobby - 0.05, 2.9, DARK);
    }
  },
};
