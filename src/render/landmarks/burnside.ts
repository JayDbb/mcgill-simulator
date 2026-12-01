/**
 * Burnside Hall (FEAT-201.1), modelled by hand: a pale precast tower of full-height
 * wedge-shaped fins, one window between each pair on every storey, dark louvres at the top
 * and tall dark openings at the ground.
 *
 * Plan: the OSM outline of way/20168777. The fin rhythm and storeys are read by eye from
 * openly licensed photographs (docs/provenance/landmark-references.json), which show
 * mainly one face; the others repeat it. Heights are estimates.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening } from "./stonework.ts";

export const BURNSIDE_HEIGHT = { lobby: 6, storey: 3.5, storeys: 11, roof: 48.4 } as const;

const PANEL: Paint = { surface: "concrete", color: "#b3aea4" };
const FIN: Paint = { surface: "smooth", color: "#dcd5c4" };
const LOUVRE: Paint = { surface: "smooth", color: "#3a302b", kind: KIND.bare };
const SLAT: Paint = { surface: "smooth", color: "#6a584c", kind: KIND.bare };
const SILL: Paint = { surface: "smooth", color: "#c9c2b2" };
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
          if (opening(kit, wall, u, y + 0.9, y + storey - 0.35, width - 1.25, { lit: 0.35, frame: FRAME })) {
            kit.slab(wall, u - width / 2 + 0.55, u + width / 2 - 0.55, y + 0.62, y + 0.9, 0.3, SILL);
          }
        }
        // Louvres in the plant storey under the roof.
        const louvre = lobby + storeys * storey + 0.7;
        kit.panel(wall, u - 0.55, u + 0.55, louvre, roof - 1.3, 0.08, LOUVRE);
        for (let y = louvre + 0.25; y < roof - 1.4; y += 0.45) {
          kit.slab(wall, u - 0.55, u + 0.55, y, y + 0.12, 0.16, SLAT);
        }
      }
      // Pointed fins at the joints, running from the ground past the parapet.
      for (let i = 0; i <= count; i++) {
        const u = Math.min(wall.length - 0.5, Math.max(0.5, i * width));
        const wedge = ccw([onWall(wall, u - 0.5, -0.05), onWall(wall, u + 0.5, -0.05), onWall(wall, u + 0.09, 0.95),
          onWall(wall, u - 0.09, 0.95)]);
        const foot = groundAt(kit, wall, u) < roof - 4 ? "ground" : roof - 4;
        kit.prism(wedge, foot, roof + 0.55, FIN);
        kit.solid(wedge, foot, roof + 0.55);
      }
      kit.slab(wall, 0, wall.length, lobby - 0.7, lobby - 0.2, 0.22, FIN);
      kit.slab(wall, 0, wall.length, roof - 0.7, roof, 0.18, FIN);
    });
    // The plant room on the roof.
    kit.box(-32, -17, -121, -104, roof, roof + 3, PANEL, DECK);
  },
};
