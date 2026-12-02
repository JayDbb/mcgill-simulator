/**
 * Charles Meredith House (1130 Avenue des Pins), modelled by hand: red brick with pale
 * stone quoins and window surrounds, a central stone arched entry under a pedimented bay,
 * and a dark slate hip roof with a front gable. Lettering and signs are left out.
 *
 * Plan: the OSM outline of way/340257925. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the courtyard front; other sides and
 * heights are guesses.
 *
 * Frame: +s along the 16 m courtyard front (out toward -d), so that the hip roof follows the walls. The front
 * edge runs the same way as the positively wound outline (an earlier frame had it reversed, which put the
 * stoop, gable and cornice inside the walls). Roof: a steep slate hip with a front gable over the entry, a low rear
 * hip, two tall chimneys.
 */
import { KIND } from "../facades/geometry.ts";
import { frontGable } from "./houseRoofs.ts";
import { edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { outlineQuoins } from "./ornament.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const MEREDITH_HEIGHT = { lobby: 4.4, storey: 3.6, storeys: 1, eave: 9.2, ridge: 13.8 } as const;

/** Courtyard front (Commons façade with arched stone entry): world start and direction of +s. */
const AXIS: readonly [number, number] = [-8.49, 13.37];
const ORIGIN: readonly [number, number] = [-504.9, -18.26];
const FRONT = edgeWall([0, 0], [15.84, 0]);

const WALL: Paint = brick("#a64e4a");
const CHIMNEY: Paint = brick("#964642");
const TRIM: Paint = stone("smooth", "#e4dac6");
const SLATE: Paint = { surface: "slate", color: "#5c5868", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8478" };
const FRAME = "#2e2a26";
const IRON: Paint = { surface: "smooth", color: "#1c1f27", kind: KIND.bare };

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 14 && wall.length < 18 && Math.abs(wall.origin[1]!) < 0.5;
}

export const meredith: Landmark = {
  name: "meredith-house",
  replaces: ["way/340257925"],
  build(kit) {
    kit.frame("meredith-house", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340257925");
    if (!building) return;
    const outline = kit.outline(building);
    // The ground climbs about a metre into the front wall: datum is the ground at the wall, and the stoop steps down
    // from the door to the lower ground (an earlier datum 2 m out left the door buried and dropped).
    kit.datum = kit.ground(onWall(FRONT, FRONT.length / 2, 0));
    const { lobby, storey, storeys, eave, ridge } = MEREDITH_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    outlineQuoins(kit, outline, 0, eave, TRIM, 0.55);
    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 3 : Math.max(2, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      // Stone surrounds on the courtyard front only; the other walls get plain glass (PERF-503).
      const dressing = front ? { surround: "#d2c8b4", hood: "flat" as const } : {};
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const door = front && i === 1;
        if (door) {
          // Commons: pale stone arched entry with lamps left as plain iron brackets.
          kit.panel(wall, u - 2.2, u + 2.2, 0.1, lobby + 0.4, 0.06, TRIM);
          roundArch(kit, wall, u, 0.35, lobby - 0.35, Math.min(2.6, bayW - 0.5), TRIM, {
            lit: 0.9, opening: "portal", frame: FRAME,
          });
          kit.halfDisc(wall, u, lobby - 0.35, 1.55, 0.2, TRIM);
          kit.slab(wall, u - 1.6, u + 1.6, lobby - 0.1, lobby + 0.35, 0.35, TRIM);
          // Pedimented upper window over the door.
          opening(kit, wall, u, lobby + 0.7, lobby + storey - 0.4, 1.6, {
            lit: 0.4, frame: FRAME, surround: "#d2c8b4", hood: "pediment",
          });
          kit.slab(wall, u - 1.1, u - 0.95, lobby - 0.2, lobby + 1.4, 0.55, IRON);
          kit.slab(wall, u + 0.95, u + 1.1, lobby - 0.2, lobby + 1.4, 0.55, IRON);
        } else {
          opening(kit, wall, u, 0.7, lobby - 0.4, Math.min(1.5, bayW - 0.9), {
            lit: 0.45, frame: FRAME, ...dressing,
          });
          for (let k = 0; k < storeys; k++) {
            const y0 = lobby + k * storey + 0.45;
            const y1 = lobby + (k + 1) * storey - 0.45;
            opening(kit, wall, u, y0, y1, Math.min(1.45, bayW - 0.95), {
              lit: 0.35, frame: FRAME, ...dressing,
            });
          }
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.2, 0.32, TRIM);
    });
    const mid = FRONT.length / 2;
    // Stoop: three steps down from the door to the lower ground in front of the wall.
    kit.slab(FRONT, mid - 2.4, mid + 2.4, -1.2, 0.3, 1.5, TRIM);
    kit.slab(FRONT, mid - 2.4, mid + 2.4, -1.2, -0.25, 2.5, TRIM);
    kit.slab(FRONT, mid - 2.4, mid + 2.4, -1.2, -0.8, 3.4, TRIM);
    // Steep slate hip, a low rear hip, the front gable over the entry, two tall chimneys.
    kit.hipRoof(-0.4, 16.2, -0.3, 13.8, eave + 0.15, ridge - eave, SLATE);
    kit.hipRoof(2.0, 14.9, 13.0, 19.8, eave + 0.15, 2.4, SLATE);
    frontGable(kit, FRONT, mid - 3.4, mid + 3.4, eave + 0.15, 3.3, 4.6, WALL, SLATE);
    kit.sill(FRONT, mid - 3.6, mid + 3.6, eave - 0.1, eave + 0.2, 0.5, TRIM);
    opening(kit, FRONT, mid, eave + 0.5, eave + 2.4, 1.2, { lit: 0.3, frame: FRAME, surround: "#d2c8b4" });
    for (const [s, d, top] of [[2.6, 8.5, eave + 8.3], [13.2, 6.0, eave + 8.0]] as const) {
      kit.box(s - 0.8, s + 0.8, d - 0.8, d + 0.8, eave, top, CHIMNEY, TRIM);
      kit.box(s - 1.0, s + 1.0, d - 1.0, d + 1.0, top - 0.3, top + 0.25, TRIM, TRIM);
    }
  },
};
