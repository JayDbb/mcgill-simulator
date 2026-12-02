/**
 * Faculty Club (the Baumgarten House, 3450 McTavish Street), modelled by hand: pale
 * greystone street front with a four-column portico under a pediment, rectangular windows, a slate-grey mansard
 * with dormers, and a red-brick right flank. Lettering is left out.
 *
 * Plan: the OSM outline of way/21342091. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the McTavish façade and brick side;
 * the recessed court in OSM, rear elevations and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const FACULTY_CLUB_HEIGHT = { lobby: 4.4, storey: 3.6, storeys: 2, eave: 11.8, mansard: 16.4 } as const;

/** McTavish street span (Commons façade + brick flank junction). */
const FRONT = edgeWall([-134.45, 81.46], [-156.95, 66.16]);

const WALL: Paint = stone("greystone", "#d8d2c6");
const TRIM: Paint = stone("smooth", "#cfc6b8");
const BRICK: Paint = brick("#9a5a48");
const MANSARD: Paint = { surface: "smooth", color: "#59626c", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#9a968e" };
const FRAME = "#2e2c28";
const IRON: Paint = { surface: "smooth", color: "#1c1f27", kind: KIND.bare };

type LongWall = Wall & { length: number };

/** The Commons street face is the ~27 m SW edge; the long NE edge is the brick flank. */
function isFront(wall: LongWall): boolean {
  return wall.length > 24 && wall.length < 30;
}

function isBrickFlank(wall: LongWall): boolean {
  return wall.length > 30;
}

export const facultyClub: Landmark = {
  name: "faculty-club",
  replaces: ["way/21342091"],
  build(kit) {
    kit.frame("faculty-club");
    const building = kit.world.buildings.find((b) => b.id === "way/21342091");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, mansard } = FACULTY_CLUB_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const flank = isBrickFlank(wall);
      if (flank) {
        // Commons: red-brick right side under the same mansard.
        kit.panel(wall, 0.05, wall.length - 0.05, 0.1, eave - 0.15, 0.08, BRICK);
      }
      const bays = front ? 5 : Math.max(2, Math.floor(wall.length / 4.8));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const door = front && i === 2;
        if (door) {
          opening(kit, wall, u, 0.35, lobby - 0.2, Math.min(2.6, bayW - 0.7), {
            lit: 0.85, frame: FRAME, opening: "portal", surround: "#d2ccc0",
          });
        } else {
          opening(kit, wall, u, 0.7, lobby - 0.35, Math.min(1.55, bayW - 0.85), {
            lit: 0.45, frame: FRAME, surround: "#d2ccc0", hood: front ? "flat" : undefined,
          });
        }
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(door ? 1.9 : 1.45, bayW - 0.9), {
            lit: 0.35, frame: FRAME, surround: "#d2ccc0", hood: front ? "flat" : undefined,
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.2, 0.35, TRIM);
      // Iron balcony cue on an upper bay (Commons left).
      if (front) {
        const u = bayW * 0.5;
        kit.slab(wall, u - 1.1, u + 1.1, lobby + storey - 0.15, lobby + storey + 0.05, 0.55, IRON);
      }
    });
    // Paired-column portico — Commons cue.
    const mid = FRONT.length / 2;
    const porch = ccw([
      onWall(FRONT, mid - 4.8, -0.1),
      onWall(FRONT, mid + 4.8, -0.1),
      onWall(FRONT, mid + 4.2, 3.8),
      onWall(FRONT, mid - 4.2, 3.8),
    ]);
    kit.prism(porch, lobby - 0.15, lobby + 0.4, TRIM, TRIM, TRIM);
    // Four round columns carry the porch roof (an 8-sided shaft each), under a stone pediment.
    for (const side of [-1, 1] as const) {
      for (const pair of [0.5, 1.5] as const) {
        const [s, d] = onWall(FRONT, mid + side * pair * 1.75, 3.3);
        kit.column(s, d, 0.3, 0.1, lobby - 0.15, "#ddd6c8", 8, 0, 0.8);
      }
    }
    kit.pediment(FRONT, mid - 4.3, mid + 4.3, lobby + 0.4, 1.7, 3.6, TRIM, TRIM, 0.22);
    kit.slab(FRONT, mid - 2.6, mid + 2.6, 0.05, 0.45, 3.2, TRIM);
    // Dark mansard with dormers.
    kit.prism(outline, eave, mansard - 1.1, MANSARD, MANSARD, MANSARD);
    kit.box(centre[0]! - 9, centre[0]! + 9, centre[1]! - 7, centre[1]! + 7, mansard - 1.1, mansard, MANSARD, MANSARD);
    for (const t of [0.2, 0.4, 0.6, 0.8] as const) {
      const u = FRONT.length * t;
      kit.pediment(FRONT, u - 1.35, u + 1.35, eave + 0.15, 2.2, 1.0, WALL, MANSARD, 0.22);
      opening(kit, FRONT, u, eave + 0.35, eave + 1.85, 1.05, { lit: 0.28, frame: FRAME, surround: null });
    }
  },
};
