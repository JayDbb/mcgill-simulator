/**
 * Wilson Hall (FEAT-215.6), modelled by hand: a dark brown brick residence hall with paired
 * street gables, a projecting bay window, and a stone stoop entry. Lettering is left out.
 *
 * Plan: the OSM outline of way/21341788. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the University Street front; other sides
 * and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const WILSON_HEIGHT = { lobby: 3.8, storey: 3.4, storeys: 3, eave: 14.2, ridge: 19.5 } as const;

/** Long University Street span (Commons façade with the twin gables). */
const FRONT = edgeWall([-114.02, -307.71], [-86.74, -288.96]);

const BRICK: Paint = brick("#5a3a32");
const TRIM: Paint = stone("smooth", "#c4beb2");
const SLATE: Paint = { surface: "smooth", color: "#4a5058", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#7a746c" };
const FRAME = "#2a2826";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 28;
}

export const wilson: Landmark = {
  name: "wilson-hall",
  replaces: ["way/21341788"],
  build(kit) {
    kit.frame("wilson-hall");
    const building = kit.world.buildings.find((b) => b.id === "way/21341788");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, ridge } = WILSON_HEIGHT;
    kit.mass(outline, eave, BRICK, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const front = isFront(wall);
      const bays = front ? 6 : Math.max(2, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        opening(kit, wall, u, 0.35, lobby - 0.35, Math.min(1.6, bayW - 0.7), {
          lit: 0.55, frame: FRAME, opening: i === Math.floor(bays / 2) && front ? "portal" : undefined,
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.5, bayW - 0.75), {
            lit: 0.35, frame: FRAME, surround: null,
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.15, 0.25, TRIM);
    });
    // Twin street gables — Commons cue (no AABB roof lid; that hid the peaks).
    for (const t of [0.25, 0.75] as const) {
      const u = FRONT.length * t;
      const gable = ccw([
        onWall(FRONT, u - 5.0, -0.1),
        onWall(FRONT, u + 5.0, -0.1),
        onWall(FRONT, u + 4.2, 4.0),
        onWall(FRONT, u - 4.2, 4.0),
      ]);
      kit.prism(gable, eave - 0.3, eave + 0.55, BRICK, SLATE, BRICK);
      kit.solid(gable, eave - 0.3, eave + 0.55);
      kit.pediment(FRONT, u - 4.8, u + 4.8, eave + 0.5, 5.2, 0.35, BRICK, SLATE, 0.4);
      opening(kit, FRONT, u, eave + 0.8, eave + 4.2, 1.25, { lit: 0.3, frame: FRAME, surround: null });
    }
    // Projecting bay window on the street face.
    const bayU = FRONT.length * 0.48;
    const bay = ccw([
      onWall(FRONT, bayU - 2.6, -0.05),
      onWall(FRONT, bayU + 2.6, -0.05),
      onWall(FRONT, bayU + 2.2, 3.2),
      onWall(FRONT, bayU - 2.2, 3.2),
    ]);
    kit.prism(bay, lobby + 0.15, lobby + storey * 2 + 0.2, BRICK, TRIM, BRICK);
    kit.solid(bay, lobby + 0.15, lobby + storey * 2 + 0.2);
    const bayFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, 3.0) };
    for (let k = 0; k < 2; k++) {
      const y0 = lobby + k * storey + 0.5;
      opening(kit, bayFace, bayU, y0, y0 + storey - 0.85, 3.2, { lit: 0.4, frame: FRAME, surround: null });
    }
    // Stone stoop under the door.
    const doorU = FRONT.length * 0.58;
    kit.slab(FRONT, doorU - 1.8, doorU + 1.8, 0.05, 0.7, 3.2, TRIM);
    kit.slab(FRONT, doorU - 1.2, doorU + 1.2, 0.7, 1.15, 2.6, TRIM);
    // Low rear roof mass only (keeps gable silhouette clear on the street face).
    void ridge;
    kit.box(
      centre[0]! - 12, centre[0]! + 8, centre[1]! - 6, centre[1]! + 12,
      eave, eave + 2.8, SLATE, SLATE,
    );
  },
};
