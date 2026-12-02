/**
 * Maison Louis-Joseph-Forget (1195 Sherbrooke Ouest), modelled by hand: pale limestone with a
 * dark slate mansard, three front dormers, a ground-floor canted bay, and a raised portal.
 * Lettering and signs are left out.
 *
 * Plan: the OSM outline of way/340253897. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the Sherbrooke front; other sides and
 * heights are guesses (pack height ~15.3 m).
 *
 * Frame: +s along the Sherbrooke face; out toward the street (NW). On the review pose,
 * +s reads left on screen, so Commons left→right is high u → low u.
 */
import { KIND } from "../facades/geometry.ts";
import { skirtRoof } from "./campusShared.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { footed } from "./footings.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { mansardDormer, type MansardSlope } from "./houseRoofs.ts";

export const FORGET_HEIGHT = {
  lobby: 4.6, storey: 3.6, eave: 8.8, mansard: 13.8, ridge: 15.3,
} as const;

/** World +s axis = Sherbrooke face; out toward the street (NW). */
const AXIS: readonly [number, number] = [-19.96, -14.39];
const ORIGIN: readonly [number, number] = [-191.68, 335.43];
const FRONT = edgeWall([0, 0], [24.61, 0]);

const WALL: Paint = stone("greystone", "#f2e9d0", 1.1, 2.1);
const TRIM: Paint = stone("smooth", "#f8f1e0", 1, 1.6);
const SLATE: Paint = { surface: "slate", color: "#3a444e", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#5a6068" };
const IRON: Paint = { surface: "smooth", color: "#1a1c20", kind: KIND.bare };
const FRAME = "#3a3834";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 20 && wall.origin[1]! < 1;
}

/** The long wall on the far side of the plan (d = 15), visible from the road beyond it. */
function isRear(wall: LongWall): boolean {
  return wall.length > 14 && wall.length < 20 && wall.out[1] > 0.5;
}

export const forget: Landmark = {
  name: "forget-house",
  replaces: ["way/340253897"],
  build(kit) {
    kit.frame("forget-house", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340253897");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, eave, mansard, ridge } = FORGET_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    const slope: MansardSlope = { eave, inset: 2.6, rise: mansard - eave };

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const rear = isRear(wall);
      const bays = front ? 3 : rear ? 3 : Math.max(1, Math.floor(wall.length / 5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        // Portal: Commons centre-right (mid-low u). Bay owns high-u left (i===2).
        if (front && i === 1) {
          const door = u - 0.4;
          opening(kit, wall, door, 0.5, lobby - 0.1, Math.min(2.5, bayW - 0.8), {
            lit: 0.4, frame: FRAME, surround: "#efe8dc", opening: "portal",
          });
          kit.halfDisc(wall, door, lobby - 0.1, 1.45, 0.12, TRIM);
          kit.slab(wall, door - 1.7, door + 1.7, 0.05, 0.5, 2.6, TRIM);
          kit.slab(wall, door - 1.5, door + 1.5, lobby - 0.05, lobby + 0.2, 1.1, TRIM);
        } else if (!(front && i === 2)) {
          opening(kit, wall, u, 0.75, lobby - 0.35, Math.min(1.55, bayW - 0.9), {
            lit: 0.4, frame: FRAME, surround: "#efe8dc", hood: "flat",
          });
        }
        if (!(front && i === 2)) {
          opening(kit, wall, u, lobby + 0.4, lobby + storey - 0.4, Math.min(1.55, bayW - 0.9), {
            lit: 0.35, frame: FRAME, surround: "#efe8dc", hood: "flat",
          });
        }
      }
      if (front || rear) {
        for (let i = 0; i < 3; i++) {
          const m = Math.max(0.9, bayW * 0.22);
          mansardDormer(kit, wall, slope, (i + 0.5) * bayW, bayW - 2 * m, 0.7, 2.5, 1.3, TRIM, SLATE, { lit: 0.35, frame: FRAME });
        }
      }
      kit.sill(wall, 0, wall.length, eave - 0.35, eave + 0.15, 0.55, TRIM);
    });

    const L = FRONT.length;

    // Steep slate mansard (the dormers stand on it, above), and a low slate hip over the deck.
    skirtRoof(kit, outline, eave, slope.inset, slope.rise, SLATE, DECK);
    kit.hipRoof(2.7, L - 2.7, 2.7, 12.1, mansard, ridge - mansard, SLATE);

    // Canted bay on Commons-left (high u).
    const bay = ccw([
      onWall(FRONT, L * 0.70, -0.08),
      onWall(FRONT, L * 0.98, -0.08),
      onWall(FRONT, L * 0.96, 3.7),
      onWall(FRONT, L * 0.84, 4.6),
      onWall(FRONT, L * 0.72, 3.7),
    ]);
    kit.prism(bay, footed(kit, bay, 0.1), lobby + storey - 0.15, WALL, TRIM, WALL);
    for (const [t, depth] of [[0.76, 3.5], [0.84, 4.5], [0.92, 3.5]] as const) {
      const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, depth) };
      opening(kit, face, L * t, 0.75, lobby - 0.3, 1.25, {
        lit: 0.45, frame: FRAME, surround: "#efe8dc", hood: "flat",
      });
      opening(kit, face, L * t, lobby + 0.35, lobby + storey - 0.35, 1.15, {
        lit: 0.4, frame: FRAME, surround: "#efe8dc", hood: "flat",
      });
    }

    kit.slab(FRONT, L * 0.32, L * 0.55, 0.05, 0.35, 3.2, TRIM);
    kit.slab(FRONT, 0.4, L - 0.4, 0.05, 1.2, 3.8, IRON);
  },
};
