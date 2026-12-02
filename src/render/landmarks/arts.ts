/**
 * The Arts Building (ART-108.1 and .2), modelled by hand.
 *
 * Plan: the OSM outline of way/21340756, with its small front jogs straightened and the
 * portico left open. Elevations: proportions read by eye from openly licensed photographs
 * (docs/provenance/landmark-references.json), scaled by the outline's widths. Nothing is
 * surveyed. The rear and side windows, roof pitches, the depth of the raised blocks and the
 * east pavilion's gable are guesses. The shield on the portico and all lettering are
 * deliberately left out. The flag cloth is its own layer (layers/mcgillFlag.ts), behind one
 * switch in mcgillFlag.ts; this file only adds the halyard and the finial when it is on.
 */
import { bays, edgeWall, frontWall, MIN_BARRIER, ngon, rect, sideWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import { KIND } from "../facades/geometry.ts";
import { dentils, outlineQuoins } from "./ornament.ts";
import { SHOW_MCGILL_FLAG } from "../mcgillFlag.ts";
import type { Landmark } from "./landmark.ts";

/** World direction of +s: along the front, south-west to north-east. +d faces the Lower Field. */
export const ARTS_AXIS: P2 = [0.5902, -0.8073];
/** Middle of the portico along s. */
export const MID = 36.55;
/** Front planes, in metres of d. */
export const PORTICO_FRONT = -221.4;
const CENTRE_FRONT = -223.3;
const WEST_WING_FRONT = -224.8;
const EAST_WING_FRONT = -225.2;
const WEST_FRONT = -220.4;
const EAST_FRONT = -221.5;

/** Heights above the ground at the foot of the main stairs. */
export const ARTS_HEIGHT = { belt: 7.4, wing: 13.2, pavilion: 14.2, centre: 16, landing: 2, cupolaTop: 28.3 } as const;

/** The flagpole on the cupola: its place in the landmark frame, and its top in metres above the datum. */
export const ARTS_POLE = { s: MID, d: -231.5, top: 33.8, datumS: MID, datumD: PORTICO_FRONT + 3.6 } as const;

export const ARTS_PLAN:readonly P2[] = [
  [-14.2, WEST_FRONT], [1.6, WEST_FRONT], [1.6, WEST_WING_FRONT], [23.7, WEST_WING_FRONT],
  [23.7, -223.6], [49.4, -223.6], [49.4, EAST_WING_FRONT], [71, EAST_WING_FRONT], [71, EAST_FRONT],
  [87.4, EAST_FRONT], [87, -247.8], [70.5, -247.6], [70.6, -244.4], [44.2, -244.2], [44.4, -256.6],
  [25.5, -255.9], [25.9, -243.8], [2.2, -243.7], [2, -263.5], [-14.3, -263],
];

// Pale blue-grey limestone with a patchwork of lighter and darker blocks (reference photos): lifted above
// the greystone tile's mid grey, with a wider tone spread. Tuned by render against the photos.
const WALL: Paint = stone("greystone", "#dfe8f6", 1.5, 1.75);
const BASE: Paint = stone("rusticated", "#dfe8f6", 1.3, 1.6);
const DECK: Paint = { surface: "flat" };
const TRIM: Paint = stone("smooth", "#bdbab2");
const STEP: Paint = { surface: "smooth", color: "#8f8f94" };
/** Standing-seam copper, left bare so it stays green under the snow. */
const COPPER: Paint = { surface: "copper", color: "#ffffff", kind: KIND.bare };
const DOME: Paint = { surface: "smooth", color: "#62a58b", kind: KIND.bare };
const GREEN_TRIM: Paint = { surface: "smooth", color: "#4c8a72", kind: KIND.bare };
const DRUM: Paint = { surface: "smooth", color: "#4e3d34", kind: KIND.bare };
const LAMP: Paint = { surface: "smooth", color: "#ffe2ad", kind: KIND.lit, lit: 1.8 };
const IRON: Paint = { surface: "smooth", color: "#1c1f27", kind: KIND.bare };
const COLUMN = "#cfc9bb";

/** Window rows of the wings and pavilions: bottom, top. */
const BASEMENT = [0.25, 1.35] as const;
const GROUND = [3.1, 5.6] as const;
const UPPER = [8.5, 10.9] as const;

/** A window, unless the ground there would bury it. */
function windowAbove(kit: Kit, wall: Wall, u: number, row: readonly [number, number], width: number, lit: number, hood?: "flat" | "pediment"): void {
  const at: P2 = [wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u];
  if (kit.ground(at) > row[0] - 0.2) return;
  kit.window(wall, u, row[0], row[1], width, { lit, ...(hood ? { hood } : {}) });
}

/** A tall wooden door under a round fanlight in a stone arch. */
function archedDoor(kit: Kit, wall: Wall, u: number): void {
  const [sill, spring, radius] = [1.4, 4.7, 1.1];
  const stone: Paint = { surface: "smooth", color: "#b5b2aa", kind: KIND.bare };
  kit.panel(wall, u - 1.55, u + 1.55, sill, spring, 0.07, stone);
  kit.halfDisc(wall, u, spring, 1.6, 0.07, stone);
  kit.window(wall, u, sill, spring - 0.1, radius * 2, { lit: 0, surround: null, opening: "portal" });
  kit.halfDisc(wall, u, spring, radius * 0.92, 0.15, LAMP);
  kit.slab(wall, u - 1.75, u + 1.75, spring - 0.12, spring + 0.06, 0.26, TRIM);
}

/** Steps up to a side door, with a small landing. */
function stoop(kit: Kit, s: number, front: number): void {
  const landing = front + 0.6;
  const top = rect(s - 1.3, s + 1.3, front, landing);
  kit.prism(top, "ground", 1.4, STEP);
  kit.floor(top, 1.4);
  kit.stairs(s - 1.3, s + 1.3, landing, landing + 2, 0, 1.4, 8, STEP);
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [s - 2, s - 1.3] : [s + 1.3, s + 2];
    const cheek = rect(a, b, front, landing + 1.4);
    kit.mass(cheek, Math.max(1.8, kit.highestGround(cheek) + MIN_BARRIER), BASE, TRIM);
  }
}

function wing(kit: Kit, from: number, to: number, front: number, edge: number, outward: 1 | -1): void {
  const wall = frontWall(front);
  // Measured outwards from the central block.
  const at = (offset: number): number => edge + outward * offset;
  const door = at(12);
  for (const offset of [2.6, 7.2, 11.8, 16.4, 20.4]) {
    const s = at(offset);
    windowAbove(kit, wall, s, UPPER, 1.45, 0.55);
    windowAbove(kit, wall, s, BASEMENT, 1.3, 0.25);
    if (Math.abs(s - door) > 2.4) windowAbove(kit, wall, s, GROUND, 1.45, 0.65);
  }
  for (const offset of [0.6, 4.9, 9.5, 14.1, 18.4]) {
    kit.slab(wall, at(offset) - 0.35, at(offset) + 0.35, 7.8, 12.3, 0.16, TRIM);
  }
  archedDoor(kit, wall, door);
  stoop(kit, door, front);
  // A shallow copper hip behind the parapet.
  kit.hipRoof(from, to, -243.2, front - 0.1, ARTS_HEIGHT.wing + 0.16, 3, COPPER);
  kit.slab(wall, Math.min(from, to), Math.max(from, to), ARTS_HEIGHT.wing + 0.12, ARTS_HEIGHT.wing + 0.34, 0.2, GREEN_TRIM);
}

/** The gabled blocks that close the front at each end. */
function pavilion(kit: Kit, from: number, to: number, front: number): void {
  const { wing: low, pavilion: top } = ARTS_HEIGHT;
  const mid = (from + to) / 2;
  const block = rect(from, to, front - 15.5, front - 0.05);
  kit.prism(block, low, top, WALL, DECK);
  kit.solid(block, low, top);
  const wall = frontWall(front);
  for (const offset of [-4.8, 4.8]) {
    windowAbove(kit, wall, mid + offset, GROUND, 1.5, 0.6);
    windowAbove(kit, wall, mid + offset, UPPER, 1.5, 0.55, "flat");
    windowAbove(kit, wall, mid + offset, BASEMENT, 1.3, 0.2);
  }
  kit.window(wall, mid, 8.3, 11, 2, { lit: 0.9 });
  kit.halfDisc(wall, mid, 11.2, 1.25, 0.1, TRIM);
  kit.halfDisc(wall, mid, 11.2, 0.95, 0.17, LAMP);
  archedDoor(kit, wall, mid);
  stoop(kit, mid, front);
  for (const offset of [-7.3, -2.5, 2.5, 7.3]) kit.slab(wall, mid + offset - 0.4, mid + offset + 0.4, 7.8, top - 1, 0.22, TRIM);
  kit.slab(wall, from - 0.2, to + 0.2, top - 0.75, top, 0.45, TRIM);
  dentils(kit, wall, from, to, top - 1.1, TRIM, 0.55, 0.32, 0.4);
  kit.pediment(wall, from - 0.2, to + 0.2, top, 2.4, 0.15, WALL, TRIM, 0.35);
  kit.pediment(wall, from - 0.4, to + 0.4, top + 0.36, 2.5, -0.1, COPPER, COPPER, 0.28);
  kit.slab(wall, from - 0.35, to + 0.35, top, top + 0.22, 0.6, GREEN_TRIM);
  kit.gableRoof(from - 0.2, to + 0.2, front - 15.8, front + 0.05, top + 0.05, 2.45, COPPER, WALL);
}

/** The three-storey centre with its pilasters and pediment. */
function centre(kit: Kit): void {
  const top = ARTS_HEIGHT.centre;
  const block = rect(23.7, 49.4, -241, CENTRE_FRONT);
  kit.walls(block, "ground", ARTS_HEIGHT.belt, BASE);
  kit.walls(block, ARTS_HEIGHT.belt, top, WALL);
  kit.cap(block, top, DECK);
  kit.solid(block, "ground", top);
  const wall = frontWall(CENTRE_FRONT);
  for (const offset of [-9, -3.45, 0, 3.45, 9]) {
    const outer = Math.abs(offset) > 5;
    kit.window(wall, MID + offset, 12.8, 14.35, 1.35, { lit: 0.45 });
    kit.window(wall, MID + offset, 8.8, 11.1, 1.45, { lit: 0.75, ...(outer ? { hood: "flat" } : offset ? {} : { hood: "pediment" }) });
  }
  for (const offset of [-9, 9]) {
    windowAbove(kit, wall, MID + offset, [2.8, 5.5], 1.45, 0.8);
    windowAbove(kit, wall, MID + offset, BASEMENT, 1.35, 0.3);
  }
  for (const offset of [-5.15, 5.15]) {
    kit.slab(wall, MID + offset - 0.4, MID + offset + 0.4, 8.5, 14.6, 0.24, TRIM);
    kit.slab(wall, MID + offset - 0.52, MID + offset + 0.52, 14.6, 14.95, 0.34, TRIM);
  }
  kit.slab(wall, 23.55, 49.55, ARTS_HEIGHT.belt - 0.2, ARTS_HEIGHT.belt + 0.2, 0.22, TRIM);
  kit.slab(wall, MID - 6.1, MID + 6.1, 14.95, 15.45, 0.3, TRIM);
  kit.slab(wall, 23.4, 49.7, top - 0.4, top + 0.08, 0.55, TRIM);
  dentils(kit, wall, 23.6, 49.5, top - 0.85, TRIM, 0.6, 0.4, 0.5);
  kit.pediment(wall, MID - 6.2, MID + 6.2, top + 0.08, 2.15, 0.3, WALL, TRIM, 0.34);
  // Copper edges the cornice and the raking sides of the pediment.
  kit.slab(wall, 23.3, 49.8, top + 0.08, top + 0.42, 0.62, GREEN_TRIM);
  kit.gableRoof(MID - 6.65, MID + 6.65, -231, CENTRE_FRONT + 0.75, top + 0.42, 2.35, COPPER, null);
  kit.hipRoof(23.3, 49.8, -241.4, CENTRE_FRONT + 0.4, top + 0.4, 2.3, COPPER);
  for (const [s, facing] of [[23.7, -1], [49.4, 1]] as const) {
    const side = sideWall(s, facing);
    for (const d of [-227, -232.5, -238]) kit.window(side, d, 13.65, 15.05, 1.2, { lit: 0.35 });
    kit.slab(side, -241.2, CENTRE_FRONT, top - 0.4, top + 0.08, 0.45, TRIM);
  }
}

/** The octagonal cupola: a dark drum, a windowed lantern and a green dome. */
function cupola(kit: Kit): void {
  const [s, d] = [MID, -231.5];
  const ring = (r: number): P2[] => ngon(s, d, r, 8);
  kit.prism(ring(3.3), 16.4, 20.2, DRUM, DRUM);
  kit.prism(ring(3.62), 20.2, 20.65, GREEN_TRIM, GREEN_TRIM, GREEN_TRIM);
  kit.prism(ring(2.85), 20.65, 24.25, DRUM, DRUM);
  // One window on every face of the lantern and a recessed panel on every face below it.
  for (const [r, y0, y1, width, lit] of [[2.85, 21.35, 23.55, 1.15, 1], [3.3, 18.5, 19.7, 1.5, 0]] as const) {
    const corners = ring(r);
    corners.forEach((a, i) => {
      const wall = edgeWall(a, corners[(i + 1) % corners.length]!);
      if (lit) kit.window(wall, wall.length / 2, y0, y1, width, { lit, surround: "#5d8272" });
      else kit.panel(wall, wall.length / 2 - width / 2, wall.length / 2 + width / 2, y0, y1, 0.08, { ...DRUM, color: "#44352e" });
    });
  }
  kit.prism(ring(3.35), 24.25, 24.7, GREEN_TRIM, GREEN_TRIM, GREEN_TRIM);
  kit.prism(ring(2.45), 24.7, 25.55, DRUM, DRUM);
  kit.prism(ring(2.65), 25.55, 25.85, GREEN_TRIM, GREEN_TRIM, GREEN_TRIM);
  kit.dome(s, d, 2.35, 25.85, ARTS_HEIGHT.cupolaTop - 25.85, DOME);
  kit.prism(ngon(s, d, 0.3, 8), ARTS_HEIGHT.cupolaTop - 0.1, ARTS_HEIGHT.cupolaTop + 0.55, GREEN_TRIM);
  kit.prism(ngon(s, d, 0.08, 5), ARTS_HEIGHT.cupolaTop + 0.5, ARTS_POLE.top, { ...TRIM, kind: KIND.bare });
  if (SHOW_MCGILL_FLAG) {
    // Halyard: a thin rope beside the pole with a toggle where each corner of the flag clips on,
    // and a small ball at the head of the pole. The cloth itself is drawn by layers/mcgillFlag.ts.
    const rope: Paint = { surface: "smooth", color: "#d8d0bc", kind: KIND.bare };
    kit.prism(ngon(s + 0.14, d, 0.016, 4), 29.3, ARTS_POLE.top - 0.3, rope);
    for (const y of [ARTS_POLE.top - 0.4, ARTS_POLE.top - 2.05]) kit.prism(ngon(s + 0.11, d, 0.045, 4), y, y + 0.1, IRON);
    kit.prism(ngon(s, d, 0.14, 6), ARTS_POLE.top, ARTS_POLE.top + 0.26, GREEN_TRIM);
  }
}

/** Four Doric columns, a plain entablature, the main stairs and the lit entrance. */
function portico(kit: Kit): void {
  const { landing } = ARTS_HEIGHT;
  const [left, right] = [MID - 5.75, MID + 5.75];
  const wall = frontWall(CENTRE_FRONT);
  // The wall behind the columns is washed with warm light.
  kit.panel(wall, left, right, landing, 5.9, 0.06, { surface: "rusticated", color: "#c9c3b6", kind: KIND.lit, lit: 0.16 });
  for (const offset of [-3.45, 3.45]) kit.window(wall, MID + offset, 2.8, 5.35, 1.4, { lit: 1 });
  kit.panel(wall, MID - 1.55, MID + 1.55, landing, 5.8, 0.1, { surface: "smooth", color: "#d6cfbe", kind: KIND.lit, lit: 0.55 });
  kit.window(wall, MID, landing, 4.7, 2.1, { lit: 0.85, surround: null, opening: "portal" });
  kit.panel(wall, MID - 1.05, MID + 1.05, 4.85, 5.55, 0.2, LAMP);

  const platform = rect(left, right, CENTRE_FRONT, PORTICO_FRONT);
  kit.prism(platform, "ground", landing, STEP);
  kit.floor(platform, landing);
  // Stone side walls, high enough that nobody steps off the landing or into its side.
  for (const [a, b] of [[left - 0.6, left], [right, right + 0.6]] as const) {
    kit.mass(rect(a, b, CENTRE_FRONT, PORTICO_FRONT), landing + MIN_BARRIER + 0.05, BASE, TRIM);
  }
  for (const offset of [-4.75, -1.75, 1.75, 4.75]) {
    kit.column(MID + offset, PORTICO_FRONT - 0.32, 0.46, landing, 5.9, COLUMN, 12, 0.2);
    kit.solid(ngon(MID + offset, PORTICO_FRONT - 0.32, 0.46, 8), landing, 5.9);
  }
  const top = rect(left - 0.05, right + 0.05, CENTRE_FRONT, PORTICO_FRONT + 0.15);
  kit.prism(top, 5.9, 7.55, { surface: "smooth", color: "#bfbbb0", kind: KIND.lit, lit: 0.1 }, null,
    { surface: "smooth", color: "#cfc6b0", kind: KIND.lit, lit: 0.8 });
  const beam = frontWall(PORTICO_FRONT + 0.15);
  kit.slab(beam, left - 0.1, right + 0.1, 6.55, 6.75, 0.14, TRIM);
  for (let s = left + 0.3; s < right; s += 1.2) kit.slab(beam, s - 0.19, s + 0.19, 6.75, 7.55, 0.1, { ...TRIM, color: "#9c998f" });
  kit.box(left - 0.4, right + 0.4, CENTRE_FRONT, PORTICO_FRONT + 0.55, 7.55, 8.1, TRIM);
  kit.solid(rect(left - 0.4, right + 0.4, CENTRE_FRONT, PORTICO_FRONT + 0.55), 5.9, 8.1);

  const foot = PORTICO_FRONT + 3.6;
  kit.stairs(MID - 4.35, MID + 4.35, PORTICO_FRONT, foot, 0, landing, 12, STEP);
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [MID - 6.35, MID - 4.35] : [MID + 4.35, MID + 6.35];
    const cheek = rect(a, b, PORTICO_FRONT, PORTICO_FRONT + 2.9);
    const wallTop = Math.max(2.15, kit.highestGround(cheek) + MIN_BARRIER);
    kit.mass(cheek, wallTop, BASE, TRIM);
    // A globe lamp on each cheek wall.
    const [ls, ld] = [(a + b) / 2, PORTICO_FRONT + 2.2];
    kit.prism(ngon(ls, ld, 0.09, 6), wallTop, 4.7, IRON);
    kit.prism(ngon(ls, ld, 0.34, 8), 4.7, 5.3, LAMP, LAMP, LAMP);
    kit.solid(ngon(ls, ld, 0.12, 6), wallTop, 4.7);
    kit.solid(ngon(ls, ld, 0.34, 8), 4.7, 5.3);
  }
}

/** Plain rows of windows on the sides and back, which no reference photograph shows well. */
function otherSides(kit: Kit): void {
  ARTS_PLAN.forEach((a, i) => {
    const b = ARTS_PLAN[(i + 1) % ARTS_PLAN.length]!;
    const wall = edgeWall(a, b);
    if (wall.out[1] > 0.9 || wall.length < 3) return;
    for (const u of bays(0.5, wall.length - 0.5, 4.2)) {
      windowAbove(kit, wall, u, GROUND, 1.4, 0.35);
      windowAbove(kit, wall, u, UPPER, 1.4, 0.3);
    }
  });
}

export const arts: Landmark = {
  name: "arts",
  replaces: ["way/21340756"],
  build(kit) {
    kit.frame("arts", ARTS_AXIS);
    kit.datum = kit.ground([MID, PORTICO_FRONT + 3.6]);

    const plan = [...ARTS_PLAN];
    const { belt, wing: eave } = ARTS_HEIGHT;
    kit.walls(plan, "ground", belt, BASE);
    kit.walls(plan, belt, eave, WALL);
    kit.cap(plan, eave, DECK);
    kit.solid(plan, "ground", eave);
    // Belt course and parapet cornice around the whole outline.
    plan.forEach((a, i) => {
      const edge = edgeWall(a, plan[(i + 1) % plan.length]!);
      kit.slab(edge, 0, edge.length, belt - 0.2, belt + 0.18, 0.2, TRIM);
      kit.slab(edge, 0, edge.length, eave - 0.85, eave - 0.45, 0.36, TRIM);
      kit.slab(edge, 0, edge.length, eave - 0.05, eave + 0.14, 0.16, TRIM, -0.35);
      // A second string course over the upper windows, and a row of teeth under the cornice.
      kit.slab(edge, 0, edge.length, 11.55, 11.8, 0.14, TRIM);
      if (edge.length > 3) dentils(kit, edge, 0.2, edge.length - 0.2, eave - 1.25, TRIM, 0.6, 0.35, 0.3);
    });
    outlineQuoins(kit, plan, 1.8, eave - 1.3, TRIM, 6);

    wing(kit, 1.8, 23.5, WEST_WING_FRONT, 23.7, -1);
    wing(kit, 49.6, 70.8, EAST_WING_FRONT, 49.4, 1);
    pavilion(kit, -14.2, 1.6, WEST_FRONT);
    pavilion(kit, 71, 87.4, EAST_FRONT);
    centre(kit);
    cupola(kit);
    portico(kit);
    otherSides(kit);
  },
};
