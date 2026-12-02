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

export const TROTTIER_HEIGHT = { lobby: 5.4, storey: 3.7, storeys: 5, roof: 24.5 } as const;

const PANEL: Paint = stone("concrete", "#b4b0b2");
const DARK: Paint = { surface: "smooth", color: "#2e3036", kind: KIND.bare };
const GLASS: Paint = { surface: "smooth", color: "#5a6878", kind: KIND.bare };
const FRAME = "#8a9098";
const DECK: Paint = { surface: "flat", color: "#9a9690" };
const CANOPY: Paint = { surface: "smooth", color: "#1e2026", kind: KIND.bare };

type LongWall = Wall & { length: number };

export const trottier: Landmark = {
  name: "trottier",
  replaces: ["way/21341557"],
  build(kit) {
    kit.frame("trottier");
    const building = kit.world.buildings.find((b) => b.id === "way/21341557");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-275, -400]);
    const { lobby, storey, storeys, roof } = TROTTIER_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    const walls: LongWall[] = [];
    eachWall(outline, (wall) => {
      walls.push(wall);
      if (wall.length < 3) return;
      const count = Math.max(1, Math.floor(wall.length / 3.6));
      const width = wall.length / count;
      // Glass lobby strip.
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width;
        opening(kit, wall, u, 0.4, lobby - 0.5, Math.min(3.2, width - 0.6), {
          lit: 0.75, frame: FRAME, opening: "portal",
        });
      }
      // Vertical recessed window strips above the lobby.
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width;
        kit.panel(wall, u - width / 2 + 0.35, u + width / 2 - 0.35, lobby, roof - 0.5, 0.06, DARK);
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          opening(kit, wall, u, y0, y1, Math.min(2.4, width - 0.9), { lit: 0.4, frame: FRAME });
        }
      }
      kit.slab(wall, 0, wall.length, roof - 0.35, roof + 0.1, 0.22, DARK);
    });
    // Dark canopy only on the longest street face (not every wall).
    const street = walls.reduce<LongWall | null>(
      (best, wall) => (!best || wall.length > best.length ? wall : best),
      null,
    );
    if (street && street.length > 10) {
      const mid = street.length / 2;
      kit.slab(street, mid - 8, mid + 8, lobby - 0.15, lobby + 0.45, 3.8, CANOPY);
      for (const side of [-1, 1] as const) {
        kit.slab(street, mid + side * 7 - 0.2, mid + side * 7 + 0.2, 0.1, lobby - 0.15, 3.5, DARK);
      }
      // Extra glass curtain bay on that face.
      kit.panel(street, 2, street.length - 2, lobby + 0.4, roof - 1, 0.1, GLASS);
      for (let u = 3; u < street.length - 3; u += 2.2) {
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.45;
          opening(kit, street, u, y0, y0 + storey - 0.9, 1.7, { lit: 0.45, frame: FRAME });
        }
      }
    }
  },
};
