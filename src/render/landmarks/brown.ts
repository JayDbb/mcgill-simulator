/**
 * Brown Student Services Building (FEAT-215.6), modelled by hand: dark charcoal brick mass
 * with a glass ground storey, large upper windows, and a flat metal canopy over the clinic /
 * Peel approach.
 *
 * Plan: the OSM outline of way/30176563. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the clinic and Peel entrances; other sides
 * and heights are guesses. Signs, logos and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const BROWN_HEIGHT = { lobby: 4.6, storey: 3.5, storeys: 4, roof: 20 } as const;

/** Long south-west span used for the clinic / street canopy. */
const FRONT = edgeWall([-266.77, 19.11], [-246.97, 2.32]);

/** Charcoal masonry — brick atlas stays too red under the pixel look vs the Commons clinic shot. */
const WALL: Paint = stone("concrete", "#3a3836");
const BAND: Paint = stone("smooth", "#6a6660");
const DARK: Paint = { surface: "smooth", color: "#2e2c2a", kind: KIND.bare };
const CANOPY: Paint = { surface: "smooth", color: "#9a9ea2", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#7a7670" };
const FRAME = "#3a3c40";
const GLASS = "#5a6878";

export const brown: Landmark = {
  name: "brown",
  replaces: ["way/30176563"],
  build(kit) {
    kit.frame("brown");
    const building = kit.world.buildings.find((b) => b.id === "way/30176563");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = BROWN_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const portals = Math.max(1, Math.floor(wall.length / 4.5));
      for (let i = 0; i < portals; i++) {
        const u = ((i + 0.5) * wall.length) / portals;
        opening(kit, wall, u, 0.3, lobby - 0.4, Math.min(3.6, wall.length / portals - 0.5), {
          lit: 0.75, frame: GLASS, opening: "portal",
        });
      }
      kit.slab(wall, 0, wall.length, lobby - 0.15, lobby + 0.25, 0.3, BAND);
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.4;
        const y1 = lobby + (k + 1) * storey - 0.45;
        const count = Math.max(1, Math.floor(wall.length / 3.8));
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) * wall.length) / count;
          opening(kit, wall, u, y0, y1, Math.min(2.8, wall.length / count - 0.45), {
            lit: 0.4, frame: FRAME, surround: null,
          });
        }
        kit.slab(wall, 0, wall.length, y0 - 0.15, y0, 0.12, DARK);
      }
      kit.slab(wall, 0, wall.length, roof - 0.4, roof + 0.15, 0.28, BAND);
    });
    // Flat metal canopy over the clinic / Peel approach.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 5.5, mid + 5.5, lobby - 0.1, lobby + 0.45, 3.8, CANOPY);
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 4.6 - 0.15, mid + side * 4.6 + 0.15, 0.1, lobby - 0.1, 3.4, DARK);
    }
    // Low roof plant / mechanical mass.
    kit.box(-270, -250, 5, 25, roof, roof + 1.8, WALL, DECK);
  },
};
