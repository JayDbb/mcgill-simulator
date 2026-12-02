/**
 * Thomson House (FEAT-215.6), modelled by hand: a pale limestone townhouse with a
 * symmetrical three-bay front, raised central stoop and door, cornice and flat roof.
 * Lettering is left out.
 *
 * Plan: the OSM outline of way/165265063. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the McTavish Street front; other sides
 * and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const THOMSON_HEIGHT = { lobby: 4.4, storey: 3.5, storeys: 3, roof: 15.5 } as const;

/** McTavish Street front (Commons façade). */
const FRONT = edgeWall([-338.35, -51.83], [-326.18, -69.4]);

const WALL: Paint = stone("greystone", "#f0e6d0", 1.1, 2.5);
const TRIM: Paint = stone("smooth", "#f6eedd", 1, 1.6);
const DECK: Paint = { surface: "flat", color: "#9a968e" };
const DOOR: Paint = { surface: "smooth", color: "#2a2824", kind: KIND.bare };
const FRAME = "#3a3834";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 18;
}

export const thomson: Landmark = {
  name: "thomson-house",
  replaces: ["way/165265063"],
  build(kit) {
    kit.frame("thomson-house");
    const building = kit.world.buildings.find((b) => b.id === "way/165265063");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = THOMSON_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const front = isFront(wall);
      // Commons: three bays with a wide central portal — not a five-across window grid.
      const bays = front ? 3 : Math.max(2, Math.floor(wall.length / 5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const door = front && i === 1;
        if (door) {
          opening(kit, wall, u, 1.2, lobby - 0.15, Math.min(2.8, bayW - 0.8), {
            lit: 0.9, frame: FRAME, opening: "portal", surround: "#f0e8d8",
          });
          kit.panel(wall, u - 1.0, u + 1.0, 1.35, lobby - 0.35, 0.08, DOOR);
          kit.slab(wall, u - 1.3, u + 1.3, lobby - 0.15, lobby + 0.35, 0.2, TRIM);
        } else {
          opening(kit, wall, u, 0.9, lobby - 0.4, Math.min(1.7, bayW - 0.9), {
            lit: 0.45, frame: FRAME, surround: "#f0e8d8", hood: "flat",
          });
        }
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.45;
          const y1 = lobby + (k + 1) * storey - 0.5;
          opening(kit, wall, u, y0, y1, Math.min(door ? 2.0 : 1.55, bayW - 0.85), {
            lit: 0.35, frame: FRAME, surround: "#f0e8d8", hood: "flat",
          });
        }
      }
      // Deep cornice on brackets, a frieze band below it and a low parapet above (flat faces: 15 m away the sides are lost).
      kit.sill(wall, 0, wall.length, roof - 0.6, roof + 0.25, 0.7, TRIM);
      kit.sill(wall, 0, wall.length, roof + 0.7, roof + 0.95, 0.35, TRIM);
      kit.panel(wall, 0, wall.length, roof + 0.25, roof + 0.7, 0.3, TRIM);
      if (front) {
        for (let i = 0; i < 14; i++) {
          const u = ((i + 0.5) / 14) * wall.length;
          kit.panel(wall, u - 0.17, u + 0.17, roof - 1.1, roof - 0.6, 0.66, TRIM);
        }
      }
    });
    // Raised stone stoop — the cue the first review missed.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 2.8, mid + 2.8, 0.05, 0.55, 5.0, TRIM);
    kit.slab(FRONT, mid - 2.3, mid + 2.3, 0.55, 1.05, 3.8, TRIM);
    kit.slab(FRONT, mid - 1.8, mid + 1.8, 1.05, 1.45, 2.6, TRIM);
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 2.5 - 0.15, mid + side * 2.5 + 0.15, 0.1, 1.6, 4.5, TRIM);
    }
  },
};
