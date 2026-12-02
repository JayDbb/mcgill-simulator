/**
 * Charles Meredith House (1130 Avenue des Pins), modelled by hand: red brick with pale
 * stone quoins and window surrounds, a central stone arched entry under a pedimented bay,
 * and a dark slate hip roof with a front gable. Lettering and signs are left out.
 *
 * Plan: the OSM outline of way/340257925. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the courtyard front; other sides and
 * heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint, type Wall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { outlineQuoins } from "./ornament.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const MEREDITH_HEIGHT = { lobby: 4.4, storey: 3.6, storeys: 1, eave: 9.2, ridge: 13.8 } as const;

/** Courtyard front (Commons façade with arched stone entry). */
const FRONT = edgeWall([-513.39, -4.89], [-504.90, -18.26]);

const WALL: Paint = brick("#9a4a3a");
const TRIM: Paint = stone("smooth", "#d2c8b4");
const SLATE: Paint = { surface: "slate", color: "#6a727a", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8478" };
const FRAME = "#2e2a26";
const IRON: Paint = { surface: "smooth", color: "#1c1f27", kind: KIND.bare };

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 14 && wall.length < 18;
}

export const meredith: Landmark = {
  name: "meredith-house",
  replaces: ["way/340257925"],
  build(kit) {
    kit.frame("meredith-house");
    const building = kit.world.buildings.find((b) => b.id === "way/340257925");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, ridge } = MEREDITH_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    outlineQuoins(kit, outline, 0, eave, TRIM, 0.55);
    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 3 : Math.max(2, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const door = front && i === 1;
        if (door) {
          // Commons: pale stone arched entry with lamps left as plain iron brackets.
          kit.panel(wall, u - 2.2, u + 2.2, 0.1, lobby + 0.4, 0.14, TRIM);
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
            lit: 0.45, frame: FRAME, surround: "#d2c8b4", hood: "flat",
          });
          for (let k = 0; k < storeys; k++) {
            const y0 = lobby + k * storey + 0.45;
            const y1 = lobby + (k + 1) * storey - 0.45;
            opening(kit, wall, u, y0, y1, Math.min(1.45, bayW - 0.95), {
              lit: 0.35, frame: FRAME, surround: "#d2c8b4", hood: "flat",
            });
          }
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.2, 0.32, TRIM);
    });
    // Stoop steps — Commons cue.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 2.4, mid + 2.4, 0.05, 0.45, 3.2, TRIM);
    kit.slab(FRONT, mid - 1.8, mid + 1.8, 0.45, 0.85, 2.4, TRIM);
    // Dark hip roof + central front gable.
    kit.hipRoof(centre[0]! - 10, centre[0]! + 10, centre[1]! - 8, centre[1]! + 8, eave + 0.15, ridge - eave, SLATE);
    kit.pediment(FRONT, mid - 3.2, mid + 3.2, eave + 0.15, 3.4, 0.2, WALL, TRIM, 0.35);
  },
};
