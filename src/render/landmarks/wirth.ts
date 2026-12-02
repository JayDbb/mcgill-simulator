/**
 * Elizabeth Wirth Music Building / New Music Building (FEAT-215.6), modelled by hand: a tall
 * grey concrete tower with a recessed glass lobby, deep horizontal slab belts, a blue glass
 * curtain wing, and a flat entrance canopy on the street corner.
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

export const WIRTH_HEIGHT = { lobby: 5.5, storey: 3.7, storeys: 8, roof: 37 } as const;

/** East-south street corner span — keeps the review camera off Strathcona Music. */
const FRONT = edgeWall([212.33, -274.11], [191.51, -264.69]);

const PANEL: Paint = stone("concrete", "#c4c0b8");
const DARK: Paint = stone("smooth", "#5a5854");
const GLASS_WALL: Paint = { surface: "smooth", color: "#3a5878", kind: KIND.bare };
const FRAME = "#9aa2aa";
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const CANOPY: Paint = { surface: "smooth", color: "#e4e0d8", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#2a2c30", kind: KIND.bare };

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
      // Tall continuous glass lobby (recessed look via dark surround portals).
      const portals = Math.max(1, Math.floor(wall.length / 5));
      for (let i = 0; i < portals; i++) {
        const u = ((i + 0.5) * wall.length) / portals;
        opening(kit, wall, u, 0.25, lobby - 0.3, Math.min(4.2, wall.length / portals - 0.4), {
          lit: 0.85, frame: FRAME, opening: "portal",
        });
      }
      kit.slab(wall, 0, wall.length, lobby - 0.05, lobby + 0.45, 0.55, CANOPY);
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.4;
        const y1 = lobby + (k + 1) * storey - 0.35;
        // Wide horizontal ribbon windows — modern panel tower, not punched greystone.
        const count = Math.max(1, Math.floor(wall.length / 5.5));
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) * wall.length) / count;
          opening(kit, wall, u, y0, y1, Math.min(4.0, wall.length / count - 0.35), {
            lit: 0.5, frame: FRAME, surround: null,
          });
        }
        // Deep pale slab belts every storey — the Commons tiered overhang cue.
        kit.slab(wall, 0, wall.length, y1 - 0.05, y1 + 0.4, 0.7, CANOPY);
      }
      kit.slab(wall, 0, wall.length, roof - 0.55, roof + 0.25, 0.4, DARK);
    });
    const [minX, maxX, minZ, maxZ] = outline.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const,
      [Infinity, -Infinity, Infinity, -Infinity] as const,
    );
    // Broad blue glass curtain on the north-east flank — fills silhouette against Strathcona stone.
    // Only along the flank that reaches the east edge: a slab the length of the whole bounding box
    // stood 50 m out in the open and walled off a path.
    const flank = outline.filter(([x]) => x > maxX - 8).map(([, z]) => z);
    const glass = ccw([
      [maxX - 1, Math.min(...flank) - 1],
      [maxX + 3, Math.min(...flank) - 1],
      [maxX + 3, Math.max(...flank) - 1],
      [maxX - 1, Math.max(...flank) - 1],
    ]);
    kit.prism(glass, "ground", roof + 0.2, GLASS_WALL, DECK, SHADE);
    kit.solid(glass, "ground", roof + 0.2);
    eachWall(ccw(glass), (wall) => {
      if (wall.length < 2) return;
      for (let k = 0; k < storeys + 1; k++) {
        const y0 = lobby * (k === 0 ? 0.1 : 1) + Math.max(0, k - 1) * storey + 0.5;
        const y1 = y0 + storey - 0.8;
        if (y1 > roof - 1) break;
        opening(kit, wall, wall.length / 2, y0, y1, wall.length - 0.6, {
          lit: 0.55, frame: "#6a7888", surround: null,
        });
      }
    });
    // Deep flat entrance canopy on the east-south corner.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 6, mid + 6, lobby - 0.05, lobby + 0.55, 5.5, CANOPY);
    for (const side of [-1, 1, 0] as const) {
      kit.slab(FRONT, mid + side * 4.5 - 0.2, mid + side * 4.5 + 0.2, 0.1, lobby - 0.05, 5.0, DARK);
    }
    // Low roof crown so the tower reads taller than neighbouring stone halls.
    kit.box(minX + 8, maxX - 4, minZ + 4, maxZ - 10, roof, roof + 2.4, DARK, DECK);
  },
};
