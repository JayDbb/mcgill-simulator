/**
 * Maison Rabinovitch House (3640 rue de la Montagne), modelled by hand: red brick over a
 * pale stone basement, a curved central bay of three windows per storey, and a flat roof
 * with a stone cornice. Lettering, crests and McGill signs are left out.
 *
 * Plan: the OSM outline of way/343725332. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the street front; other sides and heights
 * are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { dentils } from "./ornament.ts";
import { eachWall, opening } from "./stonework.ts";

export const RABINOVITCH_HEIGHT = {
  basement: 2.2, lobby: 5.4, storey: 3.4, storeys: 3, eave: 16.2,
} as const;

/** Street front (Commons façade with curved bay). Walked so out faces the street. */
const FRONT = edgeWall([-574.39, 277.48], [-564.19, 261.98]);

const WALL: Paint = brick("#a05040");
const BASE: Paint = stone("rusticated", "#d0ccc4");
const TRIM: Paint = stone("smooth", "#e4e0d6");
const DECK: Paint = { surface: "flat", color: "#7a7670" };
const FRAME = "#e8e4dc";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 16;
}

export const rabinovitch: Landmark = {
  name: "rabinovitch-house",
  replaces: ["way/343725332"],
  build(kit) {
    kit.frame("rabinovitch-house");
    const building = kit.world.buildings.find((b) => b.id === "way/343725332");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { basement, lobby, storey, storeys, eave } = RABINOVITCH_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 2) return;
      kit.panel(wall, 0.05, wall.length - 0.05, -0.15, basement, 0.1, BASE);
      // Small basement openings.
      if (wall.length > 4) {
        for (const t of [0.25, 0.5, 0.75] as const) {
          opening(kit, wall, wall.length * t, 0.35, basement - 0.35, 0.9, {
            lit: 0.15, frame: FRAME, surround: null,
          });
        }
      }
    });
    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 5 : Math.max(1, Math.floor(wall.length / 5.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        if (front && i >= 1 && i <= 3) continue; // bay handles the centre
        if (!front && i % 2 === 1) continue;
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          opening(kit, wall, u, y0, y1, Math.min(1.35, bayW - 0.9), {
            lit: 0.35, frame: FRAME, surround: "#d8d4cc", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.45, eave + 0.15, 0.35, TRIM);
      if (front) dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.9, TRIM, 0.45, 0.28, 0.22);
    });
    // Curved central bay — Commons cue (faceted prism stand-in).
    const mid = FRONT.length / 2;
    const bay = ccw([
      onWall(FRONT, mid - 4.2, -0.05),
      onWall(FRONT, mid + 4.2, -0.05),
      onWall(FRONT, mid + 3.5, 3.8),
      onWall(FRONT, mid + 1.2, 4.6),
      onWall(FRONT, mid - 1.2, 4.6),
      onWall(FRONT, mid - 3.5, 3.8),
    ]);
    kit.prism(bay, basement, eave - 0.2, WALL, TRIM, TRIM);
    // Three window columns on the bay face (deeper so the curve reads from the street).
    for (const du of [-2.0, 0, 2.0] as const) {
      const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, 4.3) };
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.35;
        const y1 = lobby + (k + 1) * storey - 0.4;
        opening(kit, face, mid + du, y0, y1, 1.45, {
          lit: 0.45, frame: FRAME, surround: "#d8d4cc", hood: "flat",
        });
      }
    }
    // Attic strip of three small windows under the cornice.
    for (const du of [-1.6, 0, 1.6] as const) {
      opening(kit, FRONT, mid + du, eave - 2.4, eave - 0.7, 1.1, {
        lit: 0.25, frame: FRAME, surround: null,
      });
    }
    kit.prism(bay, eave - 0.2, eave + 0.35, TRIM, TRIM, TRIM);
  },
};
