/**
 * The McGill Sports Complex (OSM way/28994383, 475 Avenue des Pins Ouest), whose south end is the
 * Sir Arthur Currie Memorial Gymnasium and Armoury: dark red brick, a stone-framed entrance under the
 * inscription, a windowed tower block over it, ivy on the wing to the north, bike racks beside the
 * doors. Behind it the taller brick hall, the lower athletics block and the big oval hall at the north
 * end close the east side of Percival Molson Stadium.
 *
 * Verified from the pack: the outline (cut here into four parts at lines of the stadium's grid) and
 * the facts that its west wall backs the east stand and its south end is Currie, from the Street View
 * camera position in the reference index (45.5096, -73.5793), which stands in front of the entrance.
 * Estimated from the local reference photo and the aerial (assets/README.md; not stored, not a texture): every height, the window rhythm, the tower, the
 * ivy and rack positions, and which part of the outline is Currie. The lettering is drawn as tiny
 * blocks, not as letters. Signs, the air-conditioning units and the lower-right bench are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { LEAF_KIND, leafPaint } from "../facades/season.ts";
import { unit } from "../facades/hash.ts";
import { clipBox, clipHalf } from "./clip.ts";
import { MOLSON_AXIS, MOLSON_CENTRE } from "./athleticsFrame.ts";
import { edgeWall, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall } from "./stonework.ts";
import { brick, stone } from "./weather.ts";

export const CURRIE_HEIGHT = { wing: 13.6, tower: 17.8, hall: 20.6, athletics: 12.4, oval: 17.4 } as const;

const BRICK: Paint = brick("#9a5d4b");
const CONCRETE: Paint = stone("concrete", "#aaa69d", 0.8);
const ATHLETICS: Paint = brick("#b8785c");
const OVAL: Paint = brick("#a8715b");
const ROOF: Paint = { surface: "smooth", color: "#b4b8c0" };
const WHITE_ROOF: Paint = { surface: "smooth", color: "#8e939c" };
const STONE: Paint = { surface: "smooth", color: "#b5afa0" };
const DARK: Paint = { surface: "smooth", color: "#35302c", kind: KIND.bare };
const LETTER: Paint = { surface: "smooth", color: "#cfc8b8", kind: KIND.bare };
/** Ivy patches follow the season (facades/season.ts); `roll` gives each its own autumn hue and winter fate. */
const GREEN = (roll: number): Paint => leafPaint("#4a6f3a", LEAF_KIND.ivy, roll);
const IVY = (roll: number): Paint => leafPaint("#37552f", LEAF_KIND.ivy, roll);
const IRON: Paint = { surface: "smooth", color: "#22252b", kind: KIND.bare };
const FRAME = "#4a4741";

/** The edge of an outline whose middle is nearest `at`. */
function edgeNear(poly: readonly P2[], at: P2): Wall & { length: number } {
  let best = 0;
  let near = Infinity;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const d = Math.hypot((a[0] + b[0]) / 2 - at[0], (a[1] + b[1]) / 2 - at[1]);
    if (d < near) [best, near] = [i, d];
  });
  return edgeWall(poly[best]!, poly[(best + 1) % poly.length]!);
}

/** Windows along every wall of a part, in rows; edges on the cuts are inside the building and get none. */
function windowRows(kit: Kit, part: readonly P2[], cuts: readonly { axis: 0 | 1; value: number }[], rows: readonly (readonly [number, number])[],
  spacing: number, width: number, surround: string | null, lit: number, skip?: (a: P2, b: P2) => boolean): void {
  eachWall(part, (wall, i) => {
    const a = part[i]!;
    const b = part[(i + 1) % part.length]!;
    if (cuts.some(({ axis, value }) => Math.abs(a[axis] - value) < 1e-6 && Math.abs(b[axis] - value) < 1e-6)) return;
    if (wall.length < spacing * 0.8 || skip?.(a, b)) return;
    const count = Math.max(1, Math.floor((wall.length - 1) / spacing));
    const step = wall.length / count;
    for (let k = 0; k < count; k++) {
      const u = (k + 0.5) * step;
      for (const [y0, y1] of rows) {
        if (kit.ground(onWall(wall, u)) > y0 - 0.3) continue;
        kit.window(wall, u, y0, y1, width, { lit, surround, frame: FRAME });
      }
    }
  });
}

/** A band of dressed stone round the top of a part, as a coping. */
function coping(kit: Kit, part: readonly P2[], cuts: readonly { axis: 0 | 1; value: number }[], y: number, paint: Paint): void {
  eachWall(part, (wall, i) => {
    const a = part[i]!;
    const b = part[(i + 1) % part.length]!;
    if (cuts.some(({ axis, value }) => Math.abs(a[axis] - value) < 1e-6 && Math.abs(b[axis] - value) < 1e-6)) return;
    kit.slab(wall, 0, wall.length, y - 0.5, y + 0.15, 0.22, paint);
  });
}

/** Ivy over the lower storeys of the wing's long wall: irregular patches, thick at the foot and thinning upward. */
function ivy(kit: Kit, wall: Wall & { length: number }, seed: number): void {
  for (let u = 0.4; u < wall.length - 0.6; u += 0.7) {
    const roll = unit(seed, `ivy ${u.toFixed(1)}`);
    if (roll < 0.18) continue;
    const reach = 2.8 + roll * roll * 8.5;
    const base = kit.ground(onWall(wall, u));
    const width = 0.7 + unit(seed, `ivy w ${u.toFixed(1)}`) * 0.9;
    const right = Math.min(wall.length - 0.2, u + width);
    kit.panel(wall, u, right, base - 0.3, base + reach, 0.12, roll > 0.55 ? IVY(roll) : GREEN(roll));
    // Sprigs above the thick part, never quite reaching the top row.
    if (roll > 0.5) kit.panel(wall, u + width * 0.2, u + width * 0.7, base + reach - 0.2, base + reach + 0.9 + roll, 0.16, roll > 0.75 ? GREEN(roll * 3) : IVY(roll * 3));
  }
}

/** The inscription: two rows of small pale blocks of varied width on a dark stone panel. */
function inscription(kit: Kit, wall: Wall, u: number, y: number, seed: number): void {
  kit.panel(wall, u - 3.05, u + 3.05, y, y + 1.05, 0.2, STONE);
  kit.panel(wall, u - 2.85, u + 2.85, y + 0.1, y + 0.95, 0.24, DARK);
  const rows: [number, number, number][] = [[30, 0.5, 0.2], [24, 0.2, 0.16]];
  rows.forEach(([letters, top, high], r) => {
    const width = 5.4 / letters;
    for (let i = 0; i < letters; i++) {
      if (unit(seed, `gap ${r} ${i}`) < 0.1) continue;
      const w = width * (0.45 + unit(seed, `w ${r} ${i}`) * 0.4);
      const x = u - 2.7 + i * width;
      kit.panel(wall, x, x + w, y + top, y + top + 0.3 + high * 0.5, 0.28, LETTER);
    }
  });
}

/** The stone doorway: two heavy jambs, a deep lintel carrying the inscription, doors set back. */
function entrance(kit: Kit, wall: Wall & { length: number }, seed: number): void {
  const mid = wall.length / 2;
  for (const side of [-1, 1]) {
    kit.slab(wall, mid + side * 1.95 - 0.62, mid + side * 1.95 + 0.62, -0.4, 5.2, 0.5, STONE);
    kit.slab(wall, mid + side * 1.95 - 0.7, mid + side * 1.95 + 0.7, -0.4, 0.5, 0.58, STONE);
  }
  kit.slab(wall, mid - 3.05, mid + 3.05, 4.3, 5.2, 0.5, STONE);
  kit.slab(wall, mid - 3.3, mid + 3.3, 5.2, 5.5, 0.62, { surface: "smooth", color: "#7d9a86" });
  kit.panel(wall, mid - 1.4, mid + 1.4, 0, 4.3, 0.06, DARK);
  kit.window(wall, mid, 0.1, 3.9, 2.7, { lit: 0.7, surround: null, opening: "portal", frame: "#4a2f22" });
  inscription(kit, wall, mid, 5.55, seed);
  // Two pairs of windows in the tower above, as in the photo.
  for (const [y0, y1] of [[7.4, 10], [11.4, 14]] as const) {
    for (const du of [-1.35, 1.35]) kit.window(wall, mid + du, y0, y1, 1.2, { lit: 0.35, surround: "#aaa497", frame: FRAME });
  }
}

/** Inverted-U racks in a row along a wall, with a few bikes' worth of bars. */
function bikeRacks(kit: Kit, wall: Wall & { length: number }, u0: number, u1: number, out: number): void {
  for (let u = u0; u <= u1; u += 0.85) {
    const [s, d] = onWall(wall, u, out);
    const [s2, d2] = onWall(wall, u, out + 0.7);
    kit.box(Math.min(s, s2) - 0.03, Math.max(s, s2) + 0.03, Math.min(d, d2) - 0.03, Math.max(d, d2) + 0.03, "ground", 0.9, IRON);
  }
}

function tower(kit: Kit, wing: readonly P2[], cs: number, cd: number, seed: number): void {
  const part = clipBox(wing, cs + 60, cs + 130, cd + 28.1, cd + 36.3);
  kit.prism(part, CURRIE_HEIGHT.wing, CURRIE_HEIGHT.tower, BRICK, ROOF);
  kit.solid(part, "ground", CURRIE_HEIGHT.tower);
  const front = edgeNear(part, [cs + 107, cd + 32]);
  entrance(kit, front, seed);
  coping(kit, part, [{ axis: 1, value: cd + 28.1 }, { axis: 1, value: cd + 36.3 }], CURRIE_HEIGHT.tower, STONE);
  // Penthouse with three louvred openings, and the flagpole of the photo.
  const pent = clipBox(part, cs + 60, cs + 105.6, cd + 28.8, cd + 35.6);
  kit.prism(pent, CURRIE_HEIGHT.tower, CURRIE_HEIGHT.tower + 2.6, BRICK, ROOF);
  const vents = edgeNear(pent, [cs + 105.6, cd + 32]);
  for (const du of [-1.7, 0, 1.7]) kit.panel(vents, vents.length / 2 + du - 0.55, vents.length / 2 + du + 0.55, CURRIE_HEIGHT.tower + 0.7, CURRIE_HEIGHT.tower + 1.7, 0.08, DARK);
  const [ps, pd] = [cs + 101, cd + 32];
  kit.prism([[ps - 0.08, pd - 0.08], [ps + 0.08, pd - 0.08], [ps + 0.08, pd + 0.08], [ps - 0.08, pd + 0.08]], CURRIE_HEIGHT.tower + 2.6, CURRIE_HEIGHT.tower + 9.5, { surface: "smooth", color: "#9a9ea6", kind: KIND.bare });
  // Racks on the set-back wall to the south of the entrance.
  const south = edgeNear(wing, [cs + 102, cd + 39]);
  bikeRacks(kit, south, 0.8, south.length - 0.8, 0.9);
}

export const currie: Landmark = {
  name: "sports-complex",
  replaces: ["way/28994383"],
  build(kit) {
    kit.frame("sports-complex", MOLSON_AXIS);
    const [cs, cd] = kit.toFrame(MOLSON_CENTRE);
    kit.datum = kit.ground([cs + 104, cd + 32]);
    const seed = 0x5c0b;
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/28994383")!);
    const cuts = [{ axis: 1 as const, value: cd + 2 }, { axis: 1 as const, value: cd - 50 }, { axis: 0 as const, value: cs + 96 }];
    const south = clipHalf(outline, 1, cd + 2, "above");
    const wing = clipHalf(south, 0, cs + 96, "above");
    const hall = clipHalf(south, 0, cs + 96, "below");
    const athletics = clipHalf(clipHalf(outline, 1, cd + 2, "below"), 1, cd - 50, "above");
    const oval = clipHalf(outline, 1, cd - 50, "below");

    kit.mass(wing, CURRIE_HEIGHT.wing, BRICK, ROOF);
    kit.mass(hall, CURRIE_HEIGHT.hall, BRICK, ROOF);
    kit.mass(athletics, CURRIE_HEIGHT.athletics, ATHLETICS, ROOF);
    kit.mass(oval, CURRIE_HEIGHT.oval, OVAL, ROOF);

    // Currie: pairs of tall windows in three storeys, a stone belt under the top row, coping above.
    const atTower = (a: P2, b: P2): boolean => a[1] >= cd + 28 && b[1] >= cd + 28 && a[1] <= cd + 36.4 && b[1] <= cd + 36.4 && a[0] > cs + 100;
    windowRows(kit, wing, cuts, [[1.3, 3.8], [5.6, 8.1], [9.7, 12.2]], 4.1, 1.55, "#b7b0a0", 0.35, atTower);
    coping(kit, wing, cuts, CURRIE_HEIGHT.wing, STONE);
    eachWall(wing, (wall, i) => {
      const a = wing[i]!;
      const b = wing[(i + 1) % wing.length]!;
      if (cuts.some(({ axis, value }) => Math.abs(a[axis] - value) < 1e-6 && Math.abs(b[axis] - value) < 1e-6)) return;
      kit.slab(wall, 0, wall.length, 9.2, 9.5, 0.14, STONE);
    });
    ivy(kit, edgeNear(wing, [cs + 108, cd + 15]), seed);
    tower(kit, wing, cs, cd, seed);

    // The brick hall behind: narrow tall windows in two rows, and a plant house on the roof.
    windowRows(kit, hall, cuts, [[4.4, 8.4], [13.2, 17.2]], 3.3, 0.95, null, 0.25);
    coping(kit, hall, cuts, CURRIE_HEIGHT.hall, STONE);
    kit.box(cs + 74, cs + 84, cd + 20, cd + 32, CURRIE_HEIGHT.hall, CURRIE_HEIGHT.hall + 2.8, CONCRETE, ROOF);

    // Two storeys of window bays and a stone belt break up the long concrete-era wall.
    windowRows(kit, athletics, cuts, [[2.6, 5], [7, 9.4]], 4.4, 1.9, null, 0.2);
    eachWall(athletics, (wall, i) => {
      const a = athletics[i]!;
      const b = athletics[(i + 1) % athletics.length]!;
      if (cuts.some(({ axis, value }) => Math.abs(a[axis] - value) < 1e-6 && Math.abs(b[axis] - value) < 1e-6)) return;
      kit.slab(wall, 0, wall.length, 5.6, 5.9, 0.12, STONE);
    });
    coping(kit, athletics, cuts, CURRIE_HEIGHT.athletics, STONE);
    windowRows(kit, oval, cuts, [[5.2, 8.2]], 7.5, 1.4, null, 0.2);
    coping(kit, oval, cuts, CURRIE_HEIGHT.oval, STONE);

    // The oval hall's white roof, a low hip over the middle.
    kit.hipRoof(cs + 66, cs + 112, cd - 100, cd - 63, CURRIE_HEIGHT.oval, 3.4, WHITE_ROOF);
  },
};
