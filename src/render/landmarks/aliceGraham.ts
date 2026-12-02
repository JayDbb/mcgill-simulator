/**
 * Alice Graham House (3605 De la Montagne), modelled by hand: multi-tone greystone with a
 * rambling copper-and-red roof, a projecting multi-sided bay, clustered brick chimneys and
 * front gables. Lettering is left out.
 *
 * Plan: the OSM outline of way/340259952 (unnamed in OSM; Commons GPS matches this footprint).
 * Openly licensed photograph (docs/provenance/landmark-references.json) shows the parking /
 * courtyard elevation with the bay and chimneys; other sides and heights are guesses.
 *
 * Frame: +s along the Commons courtyard face, +d into the plan, origin at the SW corner of
 * that face so hip roofs sit on the rotated mass. On the review pose, +s reads left on screen,
 * so Commons left→right is high u → low u.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { footed } from "./footings.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { frontGable, mansardDormer, type MansardSlope } from "./houseRoofs.ts";

export const ALICE_GRAHAM_HEIGHT = {
  lobby: 4.0, storey: 3.5, storeys: 2, eave: 10.6, copper: 13.4, ridge: 16.8, chimney: 20.0,
} as const;

/** World +s axis = Commons courtyard face (edge 1 of the OSM outline). */
const AXIS: readonly [number, number] = [13.41, -17.34];
const ORIGIN: readonly [number, number] = [-526.91, 250.32];

/** Courtyard face in the local frame (d = 0, facing the parking lot at −d). */
const FRONT = edgeWall([0, 0], [21.92, 0]);

const WALL: Paint = stone("greystone", "#b8b0a4");
const TRIM: Paint = stone("smooth", "#d0c8bc");
const RED_ROOF: Paint = { surface: "smooth", color: "#8a4a3a", kind: KIND.bare };
const COPPER: Paint = { surface: "copper", color: "#7a9a7a", kind: KIND.bare };
const DECK: Paint = { surface: "copper", color: "#6a8a6a", kind: KIND.bare };
const FRAME = "#2e2a26";
const BRICK_CHIMNEY: Paint = { surface: "brick", color: "#7a4a3a", kind: KIND.bare };

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 18 && wall.out[1] < -0.5;
}

export const aliceGraham: Landmark = {
  name: "alice-graham-house",
  replaces: ["way/340259952"],
  build(kit) {
    kit.frame("alice-graham-house", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340259952");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, ridge, chimney } = ALICE_GRAHAM_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 6 : Math.max(1, Math.floor(wall.length / 5.0));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        // Skip where the projecting bay carries its own windows (screen-right of centre).
        if (front && i >= 2 && i <= 3) continue;
        if (!front && i % 2 === 1) continue;
        const spec = front ? { frame: FRAME, surround: "#d0c8bc", hood: "flat" as const } : { frame: FRAME, surround: null };
        opening(kit, wall, u, 0.55, lobby - 0.4, Math.min(1.35, bayW - 0.75), { lit: 0.35, ...spec });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          opening(kit, wall, u, y0, y1, Math.min(1.25, bayW - 0.8), { lit: 0.3, ...spec });
        }
      }
      kit.sill(wall, 0, wall.length, eave - 0.3, eave + 0.12, 0.28, TRIM);
    });

    const L = FRONT.length;
    // Commons-left gable wing (high u / screen-left).
    const leftWing = ccw([
      onWall(FRONT, L - 6.2, -0.08),
      onWall(FRONT, L - 0.4, -0.08),
      onWall(FRONT, L - 1.0, 2.6),
      onWall(FRONT, L - 5.6, 2.6),
    ]);
    kit.prism(leftWing, footed(kit, leftWing, 0.05), eave + 0.05, WALL, DECK, WALL);
    const wingFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, 2.6) };
    frontGable(kit, wingFace, L - 6.0, L - 0.6, eave + 0.05, 4.2, 8.0, WALL, RED_ROOF);
    opening(kit, wingFace, L - 3.3, eave + 0.6, eave + 2.6, 1.1, { lit: 0.25, frame: FRAME, surround: null });
    for (const u of [L - 4.4, L - 2.2] as const) {
      opening(kit, FRONT, u, 0.7, lobby - 0.4, 1.15, { lit: 0.35, frame: FRAME, surround: "#d0c8bc", hood: "flat" });
      opening(kit, FRONT, u, lobby + 0.4, lobby + storey - 0.4, 1.1, { lit: 0.3, frame: FRAME, surround: "#d0c8bc", hood: "flat" });
      opening(kit, FRONT, u, lobby + storey + 0.4, eave - 0.5, 1.0, { lit: 0.25, frame: FRAME, surround: "#d0c8bc", hood: "flat" });
    }

    // Central recessed porch.
    kit.slab(FRONT, 12.2, 15.0, 0.05, 0.4, 2.2, TRIM);
    kit.slab(FRONT, 12.4, 14.8, 0.4, lobby - 0.15, 1.9, TRIM);
    opening(kit, FRONT, 13.6, 0.35, lobby - 0.25, 1.6, {
      lit: 0.7, frame: FRAME, opening: "portal", surround: "#d0c8bc",
    });
    kit.slab(FRONT, 12.4, 14.8, lobby - 0.15, lobby + 0.25, 2.1, TRIM);

    // Projecting multi-sided bay — Commons right-of-centre (mid-low u).
    const bay = ccw([
      onWall(FRONT, 5.4, -0.08),
      onWall(FRONT, 11.2, -0.08),
      onWall(FRONT, 10.6, 3.4),
      onWall(FRONT, 8.8, 4.4),
      onWall(FRONT, 7.0, 4.4),
      onWall(FRONT, 5.6, 3.4),
    ]);
    kit.prism(bay, footed(kit, bay, 0.05), eave - 0.15, WALL, TRIM, WALL);
    for (const [u, depth] of [[6.8, 3.8], [8.3, 4.3], [9.8, 3.8]] as const) {
      const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, depth) };
      opening(kit, face, u, 0.6, lobby - 0.35, 1.15, {
        lit: 0.45, frame: FRAME, surround: "#d0c8bc", hood: "flat",
      });
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.35;
        const y1 = lobby + (k + 1) * storey - 0.4;
        opening(kit, face, u, y0, y1, 1.1, {
          lit: 0.4, frame: FRAME, surround: "#d0c8bc", hood: "flat",
        });
      }
    }
    kit.hipRoof(5.2, 11.4, -4.5, 0.3, eave - 0.1, 1.8, COPPER);

    // Commons far-right gable end (lowest u / screen-right).
    frontGable(kit, FRONT, 0.3, 5.0, eave + 0.05, 3.8, 5.0, WALL, RED_ROOF);
    opening(kit, FRONT, 2.65, eave + 0.6, eave + 2.3, 1.0, { lit: 0.25, frame: FRAME, surround: null });

    // One red hip over the whole block, from the eave (no copper band), square to the plan; the gables above cross it.
    kit.hipRoof(-0.2, 22.9, -0.2, 15.6, eave, ridge - eave, RED_ROOF);

    // A copper-roofed dormer on the front slope above the porch.
    const slope: MansardSlope = { eave, inset: 7.9, rise: ridge - eave };
    mansardDormer(kit, FRONT, slope, 13.6, 2.2, 0.8, 1.8, 1.0, WALL, COPPER, { lit: 0.25, frame: FRAME });

    // Clustered brick chimneys across the ridge — Commons silhouette.
    for (const [s, d] of [[4.5, 5.5], [10.5, 7.0], [16.5, 6.0]] as const) {
      kit.box(s - 0.55, s + 0.55, d - 0.55, d + 0.55, ridge - 1.8, chimney, BRICK_CHIMNEY, TRIM);
      kit.box(s - 0.7, s + 0.7, d - 0.7, d + 0.7, chimney - 0.35, chimney, TRIM, TRIM);
    }
  },
};
