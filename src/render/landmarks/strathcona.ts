/**
 * The Strathcona Anatomy and Dentistry Building (FEAT-201.4), modelled by hand: grey
 * stone in a collegiate Gothic manner, narrow windows in threes between stone mullions,
 * buttresses, a notched parapet, steep slate roofs and a broad flat arch over the doors
 * under a dark moulding that steps up round it.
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
import { carvedPanel, cornerTurret, dentils, outlineQuoins } from "./ornament.ts";
import { stone } from "./weather.ts";

export const STRATHCONA_HEIGHT = { eave: 15.6, parapet: 16.9, ridge: 22 } as const;
/** The door's plane and its middle along d. */
const FRONT = -494.75;
const DOOR = -140.5;

const WALL: Paint = stone("greystone", "#d3d6d8");
const PLINTH: Paint = { surface: "rusticated", color: "#a9adaf" };
const TRIM: Paint = { surface: "smooth", color: "#bfc0bc" };
const DARK: Paint = { surface: "smooth", color: "#3b3834", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#77766f", kind: KIND.bare };
const SLATE: Paint = { surface: "slate", color: "#c8ccd8" };
const DECK: Paint = { surface: "flat" };
const FRAME = "#46423c";

function facade(kit: Kit, wall: Wall, length: number, skip: (u: number) => boolean): void {
  const count = Math.max(1, Math.floor(length / 4.4));
  const width = length / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    if (skip(u)) continue;
    for (const [y0, y1] of [[1.2, 3.8], [5.2, 8.2], [9.4, 12], [13, 14.9]] as const) {
      let drawn = false;
      for (const du of [-0.92, 0, 0.92]) {
        if (du && width < 3) continue;
        drawn = opening(kit, wall, u + du, y0, y1, 0.66, { lit: 0.35, frame: FRAME }) || drawn;
      }
      if (!drawn) continue;
      const reach = width < 3 ? 0.55 : 1.5;
      kit.slab(wall, u - reach, u + reach, y1, y1 + 0.26, 0.26, TRIM);
      kit.slab(wall, u - reach, u + reach, y0 - 0.22, y0, 0.24, TRIM);
    }
  }
  // Stepped buttresses between the groups.
  for (let i = 0; i <= count; i++) {
    const u = Math.min(length - 0.4, Math.max(0.4, i * width));
    if (skip(u)) continue;
    const foot = Math.min(groundAt(kit, wall, u), 4) - 0.4;
    for (const [y0, y1, depth] of [[foot, 5, 0.6], [5, 10, 0.42], [10, STRATHCONA_HEIGHT.parapet + 0.5, 0.25]] as const) {
      if (y1 > y0) kit.slab(wall, u - 0.36, u + 0.36, y0, y1, depth, WALL);
      if (y1 > y0) kit.slab(wall, u - 0.42, u + 0.42, y1, y1 + 0.2, depth + 0.06, TRIM);
    }
  }
  // Notches along the parapet.
  for (let u = 0.4; u < length - 0.9; u += 1.7) {
    kit.slab(wall, u, u + 0.9, STRATHCONA_HEIGHT.parapet, STRATHCONA_HEIGHT.parapet + 0.7, 0.12, TRIM, -0.3);
  }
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
  kit.pediment(wall, DOOR - 5.2, DOOR + 5.2, STRATHCONA_HEIGHT.parapet, 4.4, 0.1, WALL, TRIM, 0.35);
  // A carved panel with a shield in the gable, no lettering.
  carvedPanel(kit, wall, DOOR, STRATHCONA_HEIGHT.parapet + 0.6, STRATHCONA_HEIGHT.parapet + 2.9, 3, TRIM, true);
  // A stone turret on a corbel to each side of the doorway, running up past the parapet.
  for (const side of [-1, 1]) {
    const [s, d] = onWall(wall, DOOR + side * 6.6, 0.7);
    cornerTurret(kit, [s, d], 0.9, 6.4, STRATHCONA_HEIGHT.parapet + 1.2, WALL, SLATE, TRIM, STRATHCONA_HEIGHT.parapet + 5.2, 8);
  }
}

export const strathcona: Landmark = {
  name: "strathcona",
  replaces: ["way/21341172"],
  build(kit) {
    kit.frame("strathcona", [0.819, 0.574]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/21341172")!);
    kit.datum = kit.ground([FRONT + 1, DOOR]);
    const { eave, parapet, ridge } = STRATHCONA_HEIGHT;
    kit.walls(outline, "ground", parapet, WALL);
    kit.cap(outline, eave, DECK);
    kit.solid(outline, "ground", eave);
    eachWall(outline, (wall) => {
      kit.slab(wall, 0, wall.length, parapet - 0.25, parapet + 0.15, 0.3, TRIM);
      if (wall.length < 2.6) return;
      // A rusticated base, a string course above each storey and a corbel table under the parapet.
      kit.slab(wall, 0, wall.length, Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, wall.length)) - 0.4, 2.4, 0.2, PLINTH);
      kit.slab(wall, 0, wall.length, 2.4, 2.65, 0.28, TRIM);
      for (const y of [4.55, 8.75, 12.45]) kit.slab(wall, 0, wall.length, y, y + 0.28, 0.2, TRIM);
      if (wall.length > 4) dentils(kit, wall, 0.3, wall.length - 0.3, parapet - 1.2, TRIM, 0.9, 0.45, 0.32);
      facade(kit, wall, wall.length, (u) =>
        wall.out[0] > 0.9 && wall.origin[0] > -496 && Math.abs(wall.origin[1] + wall.along[1] * u - DOOR) < 6.4);
    });
    outlineQuoins(kit, outline, 2.65, parapet - 0.4, TRIM, 6);
    entrance(kit);
    for (const [s0, s1, d0, d1] of [
      [-509.5, -496, -157.5, -102], [-529, -509.5, -113.8, -102], [-546, -496, -181, -169.5],
      [-542, -517.5, -151, -132], [-509.5, -503, -167.5, -157.5],
    ] as const) kit.hipRoof(s0, s1, d0, d1, eave + 0.1, ridge - eave, SLATE);
  },
};
