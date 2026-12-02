/**
 * Hosmer House (FEAT-215.6), modelled by hand: a reddish sandstone mansion with a columned
 * porch, mansard roof and dormers. Lettering is left out.
 *
 * Plan: the OSM outline of way/46867135. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the street front with McIntyre behind;
 * other sides and heights are guesses.
 *
 * Frame: +s along the 33 m street front (out toward -d) so that the roof follows the walls: a sloped mansard
 * skirt with five gabled dormers and a low hip on top, two chimneys (heights and slope are guesses).
 */
import { KIND } from "../facades/geometry.ts";
import { skirtRoof } from "./campusShared.ts";
import { balusters } from "./ornament.ts";
import { mansardDormer, type MansardSlope } from "./houseRoofs.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const HOSMER_HEIGHT = { lobby: 4.2, storey: 3.6, storeys: 2, eave: 11.5, mansard: 15.1 } as const;

/** Long street span facing the approach (Commons winter shot): world start and direction of +s. */
const AXIS: readonly [number, number] = [-19.36, 26.88];
const ORIGIN: readonly [number, number] = [-502.55, 193.05];
const FRONT = edgeWall([0, 0], [33.12, 0]);

const WALL: Paint = stone("greystone", "#cc8c6a");
const TRIM: Paint = stone("smooth", "#e0d4bc");
const MANSARD: Paint = { surface: "slate", color: "#44524e", kind: KIND.bare };
const CHIMNEY: Paint = stone("greystone", "#a46c52");
const DECK: Paint = { surface: "flat", color: "#7a746c" };
const FRAME = "#3a3834";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 28 && Math.abs(wall.origin[1]!) < 0.5;
}

export const hosmer: Landmark = {
  name: "hosmer-house",
  replaces: ["way/46867135"],
  build(kit) {
    kit.frame("hosmer-house", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/46867135");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground(onWall(FRONT, FRONT.length / 2, 1));
    const { lobby, storey, storeys, eave, mansard } = HOSMER_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const front = isFront(wall);
      const bays = front ? 5 : Math.max(2, Math.floor(wall.length / 5));
      const bayW = wall.length / bays;
      // Stone surrounds only on the street front; the other walls get plain glass (PERF-503).
      const dressing = front ? { surround: "#d8cab0", hood: "flat" as const } : {};
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        opening(kit, wall, u, 0.35, lobby - 0.35, Math.min(1.8, bayW - 0.7), {
          lit: 0.55, frame: FRAME, ...(front && i === 2 ? { opening: "portal" as const } : {}),
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.6, bayW - 0.8), {
            lit: 0.35, frame: FRAME, ...dressing,
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.3, eave + 0.2, 0.3, TRIM);
    });
    // Columned porch on the street face — Commons cue: wide, four stout columns, a roof deck with a balustrade.
    const mid = FRONT.length / 2;
    const porch = ccw([
      onWall(FRONT, mid - 6.2, -0.1),
      onWall(FRONT, mid + 6.2, -0.1),
      onWall(FRONT, mid + 5.6, 4.8),
      onWall(FRONT, mid - 5.6, 4.8),
    ]);
    kit.prism(porch, lobby - 0.25, lobby + 0.45, TRIM, TRIM, TRIM);
    for (const side of [-1, 1, -0.33, 0.33] as const) {
      kit.slab(FRONT, mid + side * 4.5 - 0.3, mid + side * 4.5 + 0.3, 0.1, lobby - 0.25, 4.3, TRIM);
    }
    balusters(kit, { ...FRONT, origin: onWall(FRONT, 0, 4.6) }, mid - 5.6, mid + 5.6, lobby + 0.45, lobby + 1.4, TRIM, 0.1, 0.75);

    // Mansard roof: a sloped slate skirt round the block, a low hip on top, five gabled dormers on the front.
    const slope: MansardSlope = { eave, inset: 2.8, rise: mansard - eave };
    const top = skirtRoof(kit, [[33.1, 0], [33.9, 18.8], [0.5, 19.9], [0, 0]], eave, slope.inset, slope.rise, MANSARD, MANSARD);
    const [lo, hi] = [Math.min(...top.map((p) => p[0])), Math.max(...top.map((p) => p[0]))];
    kit.hipRoof(lo, hi, 2.8, 17.0, mansard, 1.4, MANSARD);
    const bayW = FRONT.length / 5;
    for (let i = 0; i < 5; i++) {
      mansardDormer(kit, FRONT, slope, (i + 0.5) * bayW, 2.0, 0.45, 1.9, 1.0, TRIM, MANSARD, { lit: 0.3, frame: FRAME });
    }
    for (const [s, d] of [[6.5, 8.0], [26.5, 11.0]] as const) {
      kit.box(s - 0.9, s + 0.9, d - 0.9, d + 0.9, mansard - 0.5, mansard + 3.4, CHIMNEY, TRIM);
      kit.box(s - 1.1, s + 1.1, d - 1.1, d + 1.1, mansard + 3.1, mansard + 3.6, TRIM, TRIM);
    }
  },
};
