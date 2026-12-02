/**
 * Samuel Bronfman Building / Desautels (FEAT-215.13), modelled by hand.
 * Sherbrooke front: pale stone piers, horizontal glass bands, and a flat canopy.
 * The red branded gateway, crest, and lettering are left out.
 *
 * Plan: the OSM outline of way/20169169. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the garden pier flank and the
 * glass lobby behind the omitted gateway; other sides and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening } from "./stonework.ts";

export const BRONFMAN_HEIGHT = { lobby: 5.0, storey: 3.8, storeys: 5, roof: 26 } as const;

/** Long north-west garden / path flank from the Commons shot. */
const GARDEN = edgeWall([-73.03, 164.29], [-101.05, 144.52]);
/** Sherbrooke street front (south-east edge of the footprint). */
const SHERBROOKE = edgeWall([-71.1, 100.7], [-53.3, 113.0]);

const PANEL: Paint = stone("concrete", "#d8d0c0");
const PIER: Paint = stone("smooth", "#e4ddd0");
/** Spandrel between glazed bands. */
/** Dark recess only on the garden flank. */
const RECESS: Paint = { surface: "smooth", color: "#6f7c84", kind: KIND.bare };
/** Pale floor bands that break Sherbrooke glass into horizontal ribbons. */
const FLOOR_BAND: Paint = stone("smooth", "#ddd6c8");
const FRAME = "#5c6a74";
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const BAND: Paint = stone("smooth", "#c4beb4");
const CANOPY: Paint = { surface: "flat", color: "#9a968e" };

type LongWall = Wall & { length: number };

/** Commons garden flank is the longest edge (~34 m), high-z toward campus. */
function isGardenFace(wall: LongWall): boolean {
  return wall.length > 30;
}

/** Sherbrooke is the long southern edge (low mid-z). */
function isSherbrookeFace(wall: LongWall): boolean {
  const midZ = wall.origin[1]! + (wall.along[1]! * wall.length) / 2;
  return wall.length > 18 && midZ < 120;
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
      if (isSherbrookeFace(wall)) {
        sherbrookeFront(kit, wall, lobby, storey, storeys, roof);
        return;
      }
      if (isGardenFace(wall)) {
        gardenFlank(kit, wall, lobby, storey, storeys, roof);
        return;
      }
      // Side flanks: a ground glazing strip and a window per storey.
      const n = Math.max(1, Math.floor(wall.length / 5.5));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) * wall.length) / n;
        const w = Math.min(2.4, wall.length / n - 1.3);
        if (i === Math.floor(n / 2)) {
          opening(kit, wall, u, 0.35, lobby - 0.5, w, { lit: 0.4, frame: FRAME, opening: "portal", surround: null });
        }
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.7;
          opening(kit, wall, u, y0, y0 + 2.3, w, { lit: 0.28, frame: FRAME, surround: null });
        }
      }
      kit.slab(wall, 0, wall.length, roof - 0.45, roof + 0.15, 0.25, BAND);
    });
    // Strong projecting canopy over the Sherbrooke lobby (no branded gateway).
    const mid = SHERBROOKE.length / 2;
    const canopyY = lobby + 0.25;
    kit.slab(SHERBROOKE, mid - 5.0, mid + 5.0, canopyY, canopyY + 0.7, 4.2, CANOPY);
    kit.slab(SHERBROOKE, mid - 5.0, mid + 5.0, canopyY - 0.12, canopyY, 4.0, BAND);
    for (const side of [-1, 1] as const) {
      kit.slab(SHERBROOKE, mid + side * 4.2 - 0.28, mid + side * 4.2 + 0.28, 0.05, canopyY, 3.9, PIER);
    }
  },
};

/** Sherbrooke: stone piers, continuous cool glass ribbons, lobby glass under the canopy. */
function sherbrookeFront(
  kit: Kit,
  wall: LongWall,
  lobby: number,
  storey: number,
  storeys: number,
  roof: number,
): void {
  const count = 6;
  const width = wall.length / count;
  const pierHalf = 0.42;
  const pierDepth = 0.6;
  const glassW = width - 2 * pierHalf - 0.12;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    const u0 = i * width + pierHalf + 0.06;
    const u1 = (i + 1) * width - pierHalf - 0.06;
    // Lobby glass band under the canopy, then a hard pale break at lobby height.
    kit.window(wall, u, 0.12, lobby - 0.15, glassW, {
      lit: 0.08, surround: null, frame: FRAME, opening: "pane",
    });
    kit.panel(wall, u0, u1, lobby - 0.15, lobby + 0.55, 0.1, FLOOR_BAND);
    for (let k = 0; k < storeys; k++) {
      const band = lobby + 0.55 + k * storey;
      const y0 = band + 0.15;
      const y1 = band + storey - 0.85;
      // Cool horizontal glass ribbon between thick pale floor bands.
      kit.window(wall, u, y0, y1, glassW, { lit: 0.04, surround: null, frame: FRAME, opening: "pane" });
      kit.panel(wall, u0, u1, y1, Math.min(roof - 0.4, y1 + 0.85), 0.1, FLOOR_BAND);
    }
  }
  for (let i = 0; i <= count; i++) {
    const u = Math.min(wall.length - 0.12, Math.max(0.12, i * width));
    const strip = ccw([
      onWall(wall, u - pierHalf, -0.05),
      onWall(wall, u + pierHalf, -0.05),
      onWall(wall, u + pierHalf, pierDepth),
      onWall(wall, u - pierHalf, pierDepth),
    ]);
    const foot = groundAt(kit, wall, u) < roof - 3 ? "ground" : roof - 3;
    kit.prism(strip, foot, roof + 0.25, PIER);
    kit.solid(strip, foot, roof + 0.25);
  }
  kit.slab(wall, 0, wall.length, roof - 0.5, roof + 0.15, 0.35, BAND);
}

/** Garden flank: deep piers and recessed glazing from the Commons photograph. */
function gardenFlank(
  kit: Kit,
  wall: LongWall,
  lobby: number,
  storey: number,
  storeys: number,
  roof: number,
): void {
  const count = 7;
  const width = wall.length / count;
  const pierHalf = 0.5;
  const pierDepth = 0.9;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    const u0 = i * width + pierHalf + 0.1;
    const u1 = (i + 1) * width - pierHalf - 0.1;
    kit.panel(wall, u0, u1, 0.2, roof - 0.4, 0.03, RECESS);
    opening(kit, wall, u, 0.35, lobby - 0.3, Math.min(2.1, width - 1.3), {
      lit: 0.5, frame: FRAME, opening: "portal", surround: null,
    });
    for (let k = 0; k < storeys; k++) {
      const y0 = lobby + k * storey + 0.7;
      opening(kit, wall, u, y0, y0 + 2.4, width - 2 * pierHalf - 0.3, {
        lit: 0.28, frame: FRAME, surround: null,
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
    kit.prism(strip, foot, roof + 0.3, PANEL);
    kit.solid(strip, foot, roof + 0.3);
  }
  kit.slab(wall, 0, wall.length, roof - 0.55, roof + 0.2, 0.35, BAND);
  // Quiet garden canopy (not the red brand frame).
  const mid = GARDEN.length / 2;
  kit.slab(GARDEN, mid - 3.2, mid + 3.2, lobby + 0.1, lobby + 0.4, 2.2, BAND);
}
