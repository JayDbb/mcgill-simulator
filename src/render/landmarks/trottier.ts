/**
 * Lorne M. Trottier Building (FEAT-215.6), modelled by hand: variegated grey stone panels,
 * vertical recessed window strips, a glass curtain bay, and a slate-grey canopy over a glass
 * base on the slope.
 *
 * Plan: the OSM outline of way/21341557. Openly licensed photograph
 * (docs/provenance/landmark-references.json). Signs and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const TROTTIER_HEIGHT = { lobby: 5.8, storey: 3.7, storeys: 5, roof: 24.5 } as const;

const PANEL: Paint = stone("concrete", "#b4b0b2");
const DARK: Paint = { surface: "smooth", color: "#6b717a", kind: KIND.bare };
const GLASS: Paint = { surface: "smooth", color: "#7a90a8", kind: KIND.bare };
const FRAME = "#8a9098";
const DECK: Paint = { surface: "flat", color: "#9a9690" };
const CANOPY: Paint = { surface: "smooth", color: "#565b64", kind: KIND.bare };

type LongWall = Wall & { length: number };

export const trottier: Landmark = {
  name: "trottier",
  replaces: ["way/21341557"],
  build(kit) {
    kit.frame("trottier");
    const building = kit.world.buildings.find((b) => b.id === "way/21341557");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-275, -400]);
    const { lobby, storey, storeys, roof } = TROTTIER_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    const walls: LongWall[] = [];
    eachWall(outline, (wall) => {
      walls.push(wall);
      if (wall.length < 3) return;
      const count = Math.max(1, Math.floor(wall.length / 3.6));
      const width = wall.length / count;
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width;
        // Recessed lit glass lobby (not flat dark doors).
        opening(kit, wall, u, 0.35, lobby - 0.6, Math.min(3.4, width - 0.5), {
          lit: 0.9, frame: FRAME, opening: "portal", surround: null,
        });
        kit.panel(wall, u - width / 2 + 0.3, u + width / 2 - 0.3, 0.4, lobby - 0.5, 0.08, GLASS);
      }
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width;
        kit.panel(wall, u - width / 2 + 0.35, u + width / 2 - 0.35, lobby, roof - 0.5, 0.08, DARK);
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          opening(kit, wall, u, y0, y1, Math.min(2.4, width - 0.9), { lit: 0.4, frame: FRAME });
        }
      }
      kit.slab(wall, 0, wall.length, roof - 0.35, roof + 0.1, 0.22, DARK);
    });
    // Street face: the wall whose out-normal points toward the plaza approach (NE), not the longest back wall.
    const approach = [-235, -360] as const;
    const street = walls.reduce<LongWall | null>((best, wall) => {
      if (wall.length < 8) return best;
      const mid = onWall(wall, wall.length / 2);
      const to = [approach[0] - mid[0], approach[1] - mid[1]] as const;
      const dist = Math.hypot(to[0], to[1]) || 1;
      const facing = (to[0] * wall.out[0] + to[1] * wall.out[1]) / dist;
      const score = facing * wall.length;
      if (!best) return facing > 0.3 ? wall : null;
      const bMid = onWall(best, best.length / 2);
      const bTo = [approach[0] - bMid[0], approach[1] - bMid[1]] as const;
      const bDist = Math.hypot(bTo[0], bTo[1]) || 1;
      const bFacing = (bTo[0] * best.out[0] + bTo[1] * best.out[1]) / bDist;
      return score > bFacing * best.length ? wall : best;
    }, null);
    if (street && street.length > 8) {
      const mid = street.length / 2;
      const half = Math.min(9, street.length / 2 - 1);
      // Deep dark projecting canopy over the glass base — Trottier's signature cue.
      const canopy = ccw([
        onWall(street, mid - half, -0.1),
        onWall(street, mid + half, -0.1),
        onWall(street, mid + half - 0.5, 5.2),
        onWall(street, mid - half + 0.5, 5.2),
      ]);
      // The plaza in front of the canopy is paved (ground layer), not lawn.
      kit.paved(ccw([onWall(street, mid - 12, 0), onWall(street, mid + 12, 0), onWall(street, mid + 12, 16), onWall(street, mid - 12, 16)]));
      kit.prism(canopy, lobby - 0.2, lobby + 0.55, CANOPY, CANOPY, CANOPY);
      for (const side of [-1, 1] as const) {
        kit.slab(street, mid + side * (half - 1) - 0.25, mid + side * (half - 1) + 0.25, 0.1, lobby - 0.2, 4.8, DARK);
      }
      kit.panel(street, 0.8, street.length - 0.8, lobby + 0.3, roof - 1, 0.12, GLASS);
      for (let u = 1.5; u < street.length - 1.5; u += 2.0) {
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          opening(kit, street, u, y0, y0 + storey - 0.85, 1.6, { lit: 0.5, frame: FRAME });
        }
      }
    }
  },
};
