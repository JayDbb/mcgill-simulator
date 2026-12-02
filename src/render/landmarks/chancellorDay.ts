/**
 * Chancellor Day Hall / Old Chancellor Day (FEAT-215.6), modelled by hand: warm sandstone
 * Romanesque mass with a red-tile roof, conical turret peaks flanking the stair front, a
 * stepped arched entry and a balcony above the doors. Lettering is left out.
 *
 * Plan: the OSM outline of way/340258402. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the stair front; other sides and heights
 * are guesses. Side walls stay light so the large footprint stays in budget.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, ngon, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch, spire } from "./stonework.ts";

export const CHANCELLOR_HEIGHT = { lobby: 5.5, storey: 3.8, storeys: 3, eave: 15.5, ridge: 20 } as const;

/** Long approach span near the Commons stair front. */
const FRONT = edgeWall([-395.84, 89.62], [-407.16, 106.18]);

const WALL: Paint = stone("greystone", "#c8ac88");
const TRIM: Paint = stone("smooth", "#b89a78");
const TILE: Paint = { surface: "smooth", color: "#b04030", kind: KIND.bare };
const DARK: Paint = { surface: "smooth", color: "#2a2c30", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a7a68" };
const FRAME = "#3a3834";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 18;
}

export const chancellorDay: Landmark = {
  name: "chancellor-day",
  replaces: ["way/340258402"],
  build(kit) {
    kit.frame("chancellor-day");
    const building = kit.world.buildings.find((b) => b.id === "way/340258402");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, ridge } = CHANCELLOR_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      if (!isFront(wall)) {
        const n = Math.max(1, Math.floor(wall.length / 9));
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) * wall.length) / n;
          opening(kit, wall, u, lobby + 0.4, eave - 1.5, Math.min(2.0, wall.length / n - 1), {
            lit: 0.3, frame: FRAME, surround: null,
          });
        }
        kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.15, 0.25, TRIM);
        return;
      }
      const mid = wall.length / 2;
      // Twin arched doors under a shared surround — Commons cue.
      for (const du of [-1.5, 1.5] as const) {
        roundArch(kit, wall, mid + du, 0.45, lobby - 0.15, 2.4, TRIM, { lit: 0.9, opening: "portal" });
      }
      // Balcony ledge above the arches.
      kit.slab(wall, mid - 4.0, mid + 4.0, lobby - 0.05, lobby + 0.4, 1.4, TRIM);
      kit.slab(wall, mid - 3.8, mid + 3.8, lobby + 0.4, lobby + 1.25, 0.22, DARK);
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.55;
        const y1 = lobby + (k + 1) * storey - 0.55;
        const count = 5;
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) * wall.length) / count;
          opening(kit, wall, u, y0, y1, Math.min(1.7, wall.length / count - 0.7), {
            lit: 0.35, frame: FRAME, surround: "#c8b090", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.4, eave + 0.2, 0.35, TRIM);
    });
    // Red-tile gable peaks on the approach face (no AABB lid over the turrets).
    for (const t of [0.2, 0.8] as const) {
      const u = FRONT.length * t;
      kit.pediment(FRONT, u - 3.8, u + 3.8, eave + 0.15, 4.8, 0.35, WALL, TILE, 0.4);
    }
    // Conical turrets on the stair-front corners — silhouette cue for reviewers.
    for (const t of [0.08, 0.92] as const) {
      const [sx, sz] = onWall(FRONT, FRONT.length * t, 1.2);
      const drum = ngon(sx, sz, 2.0, 12);
      kit.prism(drum, eave - 4, eave + 3.2, WALL, TRIM, WALL);
      kit.solid(drum, eave - 4, eave + 3.2);
      spire(kit, drum, eave + 3.0, eave + 9.5, TILE);
    }
    // Broad stair volume toward the arched entry.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 5.0, mid + 5.0, 0.05, 0.5, 8.5, TRIM);
    kit.slab(FRONT, mid - 4.2, mid + 4.2, 0.5, 1.0, 6.8, TRIM);
    kit.slab(FRONT, mid - 3.4, mid + 3.4, 1.0, 1.5, 5.0, TRIM);
    kit.slab(FRONT, mid - 2.6, mid + 2.6, 1.5, 2.0, 3.2, TRIM);
    // Low red roof only behind the front turrets/gables.
    void ridge;
    kit.box(centre[0]! - 18, centre[0]! + 14, centre[1]! - 14, centre[1]! + 6, eave, eave + 2.2, TILE, TILE);
  },
};
