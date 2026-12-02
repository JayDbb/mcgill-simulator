/**
 * Duggan House / Braehead (3724 McTavish), modelled by hand: a greystone mansion with a
 * complex gabled roof and a dark round corner turret. Lettering is left out.
 *
 * Plan: the OSM outline of way/340263720 (the rounded south-east bulge is the turret). Openly
 * licensed photograph (docs/provenance/landmark-references.json) shows the hillside front;
 * other sides and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, ngon, rect, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, spire } from "./stonework.ts";

export const DUGGAN_HEIGHT = { lobby: 4.2, storey: 3.6, storeys: 2, eave: 11.8, ridge: 16.5, turret: 14.5, turretCap: 19.5 } as const;

/** Long hillside face (Commons view). */
const FRONT = edgeWall([-447.32, -125.35], [-435.48, -142.58]);

/** Round turret centre from the OSM bulge. */
const TURRET = { s: -431.5, d: -141.5, r: 3.4 } as const;

const WALL: Paint = stone("greystone", "#c8c2b6");
const TRIM: Paint = stone("smooth", "#d8d2c4");
const SLATE: Paint = { surface: "slate", color: "#3a4048", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8478" };
const FRAME = "#2a2824";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 18;
}

export const duggan: Landmark = {
  name: "duggan-house",
  replaces: ["way/340263720"],
  build(kit) {
    kit.frame("duggan-house");
    const building = kit.world.buildings.find((b) => b.id === "way/340263720");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, ridge, turret, turretCap } = DUGGAN_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 5 : Math.max(1, Math.floor(wall.length / 5.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        if (!front && i % 2 === 1) continue;
        opening(kit, wall, u, 0.6, lobby - 0.4, Math.min(1.5, bayW - 0.9), {
          lit: 0.4, frame: FRAME, surround: "#d8d2c4", hood: "flat",
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.4, bayW - 0.95), {
            lit: 0.35, frame: FRAME, surround: "#d8d2c4", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.2, 0.32, TRIM);
    });
    // Complex gabled slate roof — Commons cue.
    kit.hipRoof(centre[0]! - 10, centre[0]! + 8, centre[1]! - 10, centre[1]! + 10, eave + 0.15, ridge - eave, SLATE);
    const mid = FRONT.length / 2;
    kit.pediment(FRONT, mid - 3.5, mid + 3.5, eave + 0.15, 3.2, 0.2, WALL, SLATE, 0.3);
    kit.pediment(FRONT, mid - 8.5, mid - 4.5, eave + 0.15, 2.6, 0.2, WALL, SLATE, 0.25);
    // Dark round corner turret — the silhouette that names the house.
    const drum = ngon(TURRET.s, TURRET.d, TURRET.r, 12);
    kit.mass(drum, turret, WALL, DECK);
    for (let i = 0; i < 12; i += 2) {
      const a = drum[i]!;
      const b = drum[(i + 1) % 12]!;
      const wall = edgeWall(a, b);
      opening(kit, wall, wall.length / 2, lobby + 0.3, lobby + storey - 0.4, Math.min(1.2, wall.length - 0.3), {
        lit: 0.4, frame: FRAME, surround: null,
      });
      opening(kit, wall, wall.length / 2, lobby + storey + 0.3, lobby + storey * 2 - 0.5, Math.min(1.1, wall.length - 0.35), {
        lit: 0.35, frame: FRAME, surround: null,
      });
    }
    kit.slab(edgeWall(drum[0]!, drum[1]!), -TURRET.r, TURRET.r * 2, turret - 0.4, turret + 0.15, 0.35, TRIM);
    spire(kit, rect(TURRET.s - TURRET.r * 0.85, TURRET.s + TURRET.r * 0.85, TURRET.d - TURRET.r * 0.85, TURRET.d + TURRET.r * 0.85),
      turret + 0.1, turretCap, SLATE);
  },
};
