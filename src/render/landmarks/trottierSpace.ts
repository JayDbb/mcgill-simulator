/**
 * Trottier Space Institute / Maison Adams (3550 University), modelled by hand: greystone
 * with a dark slate mansard, a projecting polygonal bay, arched entry and dormer. Lettering
 * and McGill signs are left out.
 *
 * Plan: the OSM outline of way/30176550. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the University Street front; other sides
 * and heights are guesses (pack height ~10.7 m).
 *
 * Frame: +s along the long street span; out toward the street (−d).
 */
import { KIND } from "../facades/geometry.ts";
import { skirtRoof } from "./campusShared.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const TROTTIER_SPACE_HEIGHT = {
  lobby: 3.6, storey: 3.2, eave: 7.4, mansard: 10.6, bay: 8.8,
} as const;

const AXIS: readonly [number, number] = [8.04, -11.87];
const ORIGIN: readonly [number, number] = [-192.56, -341.62];
const FRONT = edgeWall([0, 0], [14.34, 0]);

const WALL: Paint = stone("greystone", "#b8b4ac");
const TRIM: Paint = stone("smooth", "#d4d0c6");
const SLATE: Paint = { surface: "slate", color: "#3a4048", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#6a6860" };
const FRAME = "#2a2826";

export const trottierSpace: Landmark = {
  name: "trottier-space",
  replaces: ["way/30176550"],
  build(kit) {
    kit.frame("trottier-space", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/30176550");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, eave, mansard, bay } = TROTTIER_SPACE_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    skirtRoof(kit, outline, eave, 1.6, mansard - eave, SLATE, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 2) return;
      const south = wall.out[1]! < -0.7 && wall.length > 10;
      const bays = south ? 4 : Math.max(1, Math.floor(wall.length / 4.0));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        if (south && u > wall.length * 0.45 && u < wall.length * 0.85) continue; // bay + door
        opening(kit, wall, u, 0.5, lobby - 0.35, Math.min(1.4, bayW - 0.6), {
          lit: 0.35, frame: FRAME, surround: "#d4d0c6", hood: "flat",
        });
        opening(kit, wall, u, lobby + 0.35, lobby + storey - 0.35, Math.min(1.3, bayW - 0.65), {
          lit: 0.3, frame: FRAME, surround: "#d4d0c6", hood: "flat",
        });
      }
      kit.slab(wall, 0, wall.length, eave - 0.25, eave + 0.2, 0.35, TRIM);
    });

    const L = FRONT.length;
    const mid = L * 0.62;

    // Polygonal projecting bay (Commons cue).
    const depth = 2.8;
    const bayPoly = ccw([
      onWall(FRONT, mid - 2.8, -0.05),
      onWall(FRONT, mid + 2.8, -0.05),
      onWall(FRONT, mid + 2.2, depth),
      onWall(FRONT, mid + 0.7, depth + 0.7),
      onWall(FRONT, mid - 0.7, depth + 0.7),
      onWall(FRONT, mid - 2.2, depth),
    ]);
    kit.prism(bayPoly, 0.05, bay, WALL, SLATE, WALL);
    kit.solid(bayPoly, 0.05, bay);
    for (const [du, out] of [[-1.6, depth], [0, depth + 0.65], [1.6, depth]] as const) {
      const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, out) };
      kit.window(face, mid + du, 0.55, lobby - 0.3, 1.2, {
        lit: 0.4, frame: FRAME, surround: "#d4d0c6",
      });
      kit.window(face, mid + du, lobby + 0.4, lobby + storey - 0.35, 1.15, {
        lit: 0.35, frame: FRAME, surround: "#d4d0c6",
      });
    }
    // Mansard cap on the bay.
    kit.prism(ccw([
      onWall(FRONT, mid - 2.4, 0.2),
      onWall(FRONT, mid + 2.4, 0.2),
      onWall(FRONT, mid + 1.8, depth + 0.3),
      onWall(FRONT, mid - 1.8, depth + 0.3),
    ]), bay, mansard + 0.2, SLATE, SLATE, SLATE);

    // Arched street door (Commons entry cue) — no lettering.
    const doorU = L * 0.28;
    kit.slab(FRONT, doorU - 1.8, doorU + 1.8, 0.05, 0.85, 2.4, TRIM);
    kit.window(FRONT, doorU, 0.4, lobby - 0.25, 1.7, {
      lit: 0.55, frame: FRAME, surround: "#d4d0c6", opening: "portal",
    });
    kit.halfDisc(FRONT, doorU, lobby - 0.25, 1.05, 0.2, TRIM, 10);
    // Flanking arched windows.
    for (const du of [-2.4, 2.4] as const) {
      kit.window(FRONT, doorU + du, 0.55, lobby - 0.35, 1.15, {
        lit: 0.35, frame: FRAME, surround: "#d4d0c6",
      });
      kit.halfDisc(FRONT, doorU + du, lobby - 0.35, 0.7, 0.16, TRIM, 8);
    }

    // Mansard dormer over the door bay — slim projecting face, not a roof block.
    const dormFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, 1.5) };
    kit.prism(ccw([
      onWall(FRONT, doorU - 1.1, -0.05),
      onWall(FRONT, doorU + 1.1, -0.05),
      onWall(FRONT, doorU + 1.1, 1.5),
      onWall(FRONT, doorU - 1.1, 1.5),
    ]), eave + 0.05, mansard - 0.1, WALL, SLATE, WALL);
    kit.window(dormFace, doorU, eave + 0.45, mansard - 0.35, 1.3, {
      lit: 0.35, frame: FRAME, surround: "#d4d0c6",
    });
  },
};
