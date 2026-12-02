/**
 * Maison James-Reid-Wilson (1201 Sherbrooke Ouest), modelled by hand: rock-faced limestone
 * with a pink terracotta mansard, a multi-window front dormer, and an arched columned porch
 * on the right. Lettering and signs are left out.
 *
 * Plan: the OSM outline of way/340253780. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the Sherbrooke front; other sides and
 * heights are guesses (pack height ~16.6 m).
 *
 * Frame: +s along the Sherbrooke face; out toward the street (NW). On the review pose,
 * +s reads left on screen, so Commons left→right is high u → low u.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const REID_WILSON_HEIGHT = {
  lobby: 4.2, storey: 3.5, eave: 9.2, mansard: 14.8, ridge: 16.4,
} as const;

/** World +s axis = Sherbrooke face; out toward the street (NW). */
const AXIS: readonly [number, number] = [-14.57, -10.23];
const ORIGIN: readonly [number, number] = [-192.93, 337.93];
const FRONT = edgeWall([0, 0], [17.8, 0]);

const WALL: Paint = stone("rusticated", "#ddd4c6");
const TRIM: Paint = stone("smooth", "#efe6d8");
const PINK: Paint = { surface: "smooth", color: "#e89888", kind: KIND.bare };
const PINK_DARK: Paint = { surface: "smooth", color: "#c87868", kind: KIND.bare };
const DARK: Paint = { surface: "smooth", color: "#3a3834", kind: KIND.bare };
const IRON: Paint = { surface: "smooth", color: "#1a1c20", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8480" };
const FRAME = "#3a3834";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 15 && wall.origin[1]! < 1;
}

export const reidWilson: Landmark = {
  name: "reid-wilson",
  replaces: ["way/340253780"],
  build(kit) {
    kit.frame("reid-wilson", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340253780");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, eave, mansard, ridge } = REID_WILSON_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 3 : Math.max(1, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const porch = front && i === 0; // low u = screen-right (Commons porch)
        if (porch) {
          roundArch(kit, wall, u, 0.35, lobby - 0.15, Math.min(2.9, bayW - 0.35), TRIM, {
            lit: 0.85, opening: "portal",
          });
          kit.slab(wall, u - 1.4, u - 0.9, 0.1, lobby - 0.2, 1.7, TRIM);
          kit.slab(wall, u + 0.9, u + 1.4, 0.1, lobby - 0.2, 1.7, TRIM);
          kit.slab(wall, u - 1.6, u + 1.6, 0.05, 0.4, 2.4, TRIM);
        } else {
          opening(kit, wall, u, 0.7, lobby - 0.35, Math.min(1.7, bayW - 0.8), {
            lit: 0.4, frame: FRAME, surround: "#efe6d8", hood: "flat",
          });
        }
        opening(kit, wall, u, lobby + 0.35, lobby + storey - 0.35, Math.min(1.7, bayW - 0.75), {
          lit: 0.35, frame: FRAME, surround: "#efe6d8", hood: "flat",
        });
      }
      kit.slab(wall, 0, wall.length, eave - 0.3, eave + 0.2, 0.45, TRIM);
      if (!front) {
        kit.slab(wall, 0.05, wall.length - 0.05, eave + 0.05, mansard, 0.6, PINK);
        kit.slab(wall, 0.05, wall.length - 0.05, mansard - 0.25, mansard + 0.2, 0.55, DARK);
      }
    });

    const L = FRONT.length;
    // Front pink mansard only beside the dormers so the stone dormer bay breaks the silhouette.
    kit.slab(FRONT, 0.05, L * 0.20, eave + 0.05, mansard, 0.6, PINK);
    kit.slab(FRONT, L * 0.72, L * 0.76, eave + 0.05, mansard, 0.6, PINK);
    kit.slab(FRONT, L * 0.98, L - 0.05, eave + 0.05, mansard, 0.6, PINK);
    kit.slab(FRONT, 0.05, L - 0.05, mansard - 0.2, mansard + 0.25, 0.55, DARK);
    kit.hipRoof(0.6, L - 0.6, 0.6, 11.8, mansard - 0.15, ridge - mansard + 0.4, PINK_DARK);
    kit.box(1.5, L - 1.5, 1.5, 11.0, mansard, ridge, DARK);

    // Huge stone dormer bay projecting toward the street (−d) with four dark panes.
    const GLASS: Paint = { surface: "smooth", color: "#101218", kind: KIND.bare };
    kit.prism(
      [
        [L * 0.20, 0.1],
        [L * 0.72, 0.1],
        [L * 0.72, -2.5],
        [L * 0.20, -2.5],
      ],
      eave + 0.05, mansard + 0.5, TRIM, TRIM, TRIM,
    );
    for (const t of [0.28, 0.38, 0.48, 0.58] as const) {
      kit.box(L * t - 0.55, L * t + 0.55, -2.55, -2.35, eave + 0.55, mansard - 0.15, GLASS);
    }
    // Small left dormer (high u).
    kit.prism(
      [
        [L * 0.76, 0.1],
        [L * 0.98, 0.1],
        [L * 0.98, -2.1],
        [L * 0.76, -2.1],
      ],
      eave + 0.15, mansard + 0.25, TRIM, TRIM, TRIM,
    );
    kit.box(L * 0.80, L * 0.94, -2.15, -1.95, eave + 0.55, mansard - 0.25, GLASS);
    kit.slab(FRONT, 0.3, L - 0.3, 0.05, 1.15, 3.6, IRON);
  },
};
