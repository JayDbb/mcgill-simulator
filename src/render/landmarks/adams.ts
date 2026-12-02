/**
 * Frank Dawson Adams Building (FEAT-215.6), modelled by hand: pale stone panel bays with
 * olive-green window frames in a regular mid-century grid, flat roof, on University Street.
 *
 * Plan: the OSM outline of way/112976640. Openly licensed photograph
 * (docs/provenance/landmark-references.json). Signs and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type P2, type Paint } from "./kit.ts";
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
const LOBBY_GLASS: Paint = { surface: "smooth", color: "#37444e", kind: KIND.bare };
const PIER: Paint = stone("smooth", "#bdb6a6");
const CANOPY: Paint = stone("smooth", "#e6e2d8");
const HOUSE: Paint = stone("smooth", "#9d978a");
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
    const onFront = (w: { origin: P2; along: P2; length: number }): boolean => {
      const m: P2 = [w.origin[0] + (w.along[0] * w.length) / 2, w.origin[1] + (w.along[1] * w.length) / 2];
      return Math.hypot(m[0] - (FRONT.origin[0] + (FRONT.along[0] * FRONT.length) / 2), m[1] - (FRONT.origin[1] + (FRONT.along[1] * FRONT.length) / 2)) < 2;
    };
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      // Ground-floor lobby glazing: one dark curtain strip, broken by the piers, on every face (flat quad).
      kit.panel(wall, 0.4, wall.length - 0.4, 0.3, lobby - 0.4, 0.1, LOBBY_GLASS);
      if (onFront(wall)) {
        for (const side of [-1, 1] as const) {
          opening(kit, wall, wall.length / 2 + side * 1.4, 0.3, lobby - 0.9, 2.2, {
            lit: 0.9, frame: FRAME, opening: "portal", surround: null,
          });
        }
      }
      kit.slab(wall, 0, wall.length, lobby - 0.1, lobby + 0.25, 0.2, BAND);
      // Regular bay grid: a full-height pier between every pair of bays, then olive-framed windows.
      const bays = Math.max(2, Math.floor(wall.length / 3.8));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const mid = (i + 0.5) * bayW;
        if (i > 0) kit.slab(wall, i * bayW - 0.28, i * bayW + 0.28, 0.2, roof - 0.9, 0.34, PIER);
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, mid, y0, y1, Math.min(2.5, bayW - 0.9), {
            lit: 0.45, frame: FRAME, surround: null,
          });
        }
      }
      // Continuous olive sill bands (flat strips) so the green frames read under the pixel look.
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.25;
        kit.panel(wall, 0.3, wall.length - 0.3, y0, y0 + 0.2, 0.14, OLIVE);
      }
      // Roof edge: a dark recessed frieze under a deep pale coping.
      kit.panel(wall, 0, wall.length, roof - 1.1, roof - 0.5, 0.1, DARK);
      kit.slab(wall, 0, wall.length, roof - 0.5, roof + 0.3, 0.5, BAND);
    });
    const mid = FRONT.length / 2;
    // Entrance canopy: a wide thin pale slab on two slim posts over the glazed lobby doors.
    kit.slab(FRONT, mid - 6, mid + 6, lobby - 0.5, lobby + 0.1, 4.2, CANOPY);
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 5.4 - 0.15, mid + side * 5.4 + 0.15, 0.1, lobby - 0.5, 3.9, DARK);
    }
    // Roof plant: a set-back penthouse behind the University Street parapet breaks the flat top.
    const house = ccw([onWall(FRONT, mid - 9, -4), onWall(FRONT, mid + 9, -4), onWall(FRONT, mid + 9, -10), onWall(FRONT, mid - 9, -10)]);
    kit.prism(house, roof + 0.3, roof + 3.4, HOUSE, DECK);
  },
};
