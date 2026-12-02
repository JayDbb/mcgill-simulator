/**
 * McConnell Engineering Building (FEAT-215.6), modelled by hand: a tall modern L-mass of
 * pale vertical stone strips alternating with dark recessed window bays.
 *
 * Plan: the OSM outline of way/112977926. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the James-square face; other sides and
 * heights are guesses. Lettering and signs are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, type Kit, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening } from "./stonework.ts";

export const MCCONNELL_HEIGHT = { lobby: 4.5, storey: 3.4, storeys: 9, roof: 36 } as const;

const PANEL: Paint = stone("concrete", "#d2cdc4");
const RECESS: Paint = { surface: "smooth", color: "#3a3c40", kind: KIND.bare };
const FRAME = "#c8ccc8";
const DECK: Paint = { surface: "flat" };
const BAY = 3.2;

export const mcconnell: Landmark = {
  name: "mcconnell-engineering",
  replaces: ["way/112977926"],
  build(kit) {
    kit.frame("mcconnell-engineering");
    const building = kit.world.buildings.find((b) => b.id === "way/112977926");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-55, -246]);
    const { lobby, storey, storeys, roof } = MCCONNELL_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const count = Math.max(1, Math.round(wall.length / BAY));
      const width = wall.length / count;
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width;
        const u0 = i * width + 0.2;
        const u1 = (i + 1) * width - 0.2;
        kit.panel(wall, u0, u1, lobby - 0.2, roof - 0.8, 0.04, RECESS);
        opening(kit, wall, u, 0.4, lobby - 0.5, width - 1.1, { lit: 0.6, frame: FRAME, opening: "portal" });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, width - 1.2, { lit: 0.3, frame: FRAME });
        }
      }
      for (let i = 0; i <= count; i++) {
        const u = Math.min(wall.length - 0.3, Math.max(0.3, i * width));
        const strip = ccw([
          onWall(wall, u - 0.35, -0.05),
          onWall(wall, u + 0.35, -0.05),
          onWall(wall, u + 0.35, 0.55),
          onWall(wall, u - 0.35, 0.55),
        ]);
        const foot = groundAt(kit, wall, u) < roof - 4 ? "ground" : roof - 4;
        kit.prism(strip, foot, roof + 0.3, PANEL);
        kit.solid(strip, foot, roof + 0.3);
      }
      kit.slab(wall, 0, wall.length, lobby - 0.2, lobby + 0.15, 0.2, PANEL);
      kit.slab(wall, 0, wall.length, roof - 0.5, roof + 0.1, 0.25, PANEL);
    });
    kit.box(-70, -40, -260, -235, roof, roof + 2.5, PANEL, DECK);
  },
};
