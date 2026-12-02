/**
 * Davis House (3654 Promenade Sir-William-Osler), modelled by hand: red brick over a pale
 * stone basement, a projecting three-window bay, a columned porch with stone balustrade, and
 * a dark slate roof with a central dormer. Lettering is left out.
 *
 * Plan: the OSM outline of way/340259593. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the street front; other sides and heights
 * are guesses.
 *
 * Frame: +s along the street front (the 14 m span at d = 0, out toward -d), so that the roofs, which are
 * axis-aligned boxes, follow the walls. Roofs (guess from the plan): a hip over the street wing and a cross hip
 * over the set-back east wing, a front gable over the bay, two tall chimneys.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { baseCourse, footed } from "./footings.ts";
import { frontGable } from "./houseRoofs.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { outlineQuoins } from "./ornament.ts";
import { eachWall, opening } from "./stonework.ts";

export const DAVIS_HEIGHT = {
  basement: 1.8, lobby: 5.6, storey: 3.5, storeys: 2, eave: 13.2, ridge: 18.2,
} as const;

/** World start and direction of the street front span carrying the bay and porch (Commons façade). */
const AXIS: readonly [number, number] = [8.38, -11.49];
const ORIGIN: readonly [number, number] = [-582.04, 163.4];
const FRONT = edgeWall([0, 0], [14.22, 0]);

const WALL: Paint = brick("#b45a4c");
const BASE: Paint = stone("rusticated", "#e4ddd0");
const TRIM: Paint = stone("smooth", "#ebe4d6");
const SLATE: Paint = { surface: "slate", color: "#4a5870", kind: KIND.bare };
const CHIMNEY: Paint = brick("#a85a42");
const DECK: Paint = { surface: "flat", color: "#8a8478" };
const FRAME = "#2e2a26";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 12 && Math.abs(wall.origin[1]!) < 0.5;
}

export const davis: Landmark = {
  name: "davis-house",
  replaces: ["way/340259593"],
  build(kit) {
    kit.frame("davis-house", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340259593");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground(onWall(FRONT, FRONT.length / 2, 2));
    const { basement, lobby, storey, storeys, eave } = DAVIS_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    // Pale stone basement — Commons cue.
    eachWall(outline, (wall) => {
      if (wall.length < 2) return;
      baseCourse(kit, wall, 0.05, wall.length - 0.05, basement, 0.1, BASE);
    });
    outlineQuoins(kit, outline, basement, eave, TRIM, 0.5);
    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 5 : Math.max(1, Math.floor(wall.length / 4.6));
      const bayW = wall.length / bays;
      // Stone surrounds only on the street front and east wing front; the other walls get plain glass (PERF-503).
      const dressing = front || wall.length > 12 ? { surround: "#ebe4d6", hood: "flat" as const } : {};
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        // Skip the bay/porch slots on the front; those get dedicated geometry.
        if (front && (i === 1 || i === 2 || i === 3)) continue;
        opening(kit, wall, u, basement + 0.4, lobby - 0.4, Math.min(1.4, bayW - 0.9), {
          lit: 0.4, frame: FRAME, ...dressing,
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.35, bayW - 0.95), {
            lit: 0.35, frame: FRAME, ...dressing,
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.2, 0.32, TRIM);
    });
    // Projecting three-window bay — Commons centre cue.
    const bayU = FRONT.length * 0.38;
    const bay = ccw([
      onWall(FRONT, bayU - 3.2, -0.05),
      onWall(FRONT, bayU + 3.2, -0.05),
      onWall(FRONT, bayU + 2.8, 2.4),
      onWall(FRONT, bayU - 2.8, 2.4),
    ]);
    kit.prism(bay, footed(kit, bay, basement), lobby + storey * storeys - 0.3, WALL, TRIM, TRIM);
    const bayFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, 2.35) };
    for (const du of [-1.7, 0, 1.7] as const) {
      opening(kit, bayFace, bayU + du, basement + 0.5, lobby - 0.45, 1.35, {
        lit: 0.5, frame: FRAME, surround: "#ebe4d6", hood: "flat",
      });
      opening(kit, bayFace, bayU + du, lobby + 0.45, lobby + storey - 0.45, 1.3, {
        lit: 0.4, frame: FRAME, surround: "#ebe4d6", hood: "flat",
      });
      opening(kit, bayFace, bayU + du, lobby + storey + 0.4, lobby + storey * 2 - 0.5, 1.25, {
        lit: 0.35, frame: FRAME, surround: "#ebe4d6", hood: "flat",
      });
    }
    kit.prism(bay, lobby + storey * storeys - 0.3, lobby + storey * storeys + 0.35, TRIM, TRIM, TRIM);
    // Columned porch with balustrade — Commons right cue.
    const porchU = FRONT.length * 0.78;
    const porch = ccw([
      onWall(FRONT, porchU - 3.6, -0.05),
      onWall(FRONT, porchU + 3.6, -0.05),
      onWall(FRONT, porchU + 3.2, 3.6),
      onWall(FRONT, porchU - 3.2, 3.6),
    ]);
    kit.prism(porch, footed(kit, porch, basement + 0.15), basement + 0.45, TRIM, TRIM, TRIM);
    kit.prism(porch, lobby - 0.25, lobby + 0.35, TRIM, TRIM, TRIM);
    for (const side of [-1, 1, -0.35, 0.35] as const) {
      const u = porchU + side * 2.4;
      kit.slab(FRONT, u - 0.22, u + 0.22, basement + 0.45, lobby - 0.25, 3.3, TRIM);
    }
    // Balustrade posts on the porch edge.
    for (let i = 0; i <= 4; i++) {
      const u = porchU - 3.2 + (i / 4) * 6.4;
      kit.slab(FRONT, u - 0.12, u + 0.12, basement + 0.45, basement + 1.35, 3.55, TRIM);
    }
    opening(kit, FRONT, porchU, basement + 0.55, lobby - 0.35, 2.2, {
      lit: 0.85, frame: FRAME, opening: "portal", surround: "#ebe4d6",
    });
    // Slate roofs: a hip over the street wing (ridge along d) and a cross hip over the set-back east wing, a front
    // gable over the bay, two chimneys.
    kit.hipRoof(-0.3, 14.9, -0.3, 20.2, eave + 0.15, 5.0, SLATE);
    kit.hipRoof(14.3, 28.5, 3.2, 15.8, eave + 0.15, 4.0, SLATE);
    frontGable(kit, FRONT, bayU - 2.6, bayU + 2.6, eave + 0.15, 3.4, 5.0, WALL, SLATE);
    opening(kit, FRONT, bayU, eave + 0.55, eave + 2.3, 1.3, { lit: 0.3, frame: FRAME, surround: null });
    for (const [s, d, top] of [[7.2, 12.0, eave + 6.9], [21.0, 9.5, eave + 5.8]] as const) {
      kit.box(s - 0.8, s + 0.8, d - 0.8, d + 0.8, eave, top, CHIMNEY, TRIM);
      kit.box(s - 1.0, s + 1.0, d - 1.0, d + 1.0, top - 0.3, top + 0.2, TRIM, TRIM);
    }
  },
};
