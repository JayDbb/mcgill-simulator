/**
 * Elizabeth Wirth Music Building / New Music Building (FEAT-215.6), modelled by hand: a tall
 * grey concrete tower with a recessed glass lobby, horizontal slab belts, a blue glass curtain
 * wing, and a flat entrance canopy on the Sherbrooke approach.
 *
 * Plan: the OSM outline of way/80263149. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the street corner; other sides and heights
 * are guesses. Lettering and logos are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const WIRTH_HEIGHT = { lobby: 5.2, storey: 3.6, storeys: 8, roof: 36 } as const;

/** Sherbrooke-facing span for the entrance canopy (SW out-normal). */
const FRONT = edgeWall([191.51, -264.69], [168.38, -281.82]);

const PANEL: Paint = stone("concrete", "#b0aca6");
const DARK: Paint = stone("smooth", "#6a6864");
const GLASS_WALL: Paint = { surface: "smooth", color: "#4a6580", kind: KIND.bare };
const FRAME = "#8a9098";
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const CANOPY: Paint = { surface: "smooth", color: "#d8d4cc", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#3a3c40", kind: KIND.bare };

export const wirth: Landmark = {
  name: "elizabeth-wirth",
  replaces: ["way/80263149"],
  build(kit) {
    kit.frame("elizabeth-wirth");
    const building = kit.world.buildings.find((b) => b.id === "way/80263149");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = WIRTH_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const portals = Math.max(1, Math.floor(wall.length / 4.5));
      for (let i = 0; i < portals; i++) {
        const u = ((i + 0.5) * wall.length) / portals;
        opening(kit, wall, u, 0.3, lobby - 0.35, Math.min(3.8, wall.length / portals - 0.5), {
          lit: 0.8, frame: FRAME, opening: "portal",
        });
      }
      kit.slab(wall, 0, wall.length, lobby - 0.1, lobby + 0.35, 0.4, CANOPY);
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.35;
        const y1 = lobby + (k + 1) * storey - 0.4;
        const count = Math.max(1, Math.floor(wall.length / 4.2));
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) * wall.length) / count;
          opening(kit, wall, u, y0, y1, Math.min(3.2, wall.length / count - 0.4), {
            lit: 0.45, frame: FRAME, surround: null,
          });
        }
        // Horizontal slab belt every other storey — reads as the tiered overhangs.
        if (k % 2 === 1) {
          kit.slab(wall, 0, wall.length, y1, y1 + 0.35, 0.55, CANOPY);
        } else {
          kit.slab(wall, 0, wall.length, y0 - 0.12, y0, 0.12, DARK);
        }
      }
      kit.slab(wall, 0, wall.length, roof - 0.5, roof + 0.2, 0.35, DARK);
    });
    // Blue glass curtain wing on the north-east end of the plan.
    const [, maxX, minZ, maxZ] = outline.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const,
      [Infinity, -Infinity, Infinity, -Infinity] as const,
    );
    const glass = ccw([
      [maxX - 2, minZ + 2],
      [maxX + 1.5, minZ + 2],
      [maxX + 1.5, minZ + (maxZ - minZ) * 0.55],
      [maxX - 2, minZ + (maxZ - minZ) * 0.55],
    ]);
    kit.prism(glass, lobby, roof - 1, GLASS_WALL, DECK, SHADE);
    kit.solid(glass, lobby, roof - 1);
    // Flat entrance canopy projecting from the Sherbrooke face.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 7, mid + 7, lobby - 0.05, lobby + 0.5, 4.5, CANOPY);
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 5.8 - 0.18, mid + side * 5.8 + 0.18, 0.1, lobby - 0.05, 4.0, DARK);
    }
  },
};
