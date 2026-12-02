/**
 * Stewart Biology Building (1205 Docteur Penfield Avenue), modelled by hand as an L-shaped
 * eight-storey block: warm brown brick with pale concrete piers and floor bands, dark window
 * ribbons, a glazed ground floor, a flat parapet roof with a plant penthouse and an entrance
 * canopy on the east side.
 *
 * VERIFIED: the plan is the OSM outline of way/19913855 (a 21 m wide main block about 80 m long
 * and a cross wing about 55 m long), the 37 m height (OSM `height`), and the entrance position
 * (the start of footpath way/1218406659, which begins against that wall).
 * APPROXIMATED: the storey count, bay rhythm, brick and concrete colours, canopy, penthouse and the
 * brick stair tower with its stone cap on the roof (its spot is a guess).
 * No photograph of the building was available.
 */
import type { Kit, Paint, Wall } from "./kit.ts";
import { onWall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { penthouse } from "./campusBlock.ts";

/** Direction of the main block (verified: OSM edge from (-436.7, 74.5) to (-468.4, 121.2)). */
export const STEWART_AXIS = [-0.562, 0.828] as const;
export const STEWART_HEIGHT = { ground: 5, storey: 3.85, storeys: 8, roof: 37 } as const;
/** World position of the start of way/1218406659, where the entrance stands. */
const DOOR_WORLD = [-449, 97] as const;
/** A point inside the main block, for the penthouse (middle of its two long sides). */
const PENTHOUSE_WORLD = [-452, 88] as const;
/** A second roof point inside the main block, 22 m further along its axis (approximate). */
const TOWER_WORLD = [-465, 106] as const;

const WALL: Paint = brick("#a86e55", 0.8, 0.8);
const PIER: Paint = stone("concrete", "#cfc9bc");
const BAND: Paint = stone("concrete", "#bdb7aa");
const DECK: Paint = { surface: "flat", color: "#8e8b84" };
const FRAME = "#2f3a42";

type Hit = { wall: Wall & { length: number }; u: number; gap: number };

export const stewart: Landmark = {
  name: "stewart-biology",
  replaces: ["way/19913855"],
  build(kit: Kit) {
    kit.frame("stewart-biology", STEWART_AXIS);
    const building = kit.world.buildings.find((b) => b.id === "way/19913855");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    kit.datum = kit.ground(centre);
    const { ground, storey, storeys, roof } = STEWART_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    const door = kit.toFrame([DOOR_WORLD[0], DOOR_WORLD[1]]);
    const found: { hit: Hit | null } = { hit: null };
    eachWall(outline, (wall) => {
      if (wall.length < 4) return;
      const u = Math.min(wall.length, Math.max(0, (door[0] - wall.origin[0]) * wall.along[0] + (door[1] - wall.origin[1]) * wall.along[1]));
      const [s, d] = onWall(wall, u);
      const gap = Math.hypot(s - door[0], d - door[1]);
      if (!found.hit || gap < found.hit.gap) found.hit = { wall, u, gap };
      kit.slab(wall, 0, wall.length, roof - 1.2, roof + 0.8, 0.4, BAND);
      const bays = Math.max(1, Math.round(wall.length / 4.4));
      const bay = wall.length / bays;
      for (let k = 0; k < storeys; k++) {
        const y0 = ground + k * storey;
        kit.panel(wall, 0, wall.length, y0 - 0.3, y0 + 0.15, 0.12, BAND);
        for (let i = 0; i < bays; i++) {
          opening(kit, wall, (i + 0.5) * bay, y0 + 0.9, y0 + storey - 0.7, bay - 1.3, { lit: 0.4, frame: FRAME, surround: null });
        }
      }
      for (let i = 0; i <= bays; i++) {
        const u0 = Math.min(wall.length - 0.25, Math.max(0.25, i * bay));
        kit.panel(wall, u0 - 0.25, u0 + 0.25, 0.4, roof - 1.2, 0.2, PIER);
      }
      for (let i = 0; i < bays; i++) {
        opening(kit, wall, (i + 0.5) * bay, 0.5, ground - 0.8, bay - 1.2, { lit: 0.55, frame: FRAME, surround: null });
      }
    });
    const hit = found.hit;
    if (hit && hit.gap < 8) {
      const { wall, u } = hit;
      const at = Math.min(wall.length - 3.2, Math.max(3.2, u));
      opening(kit, wall, at, 0.2, ground - 0.9, 3, { lit: 0.85, frame: FRAME, opening: "portal", surround: null });
      kit.slab(wall, at - 3.2, at + 3.2, ground - 0.8, ground - 0.1, 3.6, BAND);
      for (const side of [-2.9, 2.9]) {
        const [s, d] = onWall(wall, at + side, 3.2);
        kit.box(s - 0.22, s + 0.22, d - 0.22, d + 0.22, 0, ground - 0.8, PIER);
      }
    }
    const [ps, pd] = kit.toFrame([PENTHOUSE_WORLD[0], PENTHOUSE_WORLD[1]]);
    kit.box(ps - 7, ps + 7, pd - 4, pd + 4, roof + 0.1, roof + 4, BAND, DECK);
    // Roofline: a taller brick stair/lift tower with an overhanging stone cap, towards the south end of the main block.
    // Its spot is a guess (the pack has no roof detail); `penthouse` shrinks or drops it if it would hang over a wall.
    const tower = kit.toFrame([TOWER_WORLD[0], TOWER_WORLD[1]]);
    if (penthouse(kit, outline, roof, 10, [3.2, 3.2], WALL, PIER, tower)) {
      kit.box(tower[0] - 3.8, tower[0] + 3.8, tower[1] - 3.8, tower[1] + 3.8, roof + 10, roof + 10.6, BAND, BAND);
    }
  },
};
