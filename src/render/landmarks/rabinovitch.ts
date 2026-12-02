/**
 * Maison Rabinovitch House (3640 rue de la Montagne), modelled by hand: red brick over a
 * pale stone basement, a curved central bay of three windows per storey, and a flat roof
 * with a stone cornice. Lettering, crests and McGill signs are left out.
 *
 * Plan: the OSM outline of way/343725332. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the street front; other sides and heights
 * are guesses.
 */
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { baseCourse, footed } from "./footings.ts";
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
      baseCourse(kit, wall, 0.05, wall.length - 0.05, basement, 0.1, BASE);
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
    // Curved central bay — Commons cue. Deep faceted bow so projection reads from an oblique street view.
    const mid = FRONT.length / 2;
    const bay = ccw([
      onWall(FRONT, mid - 4.6, -0.08),
      onWall(FRONT, mid + 4.6, -0.08),
      onWall(FRONT, mid + 3.8, 4.4),
      onWall(FRONT, mid + 1.4, 5.6),
      onWall(FRONT, mid - 1.4, 5.6),
      onWall(FRONT, mid - 3.8, 4.4),
    ]);
    kit.prism(bay, footed(kit, bay, basement - 0.05), eave - 0.15, WALL, TRIM, TRIM);
    // Pale stone bay corners so the bow silhouette reads under the pixel look.
    for (const u of [mid - 4.4, mid + 4.4] as const) {
      kit.slab(FRONT, u - 0.22, u + 0.22, basement, eave - 0.2, 5.4, TRIM);
    }
    // Three window columns on the outer bay faces.
    for (const [du, depth] of [[-2.2, 4.8], [0, 5.4], [2.2, 4.8]] as const) {
      const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, depth) };
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.35;
        const y1 = lobby + (k + 1) * storey - 0.4;
        opening(kit, face, mid + du, y0, y1, 1.5, {
          lit: 0.5, frame: FRAME, surround: "#e4e0d6", hood: "flat",
        });
      }
    }
    // Attic strip of three small windows under the cornice on the bay crown.
    const crown: Wall = { ...FRONT, origin: onWall(FRONT, 0, 5.2) };
    for (const du of [-1.7, 0, 1.7] as const) {
      opening(kit, crown, mid + du, eave - 2.5, eave - 0.65, 1.15, {
        lit: 0.3, frame: FRAME, surround: null,
      });
    }
    kit.prism(bay, eave - 0.15, eave + 0.45, TRIM, TRIM, TRIM);
  },
};
