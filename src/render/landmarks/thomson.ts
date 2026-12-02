/**
 * Thomson House (FEAT-215.6), modelled by hand: a pale limestone townhouse with a
 * symmetrical front, central stoop entry, cornice and flat roof. Lettering is left out.
 *
 * Plan: the OSM outline of way/165265063. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the McTavish Street front; other sides
 * and heights are guesses.
 */
import { edgeWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const THOMSON_HEIGHT = { lobby: 4.0, storey: 3.5, storeys: 3, roof: 15.2 } as const;

/** McTavish Street front (Commons façade). */
const FRONT = edgeWall([-338.35, -51.83], [-326.18, -69.4]);

const WALL: Paint = stone("greystone", "#d6d0c4");
const TRIM: Paint = stone("smooth", "#c4beb2");
const DECK: Paint = { surface: "flat", color: "#9a968e" };
const FRAME = "#4a4844";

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
      const bays = front ? 5 : Math.max(2, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const door = front && i === 2;
        opening(kit, wall, u, 0.35, lobby - 0.3, Math.min(door ? 2.2 : 1.5, bayW - 0.65), {
          lit: door ? 0.85 : 0.45, frame: FRAME, opening: door ? "portal" : undefined,
          surround: "#c9c4b4", hood: "flat",
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.45, bayW - 0.75), {
            lit: 0.35, frame: FRAME, surround: "#c9c4b4", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, roof - 0.55, roof + 0.2, 0.4, TRIM);
      if (front) {
        // Cornice dentil cue.
        for (let i = 0; i < 14; i++) {
          const u = ((i + 0.5) / 14) * wall.length;
          kit.slab(wall, u - 0.15, u + 0.15, roof - 0.95, roof - 0.55, 0.22, TRIM);
        }
      }
    });
    // Stone stoop to the central door.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 2.2, mid + 2.2, 0.05, 0.55, 3.8, TRIM);
    kit.slab(FRONT, mid - 1.6, mid + 1.6, 0.55, 1.05, 2.6, TRIM);
  },
};
