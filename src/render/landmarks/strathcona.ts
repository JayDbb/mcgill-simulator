/**
 * The Strathcona Anatomy and Dentistry Building (FEAT-201.4), modelled by hand: grey-brown
 * stone, tall steel windows in threes between stone mullions over three storeys, stepped
 * buttresses, a flat roof behind a parapet edged with green copper and shallow segmental
 * gables over the long walls (from the roofline photograph in assets/README.md, local only;
 * no spires, no pointed gable), and a broad flat arch over the doors under a dark moulding
 * that steps up round it.
 *
 * Plan: the OSM outline of way/21341172. The only openly licensed photograph found shows
 * the doorway (docs/provenance/landmark-references.json): everything else, including
 * which side the door is on, is a guess in the same manner. The arms over the door,
 * carved beasts and signs are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { onWall, sideWall, type At, type Kit, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";
import { stone } from "./weather.ts";

export const STRATHCONA_HEIGHT = { eave: 17.4, parapet: 18.6, ridge: 21.6 } as const;
/** The door's plane and its middle along d. */
const FRONT = -494.75;
const DOOR = -140.5;

const WALL: Paint = { ...stone("smooth", "#8e8c85", 1.3, 1.1), mottle: 0.5 };
const PLINTH: Paint = { surface: "rusticated", color: "#a89f8d" };
const TRIM: Paint = { surface: "smooth", color: "#a3a097" };
const DARK: Paint = { surface: "smooth", color: "#3b3834", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#77766f", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
/** Green copper edging the parapet and the arched gables, bare so it stays verdigris under snow. */
const COPPER: Paint = { surface: "copper", color: "#86c2a6", kind: KIND.bare };
const FRAME = "#6b716b";
const BAR: Paint = { surface: "smooth", color: "#454c48", kind: KIND.bare };

/**
 * Steel glazing bars over a bay of tall lights: three transoms across the bay (4 rows of panes) and, on the tall
 * rows, a thin vertical bar up the middle light (3 columns x 4 rows read from the road; flat quads only).
 */
function mullions(kit: Kit, wall: Wall, u: number, y0: number, y1: number, lights: number, tall: boolean): void {
  const reach = lights === 3 ? 1.4 : 0.4;
  for (let k = 1; k < 4; k++) {
    const y = y0 + ((y1 - y0) * k) / 4;
    kit.panel(wall, u - reach, u + reach, y - 0.035, y + 0.035, 0.17, BAR);
  }
  if (!tall) return;
  kit.panel(wall, u - 0.03, u + 0.03, y0, y1, 0.17, BAR);
}

/** A raised corner pier with a plain carved arched panel under a copper hood (no arms or lettering). */
function cornerPier(kit: Kit, wall: Wall, end: number, dir: 1 | -1): void {
  const { parapet } = STRATHCONA_HEIGHT;
  const [a, b] = dir > 0 ? [end - 3.4, end] : [end, end + 3.4];
  const mid = (a + b) / 2;
  const top = parapet + 3;
  kit.slab(wall, a, b, parapet, top, 0.5, WALL);
  kit.slab(wall, a - 0.1, b + 0.1, top, top + 0.3, 0.6, COPPER);
  kit.halfDisc(wall, mid, parapet + 1.4, 1.4, 0.56, COPPER);
  kit.halfDisc(wall, mid, parapet + 1.4, 1.1, 0.6, WALL);
  kit.panel(wall, mid - 0.7, mid + 0.7, parapet - 0.9, parapet + 1.4, 0.58, DARK);
  kit.halfDisc(wall, mid, parapet + 1.4, 0.7, 0.62, DARK);
}

function facade(kit: Kit, wall: Wall, length: number, skip: (u: number) => boolean): void {
  const count = Math.max(1, Math.floor(length / 4.4));
  const width = length / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    if (skip(u)) continue;
    for (const [y0, y1] of [[1.2, 3.8], [5, 9.4], [10.3, 14.7], [15.5, 17]] as const) {
      let drawn = false;
      for (const du of [-1.0, 0, 1.0]) {
        if (du && width < 3) continue;
        drawn = opening(kit, wall, u + du, y0, y1, 0.8, { lit: 0.2, frame: FRAME }) || drawn;
      }
      if (!drawn) continue;
      mullions(kit, wall, u, y0, y1, width < 3 ? 1 : 3, y1 - y0 > 3);
      const reach = width < 3 ? 0.55 : 1.5;
      kit.panel(wall, u - reach, u + reach, y0 - 0.22, y0, 0.2, TRIM);
    }
  }
  // Stepped buttresses between the groups.
  for (let i = 0; i <= count; i++) {
    const u = Math.min(length - 0.4, Math.max(0.4, i * width));
    if (skip(u)) continue;
    const foot = Math.min(groundAt(kit, wall, u), 4) - 0.4;
    for (const [y0, y1, depth] of [[foot, 5, 0.6], [5, 11, 0.42], [11, STRATHCONA_HEIGHT.parapet + 0.5, 0.25]] as const) {
      if (y1 > y0) kit.slab(wall, u - 0.36, u + 0.36, y0, y1, depth, WALL);
      if (y1 > y0) kit.panel(wall, u - 0.42, u + 0.42, y1, y1 + 0.2, depth + 0.05, TRIM);
    }
  }
  // A green copper cap along the parapet, and a shallow arched gable over the middle of a long wall.
  const { parapet } = STRATHCONA_HEIGHT;
  kit.slab(wall, 0, length, parapet + 0.1, parapet + 0.45, 0.4, COPPER);
  if (length > 9) {
    // Raised end piers capped in copper, as at the corners in the photograph.
    for (const [u0, u1] of [[0, 1.3], [length - 1.3, length]] as const) {
      kit.slab(wall, u0, u1, parapet, parapet + 1.2, 0.45, WALL);
      kit.slab(wall, u0 - 0.05, u1 + 0.05, parapet + 1.2, parapet + 1.45, 0.55, COPPER);
    }
  }
  if (length > 9 && wall.out[0] > 0.6 && !skip(length - 2)) cornerPier(kit, wall, length - 0.2, 1);
  if (length > 9 && !skip(length / 2)) arcGable(kit, wall, length / 2, Math.min(4.2, length / 3.5));
}

/** A shallow segmental gable over a bay, rimmed in copper, rising from the parapet cap. */
function arcGable(kit: Kit, wall: Wall, mid: number, half: number): void {
  const base = STRATHCONA_HEIGHT.parapet + 0.45;
  const rise = Math.min(1.5, half * 0.3);
  const curve = (grow: number, out: number, paint: Paint): void => {
    const n = 8;
    const pt = (i: number): At => {
      const t = (2 * i) / n - 1;
      const [s, d] = onWall(wall, mid + t * (half + grow), out);
      return [s, base + (rise + grow) * (1 - t * t), d];
    };
    const [cs, cd] = onWall(wall, mid, out);
    for (let i = 0; i < n; i++) kit.triangle([[cs, base, cd], pt(i), pt(i + 1)], [wall.out[0], 0, wall.out[1]], paint);
  };
  curve(0.3, 0.12, COPPER);
  curve(0, 0.17, WALL);
  kit.window(wall, mid, base + 0.3, base + rise * 0.8, 0.5, { lit: 0.3, surround: null, frame: FRAME });
}

/** The wide, low arch over a recessed wall with the doors and a small window on each side. */
function entrance(kit: Kit): void {
  const wall = sideWall(FRONT, 1);
  const at = (u: number, y: number, out: number): At => [FRONT + out, y, u];
  const [half, spring, rise] = [4.6, 4.3, 2.1];
  kit.panel(wall, DOOR - half, DOOR + half, 0.3, spring, 0.07, SHADE);
  const curve = (i: number, grow: number): readonly [number, number] => {
    const a = (i / 12) * Math.PI;
    return [DOOR + Math.cos(a) * (half + grow), spring + Math.sin(a) * (rise + grow)];
  };
  for (let i = 0; i < 12; i++) {
    const [u0, y0] = curve(i, 0);
    const [u1, y1] = curve(i + 1, 0);
    const [u2, y2] = curve(i + 1, 0.75);
    const [u3, y3] = curve(i, 0.75);
    kit.triangle([at(DOOR, spring, 0.07), at(u0, y0, 0.07), at(u1, y1, 0.07)], [1, 0, 0], SHADE);
    kit.quad([at(u0, y0, 0.3), at(u1, y1, 0.3), at(u2, y2, 0.3), at(u3, y3, 0.3)], [1, 0, 0], TRIM);
  }
  for (const side of [-1, 1]) kit.slab(wall, DOOR + side * 4.98 - 0.45, DOOR + side * 4.98 + 0.45, 0, spring, 0.4, TRIM);
  kit.window(wall, DOOR, 0.9, 4.4, 2.4, { lit: 0.9, surround: null, opening: "portal" });
  kit.halfDisc(wall, DOOR, 4.4, 1.2, 0.16, DARK);
  for (const du of [-2.9, 2.9]) kit.window(wall, DOOR + du, 2, 4, 0.8, { lit: 0.6, surround: null, frame: FRAME });
  // The dark moulding steps up over the middle.
  for (const [u0, u1, y] of [[-6.6, -3, 7.2], [-3, 3, 8.1], [3, 6.6, 7.2]] as const) {
    kit.slab(wall, DOOR + u0, DOOR + u1, y, y + 0.35, 0.45, DARK);
  }
  for (const u of [-3, 3]) kit.slab(wall, DOOR + u - 0.18, DOOR + u + 0.18, 7.2, 8.45, 0.45, DARK);
  for (const du of [-1.2, 0, 1.2]) kit.window(wall, DOOR + du, 9.4, 12.6, 0.8, { lit: 0.65, surround: null, frame: FRAME });
  // A shallow copper-rimmed gable over the doors in place of any pointed one.
  kit.slab(wall, DOOR - 5.2, DOOR + 5.2, STRATHCONA_HEIGHT.parapet, STRATHCONA_HEIGHT.parapet + 0.5, 0.3, WALL);
  arcGable(kit, wall, DOOR, 5.2);
}

export const strathcona: Landmark = {
  name: "strathcona",
  replaces: ["way/21341172"],
  build(kit) {
    kit.frame("strathcona", [0.819, 0.574]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/21341172")!);
    kit.datum = kit.ground([FRONT + 1, DOOR]);
    const { eave, parapet, ridge } = STRATHCONA_HEIGHT;
    kit.walls(outline, "ground", parapet + 0.1, WALL);
    kit.cap(outline, eave, DECK);
    kit.solid(outline, "ground", eave);
    eachWall(outline, (wall) => {
      kit.slab(wall, 0, wall.length, parapet - 0.25, parapet + 0.15, 0.3, TRIM);
      if (wall.length < 2.6) return;
      // A rusticated base, a string course above each storey and a corbel table under the parapet.
      kit.slab(wall, 0, wall.length, Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, wall.length)) - 0.4, 2.4, 0.2, PLINTH);
      kit.slab(wall, 0, wall.length, 2.4, 2.65, 0.28, TRIM);
      for (const y of [4.55, 9.85, 15.15]) kit.slab(wall, 0, wall.length, y, y + 0.28, 0.2, TRIM);
      if (wall.length > 4) dentils(kit, wall, 0.3, wall.length - 0.3, parapet - 1.2, TRIM, 1.3, 0.45, 0.32);
      facade(kit, wall, wall.length, (u) =>
        wall.out[0] > 0.9 && wall.origin[0] > -496 && Math.abs(wall.origin[1] + wall.along[1] * u - DOOR) < 6.4);
    });
    outlineQuoins(kit, outline, 2.65, parapet - 0.4, TRIM, 6);
    entrance(kit);
    // A flat roof behind the parapet, with a plant room on it, as in the photograph of the roofline.
    kit.box(-540, -523, -176, -158, eave, ridge, WALL, DECK);
  },
};
