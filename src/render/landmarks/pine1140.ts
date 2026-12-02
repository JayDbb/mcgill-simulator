/**
 * 1140 Avenue des Pins (Clinical and Health Informatics), modelled by hand: red brick with
 * a deep projecting oriel under a metal hood, a wide arched ground window, twin attic
 * arches in a gable, rusticated stone base and a tall brick chimney. Lettering and crests
 * are left out.
 *
 * Plan: OSM relation/19015291 (unnamed; Commons “1140 Pine Avenue West” matches this
 * footprint). Openly licensed photograph (docs/provenance/landmark-references.json);
 * other sides and heights are guesses (pack height ~14.7 m).
 *
 * Frame: +s along the long south span; out toward the street (−d). On pose `bi`, the
 * oriel and gable sit mid-right.
 */
import { KIND } from "../facades/geometry.ts";
import { simplifyRing } from "./campusShared.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const PINE1140_HEIGHT = {
  base: 2.4, lobby: 4.2, storey: 3.5, storeys: 2, eave: 12.4, chimney: 17.2,
} as const;

const AXIS: readonly [number, number] = [9.66, -35.63];
const ORIGIN: readonly [number, number] = [-573.65, -237.33];
const FRONT = edgeWall([0, 0], [36.92, 0]);

const WALL: Paint = brick("#9a4038");
const BASE: Paint = stone("rusticated", "#8a8680");
const TRIM: Paint = stone("smooth", "#c8c0b4");
const METAL: Paint = { surface: "smooth", color: "#3a4048", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#6a6860" };
const FRAME = "#2a2826";

export const pine1140: Landmark = {
  name: "pine-1140",
  replaces: ["relation/19015291"],
  build(kit) {
    kit.frame("pine-1140", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "relation/19015291");
    if (!building) return;
    const outline = ccw(simplifyRing(kit.outline(building), 3.5));
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { base, lobby, storey, storeys, eave, chimney } = PINE1140_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    kit.prism(outline, 0.02, base, BASE, null, BASE);

    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const south = wall.out[1]! < -0.7 && wall.length > 20;
      const bays = Math.max(2, Math.floor(wall.length / (south ? 4.2 : 5.2)));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        // Leave street cues (arch + oriel + gable) blank for the hand pieces below.
        if (south && (u < wall.length * 0.35 || (u > wall.length * 0.38 && u < wall.length * 0.55) || u > wall.length * 0.62)) {
          if (u > wall.length * 0.38 && u < wall.length * 0.55) continue;
          if (u > wall.length * 0.62 && u < wall.length * 0.82) continue;
        }
        if (!(south && u < wall.length * 0.35)) {
          opening(kit, wall, u, base + 0.4, lobby - 0.35, Math.min(2.0, bayW - 0.7), {
            lit: 0.4, frame: FRAME, surround: south ? "#c8c0b4" : null, ...(south ? { hood: "flat" as const } : {}),
          });
        }
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          if (south && u > wall.length * 0.38 && u < wall.length * 0.55 && k === 0) continue;
          opening(kit, wall, u, y0, y1, Math.min(1.55, bayW - 0.8), {
            lit: 0.3, frame: FRAME, surround: south ? "#c8c0b4" : null,
          });
        }
      }
      // Decorative band between storeys (Commons herringbone cue, simplified as stone strip).
      // PERF-503: the string course is one flat strip, the cornice a front face plus a top.
      kit.panel(wall, 0, wall.length, lobby + storey - 0.12, lobby + storey + 0.4, 0.12, TRIM);
      kit.sill(wall, 0, wall.length, eave - 0.3, eave + 0.22, 0.4, TRIM);
    });

    const L = FRONT.length;

    // Wide arched ground window (Commons left cue). Bypass opening() on the slope.
    const archU = L * 0.22;
    const archSpring = lobby - 0.15;
    kit.panel(FRONT, archU - 2.3, archU + 2.3, base + 0.2, archSpring + 0.15, 0.2, TRIM);
    kit.window(FRONT, archU, base + 0.45, archSpring, 3.6, {
      lit: 0.5, frame: FRAME, surround: "#ddd6ca",
    });
    kit.halfDisc(FRONT, archU, archSpring, 2.15, 0.28, TRIM, 8);
    kit.halfDisc(FRONT, archU, archSpring, 1.7, 0.35, { surface: "smooth", color: "#101218", kind: KIND.bare }, 8);

    // Deep projecting oriel bay with thin metal hood (Commons signature).
    // Hood stays a slim cantilever — never a roof deck that reads as a grey platform.
    const bayU = L * 0.48;
    const depth = 3.8;
    const bay = ccw([
      onWall(FRONT, bayU - 3.8, -0.05),
      onWall(FRONT, bayU + 3.8, -0.05),
      onWall(FRONT, bayU + 3.3, depth),
      onWall(FRONT, bayU - 3.3, depth),
    ]);
    const bayTop = lobby + storey + 0.15;
    kit.prism(bay, lobby + 0.1, bayTop, WALL, WALL, WALL);
    kit.solid(bay, lobby + 0.1, bayTop);
    const bayFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, depth) };
    // Side / sill surrounds only — a full panel at out>window hides the glazing.
    kit.panel(bayFace, bayU - 3.3, bayU - 3.0, lobby + 0.3, bayTop - 0.2, 0.1, TRIM);
    kit.panel(bayFace, bayU + 3.0, bayU + 3.3, lobby + 0.3, bayTop - 0.2, 0.1, TRIM);
    kit.sill(bayFace, bayU - 3.3, bayU + 3.3, lobby + 0.25, lobby + 0.5, 0.4, TRIM);
    for (const du of [-2.0, 0, 2.0] as const) {
      kit.window(bayFace, bayU + du, lobby + 0.55, bayTop - 0.4, 1.7, {
        lit: 0.6, frame: FRAME, surround: "#ddd6ca",
      });
    }
    // Thin metal hood only (out past the face, shallow vertical thickness).
    kit.sill(bayFace, bayU - 3.6, bayU + 3.6, bayTop - 0.05, bayTop + 0.22, 1.2, METAL);
    for (const du of [-2.6, 0, 2.6] as const) {
      kit.sill(FRONT, bayU + du - 0.35, bayU + du + 0.35, lobby - 0.05, lobby + 0.5, 2.0, TRIM);
    }

    // Twin arched attic windows in a projecting gable (Commons right cue).
    const gableU = L * 0.74;
    const gDepth = 2.2;
    const gable = ccw([
      onWall(FRONT, gableU - 4.4, -0.05),
      onWall(FRONT, gableU + 4.4, -0.05),
      onWall(FRONT, gableU + 3.8, gDepth),
      onWall(FRONT, gableU - 3.8, gDepth),
    ]);
    kit.prism(gable, eave - 0.3, eave + 3.2, WALL, DECK, WALL);
    kit.pediment(FRONT, gableU - 4.6, gableU + 4.6, eave + 0.15, 3.6, gDepth + 0.35, WALL, TRIM, 0.4);
    const gFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, gDepth) };
    for (const du of [-1.45, 1.45] as const) {
      const spring = eave + 2.35;
      kit.window(gFace, gableU + du, eave + 0.5, spring, 1.55, {
        lit: 0.35, frame: FRAME, surround: "#ddd6ca",
      });
      kit.halfDisc(gFace, gableU + du, spring, 1.05, 0.22, TRIM, 6);
      kit.halfDisc(gFace, gableU + du, spring, 0.75, 0.28, { surface: "smooth", color: "#101218", kind: KIND.bare }, 6);
    }

    // Tall brick chimney (Commons left cue).
    const [cs, cd] = onWall(FRONT, L * 0.08, -2.0);
    kit.box(cs - 1.05, cs + 1.05, cd - 1.05, cd + 1.05, eave - 0.8, chimney, WALL, TRIM);
    kit.box(cs - 1.2, cs + 1.2, cd - 1.2, cd + 1.2, chimney - 0.35, chimney + 0.25, TRIM, TRIM);

    kit.slab(FRONT, 0.4, L - 0.4, 0.05, base + 0.2, 2.6, { surface: "smooth", color: "#2a2c30", kind: KIND.bare });
  },
};
