/**
 * The McTavish Reservoir pumping station (Station de pompage McTavish), modelled by hand: a
 * long, pale limestone range along the east edge of the reservoir, with steep slate roofs on
 * flat decks, pyramid-roofed towers and pavilions, flat service boxes and small gabled dormers.
 *
 * Verified from the pack: the OSM outline of way/21340755 (long axis, length of about 113 m,
 * widths of 19 to 21 m, the notched link and the ground: the west side stands on the reservoir
 * top at about 26 m, the east side on Avenue du Docteur-Penfield 8 m lower). Approximated from
 * the aerial photographs (docs/provenance/landmark-references.json): the split into a north
 * and a south block, the positions of the towers, the conical tower, the arched pavilion, the
 * dormers and the window rhythm. Review 9 compared both aerials again (field and dusk): the roofs are
 * square-ended steep slate hips, pyramid-roofed square towers and a flat-topped service box on each deck,
 * with no round tower, so the conical towers were removed. Only aerials exist: wall colour, window
 * detail and the storey heights are approximations. Heights are estimates: the pack gives 14.1 m for the whole
 * footprint, taken here as the eaves seen from the street.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, ngon, onWall, rect, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { buildRutherfordPitch } from "./rutherford.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";
import { stone } from "./weather.ts";

export const MCTAVISH_ID = "way/21340755";
/** The long axis, from the south end to the north end: about 6 degrees west of north. */
export const MCTAVISH_AXIS: P2 = [-0.105, -0.9945];
/** Reservoir top, the level of the lawn on the west side. */
export const MCTAVISH_DATUM = 26.4;
export const MCTAVISH_HEIGHT = { eave: 6.2, deck: 11.6, tower: 7.6, towerTip: 21.2, pavilionTip: 17 } as const;

// Pale cool limestone (the dusk aerial reads it near white against dark slate) and steep dark grey-blue slate.
const WALL: Paint = stone("smooth", "#ece8dc", 0.7);
const TRIM: Paint = stone("smooth", "#f2efe6", 0.5);
const SLATE: Paint = { surface: "slate", color: "#aab1be" };
const FINIAL: Paint = { surface: "smooth", color: "#2a2d38", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#9a9ea8", kind: KIND.bare };
const PORTAL: Paint = { surface: "smooth", color: "#1c1f2a", kind: KIND.bare };

interface Block {
  s: readonly [number, number];
  d: readonly [number, number];
}

const SOUTH: Block = { s: [168.4, 212.7], d: [-239.2, -222] };
const NORTH: Block = { s: [218.3, 278.4], d: [-241, -222] };
/** Joins the two blocks and carries the arched pavilion on its west face. */
const LINK: Block = { s: [212.7, 218.3], d: [-234.3, -222] };
const PAVILION: Block = { s: [209.8, 221.2], d: [-241.5, -231] };
const TOWER_NORTH: Block = { s: [268.6, 278.75], d: [-241.35, -231.2] };
const TOWER_SOUTH: Block = { s: [168.05, 178], d: [-239.55, -229.6] };

const poly = (b: Block): P2[] => rect(b.s[0], b.s[1], b.d[0], b.d[1]);
const inside = (b: Block, [s, d]: P2, pad: number): boolean =>
  s > b.s[0] - pad && s < b.s[1] + pad && d > b.d[0] - pad && d < b.d[1] + pad;

/** A hipped roof with a flat deck: four slate slopes round a rectangle, `inset` metres wide. */
function mansard(kit: Kit, b: Block, y: number, rise: number, inset: number, over = 0.45): void {
  const [s0, s1] = [b.s[0] - over, b.s[1] + over];
  const [d0, d1] = [b.d[0] - over, b.d[1] + over];
  const [i0, i1, j0, j1] = [b.s[0] + inset, b.s[1] - inset, b.d[0] + inset, b.d[1] - inset];
  const lo = y - 0.2, hi = y + rise;
  kit.quad([[s0, lo, d0], [s1, lo, d0], [i1, hi, j0], [i0, hi, j0]], [0, 1, -1], SLATE);
  kit.quad([[s1, lo, d1], [s0, lo, d1], [i0, hi, j1], [i1, hi, j1]], [0, 1, 1], SLATE);
  kit.quad([[s1, lo, d0], [s1, lo, d1], [i1, hi, j1], [i1, hi, j0]], [1, 1, 0], SLATE);
  kit.quad([[s0, lo, d1], [s0, lo, d0], [i0, hi, j0], [i0, hi, j1]], [-1, 1, 0], SLATE);
  kit.cap(rect(i0, i1, j0, j1), hi, DECK);
}

/** A row of windows along a wall, between `from` and `to`, skipping those inside a tower. */
function windowRows(kit: Kit, wall: Wall & { length: number }, rows: readonly (readonly [number, number])[], spacing: number,
  skip: readonly Block[], surround: string | null = "#d9d3c0"): void {
  const count = Math.max(1, Math.floor((wall.length - 2.4) / spacing));
  const start = (wall.length - (count - 1) * spacing) / 2;
  for (let i = 0; i < count; i++) {
    const u = start + i * spacing;
    const at = onWall(wall, u, 0.1);
    if (skip.some((b) => inside(b, at, 0.9))) continue;
    for (const [y0, y1] of rows) opening(kit, wall, u, y0, y1, 1.15, { lit: 0.3, surround, frame: "#4a4f5c" });
  }
}

const WEST_ROWS = [[0.9, 3.0], [3.5, 5.4]] as const;
/** Four storeys show on the street side, where the ground is 8 m lower. */
const EAST_ROWS = [[-7.2, -5.3], [-3.9, -2.0], [-0.5, 1.5], [3.0, 5.0]] as const;

function eaveCornice(kit: Kit, outline: readonly P2[], y: number): void {
  eachWall(ccw(outline), (wall) => kit.slab(wall, 0, wall.length, y - 0.5, y, 0.5, TRIM));
}

function dormers(kit: Kit, b: Block, from: number, to: number, spacing: number, skip: readonly Block[]): void {
  const { eave } = MCTAVISH_HEIGHT;
  const front = b.d[0] + 1.7;
  for (let s = from; s <= to; s += spacing) {
    if (skip.some((t) => inside(t, [s, front], 1.2))) continue;
    const top = eave + 3.1;
    kit.box(s - 0.95, s + 0.95, front, front + 2.6, eave + 0.4, top, WALL, null);
    kit.window({ origin: [0, front], along: [1, 0], out: [0, -1] }, s, eave + 1.35, top - 0.35, 0.8, { surround: "#d9d3c0", lit: 0.3, frame: "#4a4f5c" });
    kit.gableRoof(s - 1.2, s + 1.2, front - 0.25, front + 2.6, top, 1.1, SLATE, WALL);
  }
}

function tower(kit: Kit, b: Block, wallTop: number, tip: number, windowRowsAt: readonly (readonly [number, number])[]): void {
  const outline = poly(b);
  kit.prism(outline, "ground", wallTop, WALL, null);
  kit.solid(outline, "ground", wallTop);
  eachWall(ccw(outline), (wall) => {
    kit.slab(wall, 0, wall.length, wallTop - 0.55, wallTop, 0.5, TRIM);
    // A second pale band under the windows, so the tower reads as a stone keep.
    kit.slab(wall, 0, wall.length, wallTop - 6.1, wallTop - 5.8, 0.28, TRIM);
    // Windows on the faces that look out, one over the other, narrower than the wings'.
    if (wall.length > 6) {
      for (const [y0, y1] of windowRowsAt) opening(kit, wall, wall.length / 2, y0, y1, 1.0, { lit: 0.3, surround: "#d9d3c0", frame: "#4a4f5c" });
    }
  });
  const over = 0.55;
  kit.hipRoof(b.s[0] - over, b.s[1] + over, b.d[0] - over, b.d[1] + over, wallTop - 0.15, tip - wallTop + 0.15, SLATE);
  finial(kit, (b.s[0] + b.s[1]) / 2, (b.d[0] + b.d[1]) / 2, tip);
}

/** A thin iron needle on a roof tip, so that the pointed towers keep their silhouette from far off. */
function finial(kit: Kit, s: number, d: number, tip: number): void {
  kit.prism(ngon(s, d, 0.14, 4), tip - 0.2, tip + 2.4, FINIAL, FINIAL, FINIAL);
}

/**
 * The flat-topped service box on a roof deck: both aerials show a pale rectangular box in the middle of each deck
 * and no round tower, so it is a plain stone box with a thin cap (the earlier conical towers are gone).
 */
function serviceBox(kit: Kit, s: number, d: number, wide: number, deep: number, base: number, top: number): void {
  const outline = rect(s - wide / 2, s + wide / 2, d - deep / 2, d + deep / 2);
  kit.prism(outline, base, top, WALL, DECK);
  kit.solid(outline, base, top);
  eachWall(ccw(outline), (wall) => kit.slab(wall, 0, wall.length, top - 0.4, top, 0.3, TRIM));
}

export const mctavish: Landmark = {
  name: "mctavish",
  replaces: [MCTAVISH_ID],
  build(kit) {
    // The pitch on the reservoir top is part of this range: it is a surface, not a building, and the
    // station is built last so that the range's datum is the station's.
    buildRutherfordPitch(kit);
    kit.frame("mctavish", MCTAVISH_AXIS, MCTAVISH_DATUM);
    const { eave, deck, tower: towerTop, towerTip, pavilionTip } = MCTAVISH_HEIGHT;
    const towers = [TOWER_NORTH, TOWER_SOUTH, PAVILION];

    for (const [b, inset] of [[SOUTH, 4.2], [NORTH, 5]] as const) {
      const outline = poly(b);
      kit.prism(outline, "ground", eave, WALL, null);
      kit.solid(outline, "ground", eave);
      eaveCornice(kit, outline, eave);
      mansard(kit, b, eave, deck - eave, inset);
      kit.solid(rect(b.s[0] + inset, b.s[1] - inset, b.d[0] + inset, b.d[1] - inset), eave, deck);
      eachWall(ccw(outline), (wall) => {
        const [a, c] = [onWall(wall, 0), onWall(wall, wall.length)];
        const alongS = Math.abs(a[0] - c[0]) > Math.abs(a[1] - c[1]);
        if (!alongS) windowRows(kit, wall, WEST_ROWS.slice(0, 2), 3.4, towers);
        else if (wall.out[1] < 0) windowRows(kit, wall, WEST_ROWS, 3.4, towers);
        // The street side is seen from far below and in passing: plain openings, no stone surrounds.
        else windowRows(kit, wall, EAST_ROWS, 3.8, towers, null);
      });
    }
    // The link between the blocks, one storey lower than the eaves.
    const link = poly(LINK);
    kit.prism(link, "ground", eave - 0.8, WALL, DECK);
    kit.solid(link, "ground", eave - 0.8);

    // The arched pavilion on the west face of the link.
    const pavilion = poly(PAVILION);
    kit.prism(pavilion, "ground", towerTop - 1.2, WALL, null);
    kit.solid(pavilion, "ground", towerTop - 1.2);
    eachWall(ccw(pavilion), (wall) => {
      kit.slab(wall, 0, wall.length, towerTop - 1.75, towerTop - 1.2, 0.5, TRIM);
      if (wall.out[1] < 0) {
        roundArch(kit, wall, wall.length / 2, 0.15, 3.0, 3.2, TRIM, { surround: null, lit: 0.9 });
        kit.panel(wall, wall.length / 2 - 1.6, wall.length / 2 + 1.6, 0.15, 3.0, 0.16, PORTAL);
        for (const side of [-1, 1]) {
          opening(kit, wall, wall.length / 2 + side * 3.2, 1.0, 3.2, 1.0, { lit: 0.3, surround: "#d9d3c0", frame: "#4a4f5c" });
        }
      }
    });
    kit.hipRoof(PAVILION.s[0] - 0.55, PAVILION.s[1] + 0.55, PAVILION.d[0] - 0.55, PAVILION.d[1] + 0.55, towerTop - 1.35,
      pavilionTip - towerTop + 1.35, SLATE);
    finial(kit, (PAVILION.s[0] + PAVILION.s[1]) / 2, (PAVILION.d[0] + PAVILION.d[1]) / 2, pavilionTip);

    tower(kit, TOWER_NORTH, towerTop, towerTip, [[0.9, 3.0], [3.7, 5.6]]);
    tower(kit, TOWER_SOUTH, towerTop - 0.4, towerTip - 1.2, [[0.9, 3.0], [3.7, 5.6]]);
    // The flat-topped boxes on the two decks (aerials: no conical tower anywhere on the range).
    serviceBox(kit, 247, -231.5, 9, 6, deck - 0.6, deck + 2.6);
    serviceBox(kit, 190, -230.5, 6, 5, deck - 0.6, deck + 2.2);
    dormers(kit, NORTH, 223, 266, 8.6, towers);
    dormers(kit, SOUTH, 181, 207, 8.6, towers);
  },
};
