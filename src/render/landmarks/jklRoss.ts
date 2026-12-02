/**
 * J.K.L. Ross House / Social Studies of Medicine (3647 Peel), modelled by hand: buff limestone
 * with a rusticated base, arched ground openings, a central balcony portal and a flat cornice
 * roof. Lettering is left out.
 *
 * Plan: the OSM outline of way/121707723 (named Social Studies of Medicine; Commons 3647 Peel).
 * Openly licensed photograph (docs/provenance/landmark-references.json) shows the Peel front;
 * other sides and heights are guesses.
 *
 * Frame: +s along the open courtyard face (Peel is packed with neighbours on the opposite
 * edge, so review shots use this clear side). +d into the plan.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { baseCourse } from "./footings.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { outlineQuoins } from "./ornament.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const JKL_ROSS_HEIGHT = {
  base: 4.6, lobby: 5.2, storey: 3.8, storeys: 2, eave: 13.6, parapet: 15.2,
} as const;

/** Open courtyard face (clear of neighbours for review poses). */
const AXIS: readonly [number, number] = [-14.666, -10.069];
const ORIGIN: readonly [number, number] = [-344.23, -0.51];
const FRONT = edgeWall([0, 0], [17.79, 0]);

const WALL: Paint = stone("smooth", "#d2c4a8");
const BASE: Paint = stone("rusticated", "#c4b498");
const TRIM: Paint = stone("smooth", "#e0d6c4");
const COPPER: Paint = { surface: "copper", color: "#6a8a6a", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8478" };
const FRAME = "#2e2a26";
const IRON: Paint = { surface: "smooth", color: "#1c1f27", kind: KIND.bare };

type LongWall = { length: number; origin: readonly [number, number] };

function isFront(wall: LongWall): boolean {
  // Courtyard face is several short colinear edges near d = 0, not one long wall.
  return wall.origin[1]! < 1.2 && wall.length > 5;
}

export const jklRoss: Landmark = {
  name: "jkl-ross-house",
  replaces: ["way/121707723"],
  build(kit) {
    kit.frame("jkl-ross-house", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/121707723");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { base, lobby, storey, storeys, eave, parapet } = JKL_ROSS_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    outlineQuoins(kit, outline, 0, eave, TRIM, 0.55);

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      baseCourse(kit, wall, 0.05, wall.length - 0.05, base, 0.1, BASE);
      const front = isFront(wall);
      if (front) {
        // One wide arched ground opening + stacked windows per front segment.
        const u = wall.length / 2;
        if (Math.abs((wall.origin[0]! + u) - FRONT.length / 2) > 2.5) {
          roundArch(kit, wall, u, 0.5, base - 0.45, Math.min(2.4, wall.length - 1.2), TRIM, {
            lit: 0.4, frame: FRAME,
          });
          for (let k = 0; k < storeys; k++) {
            const y0 = lobby + k * storey + 0.4;
            const y1 = lobby + (k + 1) * storey - 0.45;
            opening(kit, wall, u, y0, y1, Math.min(1.6, wall.length - 1.4), {
              lit: 0.35, frame: FRAME, surround: "#e0d6c4", hood: "flat",
            });
          }
        }
      } else {
        const bays = Math.max(1, Math.floor(wall.length / 5.0));
        const bayW = wall.length / bays;
        for (let i = 0; i < bays; i++) {
          if (i % 2 === 1) continue;
          const u = (i + 0.5) * bayW;
          opening(kit, wall, u, 0.6, base - 0.4, Math.min(1.4, bayW - 0.9), {
            lit: 0.3, frame: FRAME, surround: "#e0d6c4", hood: "flat",
          });
          for (let k = 0; k < storeys; k++) {
            const y0 = lobby + k * storey + 0.4;
            const y1 = lobby + (k + 1) * storey - 0.45;
            opening(kit, wall, u, y0, y1, Math.min(1.35, bayW - 0.9), {
              lit: 0.35, frame: FRAME, surround: "#e0d6c4", hood: "flat",
            });
          }
        }
      }
      kit.slab(wall, 0, wall.length, base - 0.15, base + 0.2, 0.28, COPPER);
      kit.slab(wall, 0, wall.length, eave - 0.55, eave + 0.15, 0.4, TRIM);
    });

    const mid = FRONT.length / 2;
    // Openings sit on a wall pushed out so they are not buried in the mass.
    const pavilion: Wall = { ...FRONT, origin: onWall(FRONT, 0, 0.55) };
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 2.7 - 0.32, mid + side * 2.7 + 0.32, lobby, eave - 0.2, 0.65, TRIM);
    }
    roundArch(kit, pavilion, mid, 0.4, base - 0.2, 3.2, TRIM, {
      lit: 0.9, opening: "portal", frame: FRAME,
    });
    kit.slab(FRONT, mid - 2.4, mid + 2.4, 0.05, 0.5, 3.0, TRIM);
    kit.slab(FRONT, mid - 2.0, mid + 2.0, 0.5, 1.0, 2.6, TRIM);
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 1.3 - 0.25, mid + side * 1.3 + 0.25, base - 0.1, lobby + 0.25, 2.0, TRIM);
    }
    kit.slab(FRONT, mid - 2.6, mid + 2.6, lobby + 0.05, lobby + 0.45, 2.1, TRIM);
    kit.slab(FRONT, mid - 2.4, mid + 2.4, lobby + 0.45, lobby + 0.7, 2.0, IRON);
    opening(kit, pavilion, mid, lobby + 0.85, lobby + storey - 0.3, 2.2, {
      lit: 0.55, frame: FRAME, surround: "#e0d6c4", hood: "pediment",
    });
    opening(kit, pavilion, mid, lobby + storey + 0.5, eave - 0.5, 1.8, {
      lit: 0.4, frame: FRAME, surround: "#e0d6c4", hood: "flat",
    });
    kit.pediment(FRONT, mid - 3.0, mid + 3.0, eave + 0.05, 2.2, 0.5, WALL, TRIM, 0.3);

    kit.prism(outline, eave, parapet, WALL, DECK, WALL);
    kit.slab(FRONT, 0.2, FRONT.length - 0.2, parapet - 0.35, parapet, 0.35, TRIM);
  },
};
