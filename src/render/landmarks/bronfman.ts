/**
 * Samuel Bronfman Building / Desautels (FEAT-215.6), modelled by hand: tall pale concrete with
 * deep projecting vertical column strips and dark recessed bays between them. The red branded
 * gateway and any McGill crest or lettering are left out.
 *
 * Plan: the OSM outline of way/20169169. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the garden-side concrete flank; other sides
 * and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening } from "./stonework.ts";

export const BRONFMAN_HEIGHT = { lobby: 5.0, storey: 3.8, storeys: 5, roof: 26 } as const;

/** Long north-west garden / path flank from the Commons shot. */
const FRONT = edgeWall([-73.03, 164.29], [-101.05, 144.52]);

const PANEL: Paint = stone("concrete", "#d3c9b4");
/** Spandrel between the glazed bands: mid grey-blue, not the near-black the first pass used. */
const RECESS: Paint = { surface: "smooth", color: "#6f7c84", kind: KIND.bare };
const FRAME = "#5c6a74";
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const BAND: Paint = stone("smooth", "#b8b4ac");

type LongWall = Wall & { length: number };

/** The Commons garden flank is the longest edge (~34 m). */
function isGardenFace(wall: LongWall): boolean {
  return wall.length > 30;
}

export const bronfman: Landmark = {
  name: "bronfman",
  replaces: ["way/20169169"],
  build(kit) {
    kit.frame("bronfman");
    const building = kit.world.buildings.find((b) => b.id === "way/20169169");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = BRONFMAN_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      if (!isGardenFace(wall)) {
        // Side flanks: a ground glazing strip and a glazed window per storey, so no blank slab.
        const n = Math.max(1, Math.floor(wall.length / 5));
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) * wall.length) / n;
          const w = Math.min(2.6, wall.length / n - 1.2);
          if (i === Math.floor(n / 2)) opening(kit, wall, u, 0.35, lobby - 0.5, w, { lit: 0.4, frame: FRAME, opening: "portal", surround: null });
          for (let k = 0; k < storeys; k++) {
            const y0 = lobby + k * storey + 0.7;
            opening(kit, wall, u, y0, y0 + 2.4, w, { lit: 0.3, frame: FRAME, surround: null });
          }
        }
        kit.slab(wall, 0, wall.length, roof - 0.45, roof + 0.15, 0.25, BAND);
        return;
      }
      // Garden face: thick pale piers + dark vertical recesses (no horizontal ribbon slabs).
      const count = 7;
      const width = wall.length / count;
      const pierHalf = 0.55;
      // 1.35 m deep piers pinched the passage along the garden face to under a capsule width at the neighbouring building (pockets in the world fuzz).
      const pierDepth = 1.0;
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width;
        const u0 = i * width + pierHalf + 0.1;
        const u1 = (i + 1) * width - pierHalf - 0.1;
        // Full-height dark recess between piers.
        kit.panel(wall, u0, u1, 0.2, roof - 0.4, 0.03, RECESS);
        // Lobby portal.
        const entrance = i === 3;
        opening(kit, wall, u, 0.35, entrance ? lobby + storey - 0.4 : lobby - 0.3, entrance ? width - 2 * pierHalf - 0.2 : Math.min(2.2, width - 1.4), {
          lit: 0.55, frame: FRAME, opening: "portal", surround: null,
        });
        // Isolated windows stacked in the recess — gaps between storeys keep a vertical read.
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.7;
          const y1 = y0 + 2.5;
          // Fills the recess between two piers: a continuous glazed band broken by the stone piers.
          opening(kit, wall, u, y0, y1, width - 2 * pierHalf - 0.3, {
            lit: 0.3, frame: FRAME, surround: null,
          });
        }
      }
      for (let i = 0; i <= count; i++) {
        const u = Math.min(wall.length - 0.15, Math.max(0.15, i * width));
        const strip = ccw([
          onWall(wall, u - pierHalf, -0.08),
          onWall(wall, u + pierHalf, -0.08),
          onWall(wall, u + pierHalf, pierDepth),
          onWall(wall, u - pierHalf, pierDepth),
        ]);
        const foot = groundAt(kit, wall, u) < roof - 3 ? "ground" : roof - 3;
        kit.prism(strip, foot, roof + 0.35, PANEL);
        kit.solid(strip, foot, roof + 0.35);
      }
      kit.slab(wall, 0, wall.length, roof - 0.55, roof + 0.2, 0.4, BAND);
    });
    const mid = FRONT.length / 2;
    // Entrance: a flat canopy over the middle bay (double-height glazed doors) on two stone posts.
    kit.slab(FRONT, mid - 4.2, mid + 4.2, lobby + storey + 0.1, lobby + storey + 0.5, 3.0, BAND);
    for (const side of [-1, 1] as const) {
      kit.slab(FRONT, mid + side * 3.7 - 0.25, mid + side * 3.7 + 0.25, 0.1, lobby + storey + 0.1, 2.7, PANEL);
    }
  },
};
