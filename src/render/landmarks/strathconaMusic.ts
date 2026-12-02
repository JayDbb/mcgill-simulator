/**
 * The Strathcona Music Building (way/80263147; the old Royal Victoria College), modelled by hand:
 * rough grey rock-faced stone, a front of a crenellated four-arch arcade with two doors and
 * a broad flight of steps between a tall gabled east wing and a lower west wing, a gabled
 * central block with two chimneys and orange arched windows, little pointed dormers, and steep
 * slate roofs.
 *
 * Verified from the pack: the outline, the height (23.1 m) and the plan. The outline is rotated
 * about 10 degrees from the frame of the other Sherbrooke landmarks, so this one has its own axis
 * (0.913, 0.408), fitted to the long walls; then its front is a plane of constant d. The arcade
 * is the ragged mapped front between s 21 and 48. Approximated from one reference photograph
 * (assets/README.md, kept local only): the arcade's rhythm (two arches, two doors, two arches),
 * the red banners (plain red, no lettering), the gables and chimneys, the storey heights, the
 * roof pitches and the stair width. The photograph's temporary white pillar and fencing are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { frontWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { dentils, outlineQuoins } from "./ornament.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { framed, headed } from "./thrift.ts";

export const MUSIC_AXIS: P2 = [0.913, 0.408];
export const MUSIC_HEIGHT = { deck: 6.4, eave: 15.6, ridge: 23.1 } as const;
/** The arcade's front planes, the recessed upper front, the east wing's front, and the middle of the arcade. */
const ARCADE = -253.25;
const ARCADE_WEST = -255.3;
const UPPER = -258;
const WING = -240.3;
const MID = 35;
const FLOOR = 1.9;

// Review 9: the photograph's stone is paler and patchier than the first model; lifted and mottled as arts.ts does.
const WALL: Paint = { ...stone("limestone", "#e4e0d8", 1.2, 1.3), mottle: 0.45 };
const BASE: Paint = { ...stone("rusticated", "#ddd8cc", 1.2, 1.25), mottle: 0.3 };
const TRIM: Paint = stone("smooth", "#d9d5cb", 1, 1.2);
const SHADE: Paint = { surface: "smooth", color: "#2d2a27", kind: KIND.bare };
const SLATE: Paint = { surface: "slate", color: "#aab0c4" };
const BANNER: Paint = { surface: "smooth", color: "#c2252c", kind: KIND.bare };
const STEP: Paint = { surface: "smooth", color: "#a9a49a" };
const DECK: Paint = { surface: "flat" };
const GREEN = "#7a9c86";
const ORANGE = "#b9602c";

/** Windows along one wall: a plain row, with an arched orange-framed window in some bays. */
function facade(kit: Kit, wall: Wall, length: number, ground: boolean): void {
  const { deck, eave } = MUSIC_HEIGHT;
  const rear = wall.out[1] < -0.5;
  const count = Math.max(1, Math.floor(length / 3.4));
  const width = length / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    if (ground) {
      framed(kit, wall, u, 1.5, 4.6, 1.5, TRIM, { lit: 0.4, frame: GREEN });
      continue;
    }
    framed(kit, wall, u, 7.7, 10.4, 1.35, TRIM, { lit: 0.4, frame: GREEN });
    // The north walls face the back lane and the hill: plain rectangular windows, no arched heads or dentils.
    if (rear) framed(kit, wall, u, 11.5, 14.1, 1.35, TRIM, { lit: 0.4, frame: GREEN });
    else if (i % 2) headed(kit, wall, u, 11.4, 13.3, 1.2, TRIM, { lit: 0.5, frame: ORANGE });
    else framed(kit, wall, u, 11.5, 14.1, 1.35, TRIM, { lit: 0.4, frame: GREEN });
  }
  if (ground) return;
  kit.slab(wall, 0, length, deck, deck + 0.3, 0.25, TRIM);
  kit.slab(wall, 0, length, 10.9, 11.1, 0.1, TRIM);
  kit.slab(wall, 0, length, eave - 0.5, eave + 0.2, 0.5, TRIM);
  if (length > 4 && !rear) dentils(kit, wall, 0.3, length - 0.3, eave - 0.9, TRIM, 1, 0.3, 0.35);
}

/** The arcade: crenellated parapet, four arches with red banners, two doors, and the steps up to them. */
function arcade(kit: Kit): void {
  const west = frontWall(ARCADE_WEST);
  const east = frontWall(ARCADE);
  const { deck } = MUSIC_HEIGHT;
  // Arches: two at each end, with piers between them.
  for (const [wall, u] of [[west, 24.4], [west, 28.7], [east, 41.4], [east, 45.4]] as const) {
    const spring = 3.8;
    kit.panel(wall, u - 1.6, u + 1.6, FLOOR, spring, 0.12, SHADE);
    kit.halfDisc(wall, u, spring, 1.98, 0.1, TRIM);
    kit.halfDisc(wall, u, spring, 1.6, 0.14, SHADE);
    kit.panel(wall, u - 0.55, u + 0.55, FLOOR - 0.6, spring + 1.1, 0.45, BANNER);
  }
  // The doors, in dark recesses.
  for (const u of [32.7, 37.3]) {
    kit.panel(east, u - 1.3, u + 1.3, FLOOR, 4.4, 0.1, TRIM);
    opening(kit, east, u, FLOOR, 4.2, 1.9, { opening: "portal", lit: 0.9, surround: null });
  }
  for (const [wall, u0, u1] of [[west, 21.5, 32.3], [east, 32.3, 48.3]] as const) {
    kit.slab(wall, u0, u1, FLOOR - 0.3, FLOOR + 0.2, 0.18, TRIM);
    kit.slab(wall, u0, u1, 5.85, deck - 0.2, 0.3, TRIM);
    // Merlons along the parapet.
    kit.slab(wall, u0, u1, deck - 0.2, deck + 0.7, 0.45, WALL);
    for (let u = u0 + 0.2; u + 0.9 < u1; u += 1.7) kit.slab(wall, u, u + 0.9, deck + 0.7, deck + 1.6, 0.45, WALL);
  }
  // The broad steps, and low stone cheeks beside them.
  kit.stairs(MID - 4.2, MID + 4.2, ARCADE - 0.1, -245.5, 0, FLOOR, 8, STEP);
  for (const side of [-1, 1]) kit.box(MID + side * 4.5 - 0.4, MID + side * 4.5 + 0.4, -251, -245.5, "ground", FLOOR + 0.9, WALL);
}

/** A gabled end or front: the pediment, a ring of dentils under it and arched attic windows. */
function gable(kit: Kit, wall: Wall, u0: number, u1: number, rise: number, windows: readonly number[]): void {
  const { eave } = MUSIC_HEIGHT;
  kit.pediment(wall, u0 - 0.2, u1 + 0.2, eave, rise, 0.05, WALL, TRIM, 0.35);
  for (const u of windows) headed(kit, wall, u, eave + 1.8, eave + 3.6, 1.2, TRIM, { lit: 0.5, frame: ORANGE });
}

/** A three-sided oriel bay on a corbelled base, standing out from the recessed upper front (photograph: four across). */
function oriel(kit: Kit, s: number): void {
  const [y0, y1] = [8.3, 13.2];
  const out = UPPER + 0.9;
  kit.box(s - 1.75, s + 1.75, UPPER, out, y0, y1, WALL, TRIM);
  // The corbel: a block under the bay.
  kit.box(s - 0.9, s + 0.9, UPPER, UPPER + 0.55, y0 - 0.7, y0, TRIM, null);
  const wall = frontWall(out + 0.01);
  // Stone bands round the bay's foot and head, so the bay reads against the wall, then three windows.
  kit.panel(wall, s - 1.85, s + 1.85, y0, y0 + 0.5, 0.1, TRIM);
  kit.panel(wall, s - 1.85, s + 1.85, y1 - 0.4, y1 + 0.1, 0.1, TRIM);
  for (const du of [-1.15, 0, 1.15]) kit.window(wall, s + du, y0 + 0.9, y1 - 0.6, 0.8, { lit: 0.4, surround: null, frame: GREEN });
}

function dormer(kit: Kit, s: number, d: number, front: number): void {
  const { eave } = MUSIC_HEIGHT;
  kit.box(s - 0.9, s + 0.9, d, front, eave + 0.1, eave + 2.3, WALL, null);
  kit.gableRoof(s - 1.05, s + 1.05, d, front + 0.15, eave + 2.3, 2.4, SLATE, WALL);
  headed(kit, frontWall(front + 0.01), s, eave + 0.4, eave + 1.5, 1, TRIM, { lit: 0.5, frame: ORANGE });
}

function roofs(kit: Kit): void {
  const { eave, ridge } = MUSIC_HEIGHT;
  const y = eave + 0.1;
  // The east wing, with its tall gabled front; the west wing; the lower block between; the back.
  kit.gableRoof(48.6, 72.4, -298.5, WING - 0.1, y, ridge - eave - 0.5, SLATE, WALL);
  kit.hipRoof(15.7, 31, -295, -259.4, y, ridge - eave - 1.4, SLATE);
  kit.hipRoof(31, 48.6, -280.4, -258.2, y, ridge - eave - 3.4, SLATE);
  kit.hipRoof(3.6, 70, -314.8, -305.2, y, 4.4, SLATE);
  kit.hipRoof(8.8, 18.5, -326.3, -315.2, y, 4.4, SLATE);
  // The central gable, with a chimney each side and a finial.
  kit.gableRoof(29.2, 40.8, -280, UPPER + 0.4, y, ridge - eave, SLATE, null);
  gable(kit, frontWall(UPPER + 0.4), 29.2, 40.8, ridge - eave, [33.1, 35, 36.9]);
  for (const s of [27.7, 42.2]) {
    kit.prism([[s - 0.8, -265.5], [s + 0.8, -265.5], [s + 0.8, -263.5], [s - 0.8, -263.5]], eave, ridge + 3.6, WALL, TRIM);
  }
  kit.box(MID - 0.4, MID + 0.4, UPPER - 0.2, UPPER + 0.5, ridge + 0.6, ridge + 2, TRIM);
  // Little pointed dormers either side of the gable, and on the wings' fronts.
  for (const s of [24.7, 45.5]) dormer(kit, s, UPPER - 2.2, UPPER + 0.4);
  for (const s of [26.2, 31.8, 37.2, 42.7]) oriel(kit, s);
  // The east wing's gable: arched attic windows and a finial at each corner.
  gable(kit, frontWall(WING), 48.8, 72.2, ridge - eave - 0.5, [53.5, 56.5, 60.2, 63.9, 67.6]);
  for (const s of [48.5, 72.5]) kit.box(s - 0.5, s + 0.5, WING - 0.9, WING + 0.4, eave, eave + 1.5, TRIM);
  // Crow steps up both rakes of the big end gable (photograph: stepped, stone-capped edges).
  const rise = ridge - eave - 0.5;
  for (const side of [-1, 1]) {
    for (let k = 1; k <= 5; k++) {
      const u = 60 + side * (11.6 - k * 2.1);
      kit.box(u - 0.75, u + 0.75, WING - 0.55, WING + 0.3, eave + (rise * (6 - k)) / 6 - 0.55 + 0.2, eave + (rise * (6 - k)) / 6 + 0.35, TRIM, TRIM);
    }
  }
  kit.box(60 - 0.4, 60 + 0.4, WING - 0.6, WING + 0.2, ridge + 0.1, ridge + 1.6, TRIM);
}

export const strathconaMusic: Landmark = {
  name: "strathcona-music",
  replaces: ["way/80263147"],
  build(kit) {
    kit.frame("strathcona-music", MUSIC_AXIS);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/80263147")!);
    kit.datum = kit.ground([MID, -247]);
    const { deck, eave } = MUSIC_HEIGHT;
    // Above the arcade the front stands back, so the arcade gets a flat, crenellated roof.
    const inBand = ([s, d]: P2): boolean => s > 21 && s < 48.6 && d < -253 && d > -255.6;
    const first = outline.findIndex((p, i) => inBand(p) && !inBand(outline[(i + outline.length - 1) % outline.length]!));
    const rotated = [...outline.slice(first), ...outline.slice(0, first)];
    const band = rotated.filter(inBand);
    const upper: P2[] = [
      [band[0]![0], UPPER], [band.at(-1)![0], UPPER], ...rotated.filter((p) => !inBand(p)),
    ];
    kit.walls(outline, "ground", deck, BASE);
    kit.cap(outline, deck, DECK);
    kit.solid(outline, "ground", deck);
    kit.solid(upper, "ground", eave);
    kit.walls(upper, deck, eave, WALL);
    kit.cap(upper, eave, DECK);
    eachWall(outline, (wall) => {
      const front = wall.out[1] > 0.9 && wall.origin[1] < -253 && wall.origin[1] > -255.6 && wall.origin[0] > 21 && wall.origin[0] < 48.6;
      if (wall.length >= 3 && !front) facade(kit, wall, wall.length, true);
    });
    eachWall(upper, (wall) => {
      if (wall.length >= 3) facade(kit, wall, wall.length, false);
    });
    outlineQuoins(kit, upper, deck, eave - 0.5, TRIM, 5);
    arcade(kit);
    roofs(kit);
  },
};
