/**
 * Burnside Hall (FEAT-201.1), modelled by hand: a pale precast tower of full-height
 * wedge-shaped fins, one window between each pair on every storey, dark louvres at the top
 * and tall dark openings at the ground.
 *
 * Reworked against a second photograph from the lawn: small punched windows in pale reveals,
 * deeper fins, tall narrow louvres in the plant storeys and a canopy at the foot. The canopy's
 * place (middle of the longest wall) is a guess.
 *
 * Plan: the OSM outline of way/20168777. The fin rhythm and storeys are read by eye from
 * one openly licensed photograph (docs/provenance/landmark-references.json), which shows
 * one face; the others repeat it. Heights are estimates.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening } from "./stonework.ts";

export const BURNSIDE_HEIGHT = { lobby: 5, storey: 3.2, storeys: 12, roof: 48.4 } as const;

const PANEL: Paint = stone("concrete", "#b4aea2");
const FIN: Paint = stone("smooth", "#d6cfbf");
const LOUVRE: Paint = { surface: "smooth", color: "#3a302b", kind: KIND.bare };
const SLAT: Paint = { surface: "smooth", color: "#6a584c", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#6c7076";
const BAY = 3;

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
        opening(kit, wall, u, 0.6, lobby - 1.2, width - 1.15, { lit: 0.7, frame: FRAME });
        for (let k = 0; k < storeys; k++) {
          const y = lobby + k * storey;
          // A small punched window deep between the fins, in a pale reveal.
          opening(kit, wall, u, y + 1, y + 2.4, 1, { lit: 0.35, frame: FRAME, surround: "#cdc6b6" });
        }
        // Tall narrow louvres in the plant storeys under the roof.
        const louvre = lobby + storeys * storey + 0.6;
        kit.panel(wall, u - 0.42, u + 0.42, louvre, roof - 1.2, 0.08, LOUVRE);
        for (let y = louvre + 0.25; y < roof - 1.3; y += 0.4) {
          kit.slab(wall, u - 0.42, u + 0.42, y, y + 0.1, 0.16, SLAT);
        }
      }
      // Pointed fins at the joints, running from the ground past the parapet.
      for (let i = 0; i <= count; i++) {
        const u = Math.min(wall.length - 0.5, Math.max(0.5, i * width));
        const wedge = ccw([onWall(wall, u - 0.7, -0.05), onWall(wall, u + 0.7, -0.05), onWall(wall, u + 0.1, 1.25),
          onWall(wall, u - 0.1, 1.25)]);
        const foot = groundAt(kit, wall, u) < roof - 4 ? "ground" : roof - 4;
        kit.prism(wedge, foot, roof + 0.55, FIN);
        kit.solid(wedge, foot, roof + 0.55);
      }
      kit.slab(wall, 0, wall.length, lobby - 0.7, lobby - 0.2, 0.22, FIN);
      kit.slab(wall, 0, wall.length, roof - 0.7, roof, 0.18, FIN);
    });
    // A flat entrance canopy over the middle of the longest wall.
    let longest: { wall: Wall & { length: number }; i: number } | null = null;
    eachWall(outline, (wall, i) => {
      if (!longest || wall.length > longest.wall.length) longest = { wall, i };
    });
    if (longest) {
      const { wall } = longest as { wall: Wall & { length: number } };
      const mid = wall.length / 2;
      kit.slab(wall, mid - 4.5, mid + 4.5, lobby - 1, lobby - 0.4, 2.6, FIN);
      for (const side of [-1, 1]) kit.slab(wall, mid + side * 4.2 - 0.2, mid + side * 4.2 + 0.2, 0, lobby - 1, 2.4, FIN);
    }
    // The plant room on the roof.
    kit.box(-32, -17, -121, -104, roof, roof + 3, PANEL, DECK);
  },
};
