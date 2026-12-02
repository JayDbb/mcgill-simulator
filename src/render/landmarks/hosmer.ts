/**
 * Hosmer House (FEAT-215.6), modelled by hand: a reddish sandstone mansion with a columned
 * porch, mansard roof and dormers. Lettering is left out.
 *
 * Plan: the OSM outline of way/46867135. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the street front with McIntyre behind;
 * other sides and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const HOSMER_HEIGHT = { lobby: 4.2, storey: 3.6, storeys: 2, eave: 11.5, mansard: 15.8 } as const;

/** Long street span facing the approach (Commons winter shot). */
const FRONT = edgeWall([-502.55, 193.05], [-521.91, 219.93]);

const WALL: Paint = stone("greystone", "#9a6a52");
const TRIM: Paint = stone("smooth", "#c4b8a4");
const MANSARD: Paint = { surface: "smooth", color: "#4a5058", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#7a746c" };
const FRAME = "#3a3834";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 28;
}

export const hosmer: Landmark = {
  name: "hosmer-house",
  replaces: ["way/46867135"],
  build(kit) {
    kit.frame("hosmer-house");
    const building = kit.world.buildings.find((b) => b.id === "way/46867135");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, mansard } = HOSMER_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const front = isFront(wall);
      const bays = front ? 5 : Math.max(2, Math.floor(wall.length / 5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        opening(kit, wall, u, 0.35, lobby - 0.35, Math.min(1.8, bayW - 0.7), {
          lit: 0.55, frame: FRAME, opening: front && i === 2 ? "portal" : undefined,
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.6, bayW - 0.8), {
            lit: 0.35, frame: FRAME, surround: "#b8a890", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.3, eave + 0.2, 0.3, TRIM);
    });
    // Columned porch on the street face — Commons cue.
    const mid = FRONT.length / 2;
    const porch = ccw([
      onWall(FRONT, mid - 5.5, -0.1),
      onWall(FRONT, mid + 5.5, -0.1),
      onWall(FRONT, mid + 4.8, 4.5),
      onWall(FRONT, mid - 4.8, 4.5),
    ]);
    kit.prism(porch, lobby - 0.2, lobby + 0.45, TRIM, TRIM, TRIM);
    for (const side of [-1, 1, -0.35, 0.35] as const) {
      kit.slab(FRONT, mid + side * 3.6 - 0.25, mid + side * 3.6 + 0.25, 0.1, lobby - 0.2, 4.0, TRIM);
    }
    // Mansard roof with dormers.
    kit.prism(outline, eave, mansard - 1.2, MANSARD, MANSARD, MANSARD);
    kit.box(centre[0]! - 10, centre[0]! + 10, centre[1]! - 8, centre[1]! + 8, mansard - 1.2, mansard, MANSARD, MANSARD);
    for (const t of [0.25, 0.5, 0.75] as const) {
      const u = FRONT.length * t;
      kit.pediment(FRONT, u - 1.6, u + 1.6, eave + 0.2, 2.4, 1.2, WALL, MANSARD, 0.25);
      opening(kit, FRONT, u, eave + 0.4, eave + 2.0, 1.2, { lit: 0.3, frame: FRAME, surround: null });
    }
  },
};
