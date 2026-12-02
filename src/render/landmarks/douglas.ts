/**
 * Douglas Hall (OSM way/30176594), the residence west of Molson Stadium: four wings round a
 * courtyard that is open to the east, flat white roofs on the west and north wings, dark slate
 * gabled roofs with a row of dormers on both slopes of the two east wings, and a gabled cross-shaped
 * block at the south end.
 *
 * Verified from the pack: the outline, which is walled as it stands and fixes where each wing is
 * (the wing boxes below are read off its coordinates in the stadium's grid). Estimated from the
 * aerial reference (local photos indexed in assets/README.md; none is stored or used as a texture): storeys, eave and ridge heights, wall
 * colour (buff brick with stone trim), dormer count and size, rooftop boxes. Entrances, the water
 * tank and the parked cars are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { MOLSON_AXIS } from "./athleticsFrame.ts";
import { onWall, sideWall, frontWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall } from "./stonework.ts";
import { brick } from "./weather.ts";

export const DOUGLAS_HEIGHT = { eave: 11.4, slate: 4.2, cross: 5.4 } as const;

/** Wing boxes in the stadium grid: s0, s1, d0, d1. */
const WING = {
  north: [-664.4, -632.4, -646, -637.2],
  northEast: [-632.4, -620.2, -656.2, -629.6],
  southEast: [-632.8, -621.2, -601.8, -575.8],
  south: [-665, -632.8, -594.6, -573],
  cross: [-653.5, -644.2, -594.6, -566.6],
} as const;

const WALL: Paint = brick("#b69273", 0.9, 0.8);
const WHITE: Paint = { surface: "smooth", color: "#e4e6ea" };
const SLATE: Paint = { surface: "slate", color: "#aeb4c6" };
const TRIM: Paint = { surface: "smooth", color: "#cdc5b4" };
const DARK: Paint = { surface: "smooth", color: "#3b3834", kind: KIND.bare };
const FRAME = "#524b43";

/** A gable roof whose ridge runs along s, so its gable ends face +s and -s. */
function gableAlongS(
  kit: Kit, s0: number, s1: number, d0: number, d1: number, y: number, rise: number, roof: Paint, gable: Paint | null,
  ends: readonly [boolean, boolean] = [true, true],
): void {
  const md = (d0 + d1) / 2;
  const top = y + rise;
  for (const [d, side] of [[d0, -1], [d1, 1]] as const) {
    kit.quad([[s0, y, d], [s1, y, d], [s1, top, md], [s0, top, md]], [0, 1, side], roof);
  }
  if (!gable) return;
  for (const [s, side, drawn] of [[s0, -1, ends[0]], [s1, 1, ends[1]]] as const) {
    if (drawn) kit.triangle([[s, y, d0], [s, y, d1], [s, top, md]], [side, 0, 0], gable);
  }
}

/** A small gabled dormer standing out of a slope, 1.5 m wide, its front on the plane of `at` facing `dir`. */
function dormer(kit: Kit, dir: P2, at: P2, y: number): void {
  const [fs, fd] = at;
  const alongS = dir[0] !== 0;
  const [s0, s1] = alongS ? [Math.min(fs, fs - dir[0] * 1.6), Math.max(fs, fs - dir[0] * 1.6)] : [fs - 0.75, fs + 0.75];
  const [d0, d1] = alongS ? [fd - 0.75, fd + 0.75] : [Math.min(fd, fd - dir[1] * 1.6), Math.max(fd, fd - dir[1] * 1.6)];
  kit.box(s0, s1, d0, d1, y - 0.2, y + 1.7, WALL, null);
  const wall: Wall = alongS ? sideWall(fs, dir[0] > 0 ? 1 : -1)
    : { origin: [0, fd], along: [dir[1], 0], out: [0, dir[1]] };
  kit.window(wall, alongS ? fd : fs * dir[1], y + 0.25, y + 1.5, 0.8, { lit: 0.3, surround: null, frame: FRAME });
  if (alongS) gableAlongS(kit, s0 - 0.1, s1 + 0.1, d0 - 0.15, d1 + 0.15, y + 1.7, 0.75, SLATE, WALL);
  else kit.gableRoof(s0 - 0.15, s1 + 0.15, d0 - 0.1, d1 + 0.1, y + 1.7, 0.75, SLATE, WALL);
}

/** A gabled slate wing with the ridge along d, and dormers on both slopes. */
function gabledWing(kit: Kit, [s0, s1, d0, d1]: readonly [number, number, number, number], rise: number): void {
  const y = DOUGLAS_HEIGHT.eave;
  kit.gableRoof(s0 - 0.35, s1 + 0.35, d0 - 0.35, d1 + 0.35, y, rise, SLATE, WALL);
  const half = (s1 - s0) / 2 + 0.35;
  const count = Math.floor((d1 - d0) / 4.3);
  const step = (d1 - d0) / count;
  // The dormers' fronts stand a quarter of the way up each slope.
  const t = 0.25;
  for (const side of [-1, 1] as const) {
    const s = side > 0 ? s1 + 0.35 - t * half : s0 - 0.35 + t * half;
    for (let k = 0; k < count; k++) dormer(kit, [side, 0], [s, d0 + (k + 0.5) * step], y + t * rise);
  }
}

/**
 * The cross-shaped south block. The pack outline shows its shape: a deep central part (s -660.3 to -644, d -595 to
 * -573) with a cross arm to the south, and two shallower end wings (d -595 to -583) either side of it; the corners
 * between the wings and the arm are open ground. The slate follows that: a main gable along s over the central part
 * and a lower gable over each end wing, so none of it hangs over the open corners (review 8: one roof plane over the
 * whole rectangle floated above them). The gable ends the wings share with the central part are not drawn.
 */
const SOUTH = { west: [-665, -660.3], centre: [-660.3, -644], east: [-644, -632.8], deep: [-594.6, -573], shallow: [-594.6, -583] } as const;

function crossBlock(kit: Kit): void {
  const y = DOUGLAS_HEIGHT.eave;
  const rise = DOUGLAS_HEIGHT.cross;
  const [c0, c1] = SOUTH.centre;
  const [d0, d1] = SOUTH.deep;
  gableAlongS(kit, c0 - 0.35, c1 + 0.35, d0 - 0.35, d1 + 0.35, y, rise, SLATE, WALL);
  // The end wings are 12 m deep to the centre's 22 m, so at the same pitch they rise less.
  const [w0, w1] = SOUTH.shallow;
  const wingRise = (rise * ((w1 - w0) / 2 + 0.35)) / ((d1 - d0) / 2 + 0.35);
  const [west0] = SOUTH.west;
  const [, east1] = SOUTH.east;
  gableAlongS(kit, west0 - 0.35, c0 + 0.6, w0 - 0.35, w1 + 0.35, y, wingRise, SLATE, WALL, [true, false]);
  gableAlongS(kit, c1 - 0.6, east1 + 0.35, w0 - 0.35, w1 + 0.35, y, wingRise, SLATE, WALL, [false, true]);
  // Dormers on the slopes: the central part, then one on each end wing.
  const t = 0.28;
  const slopes: [number, number, number, number][] = [
    [(c0 + 1.8), (d0 + d1) / 2, ((d1 - d0) / 2 + 0.35), rise],
    [(west0 + SOUTH.west[1]) / 2, (w0 + w1) / 2, (w1 - w0) / 2 + 0.35, wingRise],
    [(c1 + east1) / 2, (w0 + w1) / 2, (w1 - w0) / 2 + 0.35, wingRise],
  ];
  for (const [s, mid, half, h] of slopes) {
    for (const side of [-1, 1] as const) dormer(kit, [0, side], [s, mid + side * half * (1 - t)], y + t * h);
  }
  const [x0, x1, e0, e1] = WING.cross;
  kit.gableRoof(x0 - 0.3, x1 + 0.3, e0, e1 + 0.3, y, 4.8, SLATE, WALL);
  kit.window(frontWall(e1 + 0.3), (x0 + x1) / 2, y + 0.8, y + 2.6, 1.1, { lit: 0.3, surround: null, frame: FRAME });
}

/** Stair and vent boxes on the flat roofs, as in the aerial. */
function rooftop(kit: Kit): void {
  const y = DOUGLAS_HEIGHT.eave;
  const boxes: [number, number, number, number][] = [
    [-671.5, -668.2, -637, -634], [-671.5, -668.2, -622, -619], [-671.5, -668.2, -607, -604], [-671, -667.6, -597, -594],
    [-660, -657.2, -644.4, -641.8], [-648, -645.2, -644.4, -641.8], [-640, -637.2, -644.4, -641.8],
  ];
  for (const [s0, s1, d0, d1] of boxes) {
    kit.box(s0, s1, d0, d1, y, y + 1.9, { surface: "smooth", color: "#c7c3b8" }, { surface: "smooth", color: "#8a8d95" });
    kit.panel(sideWall(s1, 1), (d0 + d1) / 2 - 0.5, (d0 + d1) / 2 + 0.5, y + 0.4, y + 1.5, 0.05, DARK);
  }
}

export const douglas: Landmark = {
  name: "douglas-hall",
  replaces: ["way/30176594"],
  build(kit) {
    kit.frame("douglas-hall", MOLSON_AXIS);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/30176594")!);
    kit.datum = kit.ground([-655, -610]);
    const y = DOUGLAS_HEIGHT.eave;
    kit.mass(outline, y, WALL, WHITE);

    eachWall(outline, (wall) => {
      if (wall.length < 2.2) return;
      kit.slab(wall, 0, wall.length, y - 0.45, y + 0.12, 0.28, TRIM);
      kit.slab(wall, 0, wall.length, 0.2, 0.8, 0.12, TRIM);
      const count = Math.max(1, Math.floor((wall.length - 0.8) / 3.1));
      const step = wall.length / count;
      for (let k = 0; k < count; k++) {
        const u = (k + 0.5) * step;
        for (const [y0, y1] of [[1.3, 2.9], [4.3, 5.9], [7.3, 8.9], [9.9, 11]] as const) {
          if (kit.ground(onWall(wall, u)) > y0 - 0.3) continue;
          // A pale panel behind the glass stands in for the stone surround (two triangles, not sixteen).
          kit.panel(wall, u - 0.8, u + 0.8, y0 - 0.14, y1 + 0.16, 0.05, { surface: "smooth", color: "#cfc6b4", kind: KIND.bare });
          kit.window(wall, u, y0, y1, 1.25, { lit: 0.35, surround: null, frame: FRAME });
        }
      }
    });

    gabledWing(kit, WING.northEast, DOUGLAS_HEIGHT.slate);
    gabledWing(kit, WING.southEast, DOUGLAS_HEIGHT.slate);
    crossBlock(kit);
    rooftop(kit);
  },
};
