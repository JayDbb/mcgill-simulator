/**
 * Lorne M. Trottier Building (FEAT-215.6), modelled by hand: variegated grey stone panels,
 * vertical recessed window strips, a glass curtain bay, and a dark canopy over a glass
 * base on the slope.
 *
 * Plan: the OSM outline of way/21341557. Openly licensed photograph
 * (docs/provenance/landmark-references.json). Signs and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import type { Paint, Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const TROTTIER_HEIGHT = { lobby: 5.2, storey: 3.7, storeys: 5, roof: 24.5 } as const;

const PANEL: Paint = stone("concrete", "#b8aeb0");
const DARK: Paint = { surface: "smooth", color: "#3a3c42", kind: KIND.bare };
const FRAME = "#8a9098";
const DECK: Paint = { surface: "flat", color: "#9a9690" };
const CANOPY: Paint = { surface: "smooth", color: "#2e3036", kind: KIND.bare };

type LongWall = Wall & { length: number };

export const trottier: Landmark = {
  name: "trottier",
  replaces: ["way/21341557"],
  build(kit) {
    kit.frame("trottier");
    const building = kit.world.buildings.find((b) => b.id === "way/21341557");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-277, -396]);
    const { lobby, storey, storeys, roof } = TROTTIER_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    const walls: LongWall[] = [];
    eachWall(outline, (wall) => {
      walls.push(wall);
      if (wall.length < 3) return;
      const count = Math.max(1, Math.floor(wall.length / 4.2));
      const width = wall.length / count;
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width;
        opening(kit, wall, u, 0.5, lobby - 0.5, Math.min(3.4, width - 0.8), {
          lit: 0.65, frame: FRAME, opening: "portal",
        });
        kit.panel(wall, u - width / 2 + 0.4, u + width / 2 - 0.4, lobby, roof - 0.6, 0.05, DARK);
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.5;
          opening(kit, wall, u, y0, y1, Math.min(2.6, width - 1.1), { lit: 0.35, frame: FRAME });
        }
      }
      kit.slab(wall, 0, wall.length, lobby - 0.15, lobby + 0.25, 0.9, CANOPY);
      kit.slab(wall, 0, wall.length, roof - 0.35, roof + 0.1, 0.22, DARK);
    });
    const glassWall = walls.reduce<LongWall | null>(
      (best, wall) => (!best || wall.length > best.length ? wall : best),
      null,
    );
    if (glassWall && glassWall.length > 12) {
      kit.panel(glassWall, 2, glassWall.length - 2, lobby + 0.5, roof - 1, 0.08, DARK);
      for (let u = 3; u < glassWall.length - 3; u += 2.4) {
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.5;
          opening(kit, glassWall, u, y0, y0 + storey - 1, 1.8, { lit: 0.4, frame: FRAME });
        }
      }
    }
  },
};
