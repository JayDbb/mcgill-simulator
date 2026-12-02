/**
 * Lady Meredith House / Ardvarna (1110 Avenue des Pins), modelled by hand: red brick over a
 * rusticated stone base, a dark slate cross-gable roof, a projecting multi-sided bay and
 * tall brick chimneys. Lettering is left out.
 *
 * Plan: the OSM outline of way/340257818 (unnamed in OSM; Commons GPS matches this footprint).
 * Openly licensed photograph (docs/provenance/landmark-references.json) shows the courtyard
 * elevation; other sides and heights are guesses.
 *
 * Frame: +s along the long Commons face, +d into the plan. On the review pose, +s reads left
 * on screen, so Commons left→right is high u → low u.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { baseCourse, footed } from "./footings.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const LADY_MEREDITH_HEIGHT = {
  base: 2.2, lobby: 5.2, storey: 3.6, storeys: 2, eave: 12.4, attic: 15.2, ridge: 19.0, chimney: 22.5,
} as const;

const AXIS: readonly [number, number] = [15.31, -22.36];
const ORIGIN: readonly [number, number] = [-507.42, -38.42];
const FRONT = edgeWall([0, 0], [27.10, 0]);

const WALL: Paint = brick("#c47a4a");
const BASE: Paint = stone("rusticated", "#a89c8c");
const BAND: Paint = stone("smooth", "#c8c0b4");
const TRIM: Paint = stone("smooth", "#d4ccc0");
const SLATE: Paint = { surface: "slate", color: "#4c4640", kind: KIND.bare };
const DECK: Paint = { surface: "slate", color: "#4c4640", kind: KIND.bare };
const FRAME = "#2a2826";
const IRON: Paint = { surface: "smooth", color: "#1c1f27", kind: KIND.bare };
const BRICK_CHIMNEY: Paint = brick("#a65a3e");

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 24 && wall.origin[1]! < 1;
}

export const ladyMeredith: Landmark = {
  name: "lady-meredith-house",
  replaces: ["way/340257818"],
  build(kit) {
    kit.frame("lady-meredith-house", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340257818");
    if (!building) return;
    const outline = kit.outline(building);
    // Datum at the courtyard front (0.8 m above the centroid) so the base and ground-floor openings are not buried.
    kit.datum = kit.ground(onWall(FRONT, FRONT.length / 2, 0));
    const { base, lobby, storey, storeys, eave, attic, ridge, chimney } = LADY_MEREDITH_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      baseCourse(kit, wall, 0.05, wall.length - 0.05, base, 0.12, BASE);
      const front = isFront(wall);
      const bays = front ? 7 : Math.max(1, Math.floor(wall.length / 5.2));
      const bayW = wall.length / bays;
      // Stone surrounds on the courtyard front only; the other walls get plain glass (PERF-503).
      const dressing = front ? { surround: "#d4ccc0", hood: "flat" as const } : {};
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        if (front && i >= 2 && i <= 3) continue; // projecting bay
        if (front && i >= 5) continue; // left-wing special openings
        if (front && i >= 4 && i <= 4) continue; // centre ribbon handles mid bays
        if (!front && i % 2 === 1) continue;
        if (wall.length > 4) {
          opening(kit, wall, u, 0.35, base - 0.35, Math.min(0.9, bayW - 1.0), {
            lit: 0.15, frame: FRAME, surround: null,
          });
        }
        opening(kit, wall, u, base + 0.45, lobby - 0.4, Math.min(1.4, bayW - 0.8), {
          lit: 0.4, frame: FRAME, ...dressing,
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          opening(kit, wall, u, y0, y1, Math.min(1.3, bayW - 0.85), {
            lit: 0.35, frame: FRAME, ...dressing,
          });
        }
      }
      // Mid-façade stone band — Commons cue.
      if (front) kit.slab(wall, 0.2, wall.length - 0.2, lobby + storey - 0.35, lobby + storey + 0.45, 0.2, BAND);
      kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.15, 0.3, TRIM);
    });

    const L = FRONT.length;
    // Commons-left wing: three tall upper windows + iron balcony (high u / screen-left).
    // No flush stone panel behind openings — that z-fought with the window faces.
    for (const u of [L - 6.8, L - 4.5, L - 2.2] as const) {
      opening(kit, FRONT, u, lobby + storey + 0.55, eave - 0.55, 1.55, {
        lit: 0.4, frame: FRAME, surround: "#d4ccc0", hood: "pediment",
      });
    }
    kit.slab(FRONT, L - 7.6, L - 1.4, lobby + storey + 0.4, lobby + storey + 0.6, 1.0, IRON);

    // Centre ribbon of five windows — Commons centre (stone surround only, no flush panel).
    for (let i = 0; i < 5; i++) {
      const u = 13.3 + i * 1.55;
      opening(kit, FRONT, u, lobby + 0.45, lobby + storey - 0.45, 1.15, {
        lit: 0.4, frame: FRAME, surround: "#c8c0b4", hood: "flat",
      });
      opening(kit, FRONT, u, lobby + storey + 0.55, eave - 0.55, 1.1, {
        lit: 0.35, frame: FRAME, surround: "#c8c0b4", hood: "flat",
      });
    }

    // Projecting multi-sided bay — Commons right-of-centre (mid-low u).
    const bay = ccw([
      onWall(FRONT, 5.5, -0.08),
      onWall(FRONT, 11.8, -0.08),
      onWall(FRONT, 11.2, 3.2),
      onWall(FRONT, 9.4, 4.2),
      onWall(FRONT, 7.6, 4.2),
      onWall(FRONT, 5.8, 3.2),
    ]);
    kit.prism(bay, footed(kit, bay, -0.05), eave - 0.2, WALL, TRIM, WALL);
    // A low slate hip caps the bay under the main eave line.
    kit.hipRoof(5.3, 11.9, -4.5, 0.0, eave - 0.2, 1.7, SLATE);
    baseCourse(kit, { ...FRONT, origin: onWall(FRONT, 0, 0.05) }, 5.5, 11.8, base, 4.1, BASE);
    for (const [u, depth] of [[6.8, 3.6], [8.5, 4.1], [10.2, 3.6]] as const) {
      const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, depth) };
      opening(kit, face, u, base + 0.4, lobby - 0.35, 1.15, {
        lit: 0.45, frame: FRAME, surround: "#d4ccc0", hood: "flat",
      });
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.35;
        const y1 = lobby + (k + 1) * storey - 0.4;
        opening(kit, face, u, y0, y1, 1.1, {
          lit: 0.4, frame: FRAME, surround: "#d4ccc0", hood: "flat",
        });
      }
    }

    // Solid slate attic + hip so the roof does not float; gables seat on the eave/attic.
    kit.prism(outline, eave, attic, SLATE, SLATE, SLATE);
    kit.hipRoof(-0.3, 27.6, -0.3, 12.6, attic, ridge - attic, SLATE);
    // Far-right gable end (lowest u / screen-right).
    kit.pediment(FRONT, 0.3, 5.2, eave + 0.05, 3.4, 0.35, WALL, SLATE, 0.28);
    // Commons-left cross-gable.
    kit.pediment(FRONT, L - 8.0, L - 0.8, eave + 0.05, 3.6, 0.35, WALL, SLATE, 0.3);
    for (const t of [0.42, 0.58] as const) {
      const u = L * t;
      kit.pediment(FRONT, u - 1.2, u + 1.2, eave + 0.05, 2.2, 1.0, WALL, SLATE, 0.22);
      opening(kit, FRONT, u, eave + 0.35, eave + 1.85, 0.9, { lit: 0.25, frame: FRAME, surround: null });
    }

    for (const [s, d] of [[5.0, 4.5], [13.5, 6.0], [21.0, 5.0]] as const) {
      kit.box(s - 0.8, s + 0.8, d - 0.8, d + 0.8, ridge - 2.0, chimney + 0.4, BRICK_CHIMNEY, TRIM);
      kit.box(s - 1.0, s + 1.0, d - 1.0, d + 1.0, chimney, chimney + 0.65, TRIM, TRIM);
    }
  },
};
