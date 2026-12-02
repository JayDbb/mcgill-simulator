/**
 * Faculty of Education (the Education Building, 3700 McTavish Street), modelled by hand as a
 * six-storey mid-century block: pale precast piers between dark window ribbons, a glazed ground
 * floor, a flat roof with a parapet band and a small plant penthouse, and an entrance canopy.
 *
 * VERIFIED: the plan is the OSM outline of way/46867137 (about 80 by 31 m, with its 1 m pier
 * jogs kept: walls under 4 m get no windows), the 24.5 m height (OSM `height`), and the entrance
 * position (the end of the footpath way/1460738168, which stops against the west wall).
 * APPROXIMATED: the storey count, bay rhythm, colours and canopy size. No photograph of the
 * building was available (the aerial reference only labels it under trees).
 */
import type { Kit, Paint, Wall } from "./kit.ts";
import { onWall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

/** Long axis of the building (verified from the OSM outline: first long edge, normalised). */
export const EDUCATION_AXIS = [0.543, -0.84] as const;
export const EDUCATION_HEIGHT = { ground: 4.5, storey: 4, storeys: 5, roof: 24.5 } as const;
/** World position of the end of way/1460738168, where the entrance stands. */
const DOOR_WORLD = [-401, -75] as const;

const PIER: Paint = stone("concrete", "#dcd3bd");
const BAND: Paint = stone("concrete", "#c4baa4");
const DECK: Paint = { surface: "flat", color: "#8e8b84" };
const FRAME = "#39434a";

type Hit = { wall: Wall & { length: number }; u: number; gap: number };

export const education: Landmark = {
  name: "education",
  replaces: ["way/46867137"],
  build(kit: Kit) {
    kit.frame("education", EDUCATION_AXIS);
    const building = kit.world.buildings.find((b) => b.id === "way/46867137");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    kit.datum = kit.ground(centre);
    const { ground, storey, storeys, roof } = EDUCATION_HEIGHT;
    kit.mass(outline, roof, PIER, DECK);
    const door = kit.toFrame([DOOR_WORLD[0], DOOR_WORLD[1]]);
    const found: { hit: Hit | null } = { hit: null };
    eachWall(outline, (wall) => {
      if (wall.length < 4) return;
      const u = Math.min(wall.length, Math.max(0, (door[0] - wall.origin[0]) * wall.along[0] + (door[1] - wall.origin[1]) * wall.along[1]));
      const [s, d] = onWall(wall, u);
      const gap = Math.hypot(s - door[0], d - door[1]);
      if (!found.hit || gap < found.hit.gap) found.hit = { wall, u, gap };
      kit.slab(wall, 0, wall.length, roof - 0.9, roof + 0.7, 0.35, BAND);
      const bays = Math.max(1, Math.round(wall.length / 4.5));
      const bay = wall.length / bays;
      for (let k = 0; k < storeys; k++) {
        const y0 = ground + k * storey;
        kit.panel(wall, 0, wall.length, y0 - 0.4, y0 + 0.1, 0.14, BAND);
        for (let i = 0; i < bays; i++) {
          opening(kit, wall, (i + 0.5) * bay, y0 + 0.85, y0 + storey - 0.6, bay - 1.2, { lit: 0.4, frame: FRAME, surround: null });
        }
      }
      for (let i = 0; i <= bays; i++) {
        const u0 = Math.min(wall.length - 0.25, Math.max(0.25, i * bay));
        kit.panel(wall, u0 - 0.25, u0 + 0.25, 0.4, roof - 0.9, 0.2, PIER);
      }
      // Glazed ground floor between the piers.
      for (let i = 0; i < bays; i++) {
        opening(kit, wall, (i + 0.5) * bay, 0.5, ground - 0.7, bay - 1.1, { lit: 0.55, frame: FRAME, surround: null });
      }
    });
    const hit = found.hit;
    if (hit && hit.gap < 6) {
      const { wall, u } = hit;
      const at = Math.min(wall.length - 3.2, Math.max(3.2, u));
      opening(kit, wall, at, 0.2, ground - 0.8, 2.8, { lit: 0.85, frame: FRAME, opening: "portal", surround: null });
      kit.slab(wall, at - 3, at + 3, ground - 0.7, ground - 0.1, 3.4, BAND);
      for (const side of [-2.7, 2.7]) {
        const [s, d] = onWall(wall, at + side, 3.0);
        kit.box(s - 0.2, s + 0.2, d - 0.2, d + 0.2, 0, ground - 0.7, PIER);
      }
    }
    // Plant penthouse on the roof, over the middle of the block.
    const [cs, cd] = centre;
    kit.box(cs - 7, cs + 7, cd - 3.5, cd + 3.5, roof + 0.1, roof + 3.4, BAND, DECK);
  },
};
