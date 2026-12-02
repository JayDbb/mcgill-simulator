/**
 * Burnside Hall (FEAT-201.1 / FEAT-215.3), modelled by hand: a pale precast tower of
 * full-height wedge-shaped fins, one recessed blue-tinted window between each pair on
 * every storey, a deep dark colonnade at the ground, louvres under the roof and plant
 * rooms on the deck.
 *
 * Plan: the OSM outline of way/20168777. The fin rhythm and storeys are read by eye from
 * openly licensed photographs (docs/provenance/landmark-references.json). Heights are
 * estimates. No logos or lettering.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening } from "./stonework.ts";

export const BURNSIDE_HEIGHT = { lobby: 5.6, storey: 3.35, storeys: 12, roof: 49.2 } as const;

const PANEL: Paint = stone("concrete", "#9a968e");
const RECESS: Paint = { surface: "smooth", color: "#6e6a64", kind: KIND.bare };
const FIN: Paint = stone("smooth", "#d6d0c4");
const LOUVRE: Paint = { surface: "smooth", color: "#2e2824", kind: KIND.bare };
const SLAT: Paint = { surface: "smooth", color: "#5a4a40", kind: KIND.bare };
const SILL: Paint = stone("smooth", "#c4bdb0");
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const FRAME = "#5a6a78";
const BAY = 2.85;

export const burnside: Landmark = {
  name: "burnside",
  replaces: ["way/20168777"],
  build(kit) {
    kit.frame("burnside", [0.819, 0.574]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/20168777")!);
    kit.datum = kit.ground([-24, -94]);
    const { lobby, storey, storeys, roof } = BURNSIDE_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const count = Math.max(1, Math.round(wall.length / BAY));
      const width = wall.length / count;
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width;
        const u0 = i * width + 0.12;
        const u1 = (i + 1) * width - 0.12;
        // Darker bay face between the fins so the precast reads in depth.
        kit.panel(wall, u0, u1, lobby - 0.1, roof - 1.1, 0.02, RECESS);
        // Tall dark lobby opening.
        opening(kit, wall, u, 0.35, lobby - 0.9, width - 0.95, { lit: 0.55, frame: "#2a2824", opening: "portal" });
        for (let k = 0; k < storeys; k++) {
          const y = lobby + k * storey;
          if (opening(kit, wall, u, y + 0.55, y + storey - 0.4, width - 1.05, { lit: 0.28, frame: FRAME })) {
            kit.slab(wall, u - width / 2 + 0.45, u + width / 2 - 0.45, y + 0.35, y + 0.55, 0.22, SILL);
          }
        }
        const louvre = lobby + storeys * storey + 0.45;
        kit.panel(wall, u - 0.5, u + 0.5, louvre, roof - 0.9, 0.06, LOUVRE);
        for (let y = louvre + 0.2; y < roof - 1.0; y += 0.38) {
          kit.slab(wall, u - 0.5, u + 0.5, y, y + 0.1, 0.14, SLAT);
        }
      }
      // Deep pointed fins at the joints, ground to parapet.
      for (let i = 0; i <= count; i++) {
        const u = Math.min(wall.length - 0.35, Math.max(0.35, i * width));
        const wedge = ccw([
          onWall(wall, u - 0.42, -0.08),
          onWall(wall, u + 0.42, -0.08),
          onWall(wall, u + 0.07, 1.15),
          onWall(wall, u - 0.07, 1.15),
        ]);
        const foot = groundAt(kit, wall, u) < roof - 4 ? "ground" : roof - 4;
        kit.prism(wedge, foot, roof + 0.7, FIN);
        kit.solid(wedge, foot, roof + 0.7);
      }
      // Lobby lintel and parapet belt.
      kit.slab(wall, 0, wall.length, lobby - 0.55, lobby - 0.05, 0.35, FIN);
      kit.slab(wall, 0, wall.length, roof - 0.55, roof + 0.15, 0.28, FIN);
    });
    // Plant rooms and vents on the roof.
    kit.box(-32, -17, -121, -104, roof, roof + 3.4, PANEL, DECK);
    kit.box(-28, -22, -118, -110, roof, roof + 2.2, LOUVRE, DECK);
    kit.box(-14, -8, -116, -108, roof, roof + 1.6, PANEL, DECK);
  },
};
