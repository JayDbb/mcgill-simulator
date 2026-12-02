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
import type { Paint } from "./kit.ts";
import { skirtRoof } from "./campusShared.ts";
import { mansardDormer, type MansardSlope } from "./houseRoofs.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const REID_WILSON_HEIGHT = {
  lobby: 4.2, storey: 3.5, eave: 9.2, mansard: 14.8, ridge: 16.4,
} as const;

/** World +s axis = Sherbrooke face; out toward the street (NW). */
const AXIS: readonly [number, number] = [-14.57, -10.23];
const ORIGIN: readonly [number, number] = [-192.93, 337.93];

const WALL: Paint = stone("rusticated", "#e8dcc2", 1.2, 2.15);
const TRIM: Paint = stone("smooth", "#f2eadb", 1, 1.5);
const PINK: Paint = { surface: "smooth", color: "#e89888", kind: KIND.bare };
const PINK_DARK: Paint = { surface: "smooth", color: "#c87868", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8480" };
const FRAME = "#3a3834";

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
    const slope: MansardSlope = { eave, inset: 2.6, rise: mansard - eave };

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      // The street side is the long wall facing -d (the plan's other long wall is the back; the OSM way was
      // wound so the frame's d = 0 edge is the back). Verified against the nearest road, not against the photo.
      const front = wall.length > 15 && wall.out[1] < -0.5;
      const back = wall.length > 15 && !front;
      const bays = front || back ? 3 : Math.max(1, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const porch = front && i === 0; // low u = screen-right (Commons porch)
        const spec = front ? { frame: FRAME, surround: "#f2eadc", hood: "flat" as const } : { frame: FRAME, surround: null };
        if (porch) {
          roundArch(kit, wall, u, 0.35, lobby - 0.15, Math.min(2.9, bayW - 0.35), TRIM, { lit: 0.85, opening: "portal" });
          kit.slab(wall, u - 1.4, u - 0.9, 0.1, lobby - 0.2, 1.7, TRIM);
          kit.slab(wall, u + 0.9, u + 1.4, 0.1, lobby - 0.2, 1.7, TRIM);
        } else {
          opening(kit, wall, u, 0.7, lobby - 0.35, Math.min(1.7, bayW - 0.8), { lit: 0.4, ...spec });
        }
        opening(kit, wall, u, lobby + 0.35, lobby + storey - 0.35, Math.min(1.7, bayW - 0.75), { lit: 0.35, ...spec });
        if (front || back) {
          const m = Math.max(1.0, bayW * 0.2);
          mansardDormer(kit, wall, slope, u, bayW - 2 * m, 0.7, 2.4, 1.3, TRIM, front ? PINK_DARK : PINK, { lit: 0.35, frame: FRAME });
        }
      }
      kit.sill(wall, 0, wall.length, eave - 0.3, eave + 0.12, 0.5, TRIM);
    });

    // Real mansard: a steep terracotta skirt on every side, a flat deck, and a low hip above it.
    const top = skirtRoof(kit, outline, eave, slope.inset, slope.rise, PINK, DECK);
    const ss = top.map((p) => p[0]);
    const dd = top.map((p) => p[1]);
    kit.hipRoof(Math.min(...ss), Math.max(...ss), Math.min(...dd), Math.max(...dd), mansard, ridge - mansard, PINK_DARK);
  },
};
