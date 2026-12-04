/**
 * McCall MacBain House ("Maison McCall MacBain"), the ivy-covered four-storey stone corner
 * building at Sherbrooke and McGill College, with the glass link, the green-roofed dormered
 * stone house beside it and the interlocking-rings sculpture on the pavement.
 *
 * Verified: the plan and the 19 m height are the OSM outline of way/340041669 (one polygon that
 * merges all of these buildings; it is split by eye along its own vertices, whose positions in
 * the landmark frame are the constants below). The frame's +s runs along the Sherbrooke face
 * (north-east), +d goes into the block. Approximated from two photographs of the corner
 * (docs/provenance/landmark-references.json, not stored): storey heights, window rhythm, the
 * door and its position, the ivy cover, the planter, the mansard height and dormers, the
 * sculpture. Not surveyed. The sign carries a plain ring and three bars, no lettering.
 *
 * Ivy is baked vertex colour on shallow tufts (no extra draw call, no texture). The facade
 * mesh is static, so it cannot follow the season: the tufts are a dark green with a few
 * russet and brown ones, which reads as ivy under snow and in summer alike.
 */
import { KIND } from "../facades/geometry.ts";
import { LEAF_KIND, leafPaint } from "../facades/season.ts";
import { unit } from "../facades/hash.ts";
import { ccw, edgeWall, frontWall, onWall, rect, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

/** World direction of +s: along Sherbrooke, south-west to north-east. */
export const MCCALL_AXIS: P2 = [0.597, -0.8023];
/** World position of the house's street corner (way/340041669, the vertex nearest the crossing): the frame's origin. */
export const MCCALL_CORNER: P2 = [86.28, 1.23];
export const MCCALL_HEIGHT = { belt: 5.5, house: 19, neighbourEave: 12, mansardTop: 17.4 } as const;
const HOUSE = { s: 16.3, d: 30.6 } as const;
/** Corner of the house: where the two streets meet. */
const SEAM_S = [HOUSE.s, 26.1] as const;

const BASE: Paint = stone("rusticated", "#ddd3bd");
const WALL: Paint = stone("greystone", "#e6d9bd");
const TRIM: Paint = stone("smooth", "#cdc4ae");
const GREY_WALL: Paint = stone("greystone", "#d6d8dc");
const GREY_BASE: Paint = stone("rusticated", "#d0d2d4");
const GRANITE: Paint = { surface: "rusticated", color: "#9a9ca3", kind: KIND.bare };
const GRANITE_TOP: Paint = { surface: "smooth", color: "#b4b6bc", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const COPPER: Paint = { surface: "copper", color: "#ffffff", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#454038", kind: KIND.bare };
const WOOD: Paint = { surface: "smooth", color: "#6a4226", kind: KIND.bare };
const WOOD_DARK: Paint = { surface: "smooth", color: "#3d2616", kind: KIND.bare };
/** The sign is a deep navy (owner photo), not a bright blue. */
const NAVY: Paint = { surface: "smooth", color: "#2a3470", kind: KIND.bare };
const PLAQUE: Paint = { surface: "smooth", color: "#9aa39c", kind: KIND.bare };
const WHITE: Paint = { surface: "smooth", color: "#f1f3f7", kind: KIND.bare };
const STEEL: Paint = { surface: "smooth", color: "#c8ccd4", kind: KIND.bare };
const GLASS: Paint = stone("smooth", "#6d7c8e", 0.3);
const SOIL: Paint = { surface: "smooth", color: "#33291f", kind: KIND.bare };
/** Planter foliage and flowers follow the season (facades/season.ts); `roll` gives each its own fate. */
const LEAF = (roll: number): Paint => leafPaint("#3f6a34", LEAF_KIND.plant, roll);
const PINK = (roll: number): Paint => leafPaint("#e0577e", LEAF_KIND.plant, roll);
const LAMP: Paint = { surface: "smooth", color: "#ffe2ad", kind: KIND.lit, lit: 1.8 };
const IRON: Paint = { surface: "smooth", color: "#1c1f27", kind: KIND.bare };
const FRAME = "#cfd2cc";

/** The part of the OSM outline beyond the glass link, as one plain mass behind the stone house. */
const REAR: readonly P2[] = [[16.3, 12], [26.1, 12], [26.1, 17.8], [42.7, 17.8], [43, 26.9], [25.6, 45.7], [16.4, 46], [3.7, 34.5],
  [3.4, 30.7], [16.3, 30.6]];
/** The stone house beside the link: front on Sherbrooke, a hip mansard over its front block. */
const NEIGHBOUR: readonly P2[] = [[26.1, 0.9], [64.2, -0.6], [62.3, 8], [51.5, 8.5], [42.7, 17.8], [26.1, 17.8]];

/** Ivy greens, from shaded undersides to sunlit leaf faces (the photographs show a mid, glossy green, not black). */
const IVY = ["#66994d", "#5a8c44", "#4f8039", "#467234", "#3d662d", "#335826"] as const;
const IVY_RED = ["#7a4a30", "#8a5a34", "#6a4a2a"] as const;

type Hole = readonly [number, number, number, number];

/**
 * Leaf clusters over a wall: three pointed leaflets fanned from a stem, each a different green, bulged
 * off the stone so the light breaks them up. `cover` (0 to 1) says how leafy the wall is at (u, y);
 * the `holes` (u0, u1, y0, y1) keep windows and doors clear apart from a ragged edge.
 */
function ivy(kit: Kit, wall: Wall & { length: number }, label: string, y0: number, y1: number, holes: readonly Hole[],
  cover: (u: number, y: number) => number): void {
  const step = 1.3;
  const seed = 0x5eed;
  const roll = (name: string, a: number, b: number): number => unit(seed, `${label} ${name} ${a} ${b}`);
  const toward: At = [wall.out[0], 0.15, wall.out[1]];
  const paint = (color: string, tint: number): Paint => leafPaint(color, LEAF_KIND.ivy, tint);
  for (let j = 0; y0 + j * step < y1; j++) {
    for (let i = 0; i * step < wall.length; i++) {
      const u = (i + 0.5 + (roll("ju", i, j) - 0.5) * 0.6) * step;
      const y = y0 + (j + 0.5 + (roll("jy", i, j) - 0.5) * 0.6) * step;
      if (u > wall.length || roll("keep", i, j) > cover(u, y)) continue;
      if (holes.some(([a, b, c, d]) => u > a - 0.4 && u < b + 0.4 && y > c - 0.35 && y < d + 0.35)) continue;
      if (kit.ground(onWall(wall, u)) > y - 0.5) continue;
      const out = 0.14 + roll("depth", i, j) * 0.06;
      const spin = roll("spin", i, j) * Math.PI * 2;
      const dull = roll("dull", i, j) > 0.985;
      for (let k = 0; k < 3; k++) {
        const angle = spin + (k * Math.PI * 2) / 3 + (roll(`a${k}`, i, j) - 0.5) * 0.6;
        const length = step * (1.3 + roll(`l${k}`, i, j) * 0.45);
        const half = length * 0.4;
        const [cu, cv] = [Math.cos(angle), Math.sin(angle)];
        const at = (du: number, dy: number, o: number): At => {
          const [s, d] = onWall(wall, u + du, o);
          return [s, y + dy, d];
        };
        // The base sits against the wall and the tip leans out, so the leaflet catches light at an angle.
        const tip = at(cu * length, cv * length, out + 0.1 + roll(`t${k}`, i, j) * 0.14);
        const left = at(-cv * half, cu * half, out);
        const right = at(cv * half, -cu * half, out);
        const tone = roll(`c${k}`, i, j);
        const color = dull ? IVY_RED[Math.floor(tone * IVY_RED.length)]! : IVY[Math.floor(tone * tone * IVY.length)]!;
        kit.triangle([left, tip, right], toward, paint(color, roll(`j${k}`, i, j)));
      }
    }
  }
}

/** A thin square-section rod between two points, in the landmark frame. */
function rod(kit: Kit, a: At, b: At, r: number, paint: Paint): void {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const len = Math.hypot(...v) || 1;
  const t = [v[0] / len, v[1] / len, v[2] / len] as const;
  const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] as const : [0, 1, 0] as const;
  const cross = (p: readonly number[], q: readonly number[]): [number, number, number] =>
    [p[1]! * q[2]! - p[2]! * q[1]!, p[2]! * q[0]! - p[0]! * q[2]!, p[0]! * q[1]! - p[1]! * q[0]!];
  const n1 = cross(t, up);
  const l1 = Math.hypot(...n1) || 1;
  const u1 = n1.map((x) => (x / l1) * r) as [number, number, number];
  const n2 = cross(t, u1);
  const l2 = Math.hypot(...n2) || 1;
  const u2 = n2.map((x) => (x / l2) * r) as [number, number, number];
  const at = (p: At, s1: number, s2: number): At => [p[0] + u1[0] * s1 + u2[0] * s2, p[1] + u1[1] * s1 + u2[1] * s2, p[2] + u1[2] * s1 + u2[2] * s2];
  const sides = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const;
  sides.forEach(([s1, s2], i) => {
    const [n1s, n2s] = sides[(i + 1) % 4]!;
    const toward: At = [u1[0] * (s1 + n1s) + u2[0] * (s2 + n2s), u1[1] * (s1 + n1s) + u2[1] * (s2 + n2s), u1[2] * (s1 + n1s) + u2[2] * (s2 + n2s)];
    kit.quad([at(a, s1, s2), at(b, s1, s2), at(b, n1s, n2s), at(a, n1s, n2s)], toward, paint);
  });
}

/** A ring of rods: centre, radius, and the two unit axes spanning its plane. */
function ring(kit: Kit, c: At, radius: number, e1: At, e2: At, paint: Paint, segments = 8): void {
  const pt = (k: number): At => {
    const a = (k / segments) * Math.PI * 2;
    return [c[0] + (e1[0] * Math.cos(a) + e2[0] * Math.sin(a)) * radius,
      c[1] + (e1[1] * Math.cos(a) + e2[1] * Math.sin(a)) * radius,
      c[2] + (e1[2] * Math.cos(a) + e2[2] * Math.sin(a)) * radius];
  };
  for (let k = 0; k < segments; k++) rod(kit, pt(k), pt(k + 1), 0.075, paint);
}

/** The interlocking rings on the pavement beside the link: five tilted rings on two slanted struts. */
function sculpture(kit: Kit): void {
  const [s, d] = [24, -4.6];
  const y = kit.ground([s, d]);
  const c = (ds: number, dy: number, dd: number): At => [s + ds, y + dy, d + dd];
  const unitv = (a: number, b: number, c3: number): At => {
    const l = Math.hypot(a, b, c3);
    return [a / l, b / l, c3 / l];
  };
  const rings: Array<[At, number, At, At]> = [
    [c(-0.8, 6.4, 0), 2.1, unitv(1, 0, 0), unitv(0, 1, 0.35)],
    [c(0.6, 7.3, 0.2), 1.8, unitv(0.9, 0.3, 0), unitv(0, 0.4, 1)],
    [c(1.6, 6.2, -0.2), 1.6, unitv(1, 0, 0.4), unitv(-0.3, 1, 0)],
    [c(-1.9, 5.6, 0.2), 1.3, unitv(0.8, 0, 0.6), unitv(0, 1, 0)],
    [c(0.1, 5.4, 0), 1.5, unitv(1, 0.25, 0), unitv(0, 0.3, 1)],
  ];
  for (const [centre, radius, e1, e2] of rings) ring(kit, centre, radius, e1, e2, STEEL);
  rod(kit, c(-3.4, 0, -0.4), c(0.4, 5.6, 0), 0.1, STEEL);
  rod(kit, c(3.6, 0, 0.2), c(0.4, 5.6, 0), 0.1, STEEL);
  rod(kit, c(-2.6, 0, 0.3), c(1.8, 8.6, 0), 0.07, STEEL);
  // Each strut's foot, as wide as the steel it carries: a wider post would be an invisible wall.
  for (const [ds, dd] of [[-3.4, -0.4], [3.6, 0.2]] as const) {
    const post = rect(s + ds - 0.15, s + ds + 0.15, d + dd - 0.15, d + dd + 0.15);
    // A steel pylon the strut leans on, drawn as tall as it blocks: tall enough over the uphill corner too.
    const top = Math.max(2.6, kit.highestGround(post) + 1.6);
    kit.prism(post, "ground", top, STEEL, STEEL, STEEL);
    kit.solid(post, "ground", top);
  }
}

/** Granite planter bed with flowers, canna leaves and the navy sign. */
function entrance(kit: Kit, front: Wall): void {
  const bed = (poly: readonly P2[]): void => {
    kit.mass(poly, Math.max(1.35, kit.highestGround(poly) + 1.2), GRANITE, GRANITE_TOP);
  };
  // The bed in front of the door end and the arm along the avenue.
  const along = rect(-2.4, 3.3, -2.3, -0.5);
  const arm = rect(-2.4, -0.3, -0.5, 7);
  bed(along);
  bed(arm);
  const top = Math.max(1.35, kit.highestGround(along) + 1.2);
  // Soil and a low carpet of pink flowers on both arms.
  const sod = (s0: number, s1: number, d0: number, d1: number): void => kit.cap(ccw(rect(s0, s1, d0, d1)), top + 0.12, SOIL);
  sod(-2.15, 3.05, -2.05, -0.75);
  sod(-2.15, -0.55, -0.75, 6.75);
  for (let k = 0; k < 16; k++) {
    const s = -2.1 + unit(11, `fs${k}`) * 4.9;
    const d = -2 + unit(11, `fd${k}`) * 1.2;
    const arm_ = unit(11, `arm${k}`) > 0.55;
    const [fs, fd] = arm_ ? [-2.1 + unit(11, `as${k}`) * 1.4, -0.7 + unit(11, `ad${k}`) * 7.3] : [s, d];
    const r = 0.17 + unit(11, `fr${k}`) * 0.2;
    kit.cap(ccw(rect(fs - r, fs + r, fd - r, fd + r)), top + 0.15 + unit(11, `fh${k}`) * 0.3, unit(11, `fc${k}`) > 0.2 ? PINK(unit(11, `fv${k}`)) : LEAF(unit(11, `fv${k}`)));
  }
  // Canna leaves: wide dark-green fans behind the flowers.
  for (const [s, d, h] of [[0.9, -1.4, 1.5], [1.8, -1.6, 1.25], [-1.3, 0.8, 1.2], [-1.4, 2.4, 1.0]] as const) {
    kit.prism(rect(s - 0.5, s + 0.5, d - 0.4, d + 0.4), top + 0.1, top + h, LEAF(s * 0.37), LEAF(s * 0.37), null);
    kit.prism(rect(s - 0.3, s + 0.3, d - 0.25, d + 0.25), top + h, top + h + 0.5, LEAF(s * 0.37), LEAF(s * 0.37), null);
  }
  // The sign: a navy panel on a granite plinth, angled across the bed's street corner so that it faces both
  // Sherbrooke and the avenue (as in the photographs); a plain white ring and three bars, no lettering.
  const plate = { origin: [-0.15, -2.45] as P2, along: [-Math.SQRT1_2, Math.SQRT1_2] as P2, out: [-Math.SQRT1_2, -Math.SQRT1_2] as P2 };
  const [y0, y1] = [top + 0.3, top + 2.05];
  const wide = 3.4;
  kit.slab(plate, -0.2, wide + 0.2, top, top + 0.3, 0.4, GRANITE_TOP);
  kit.panel(plate, 0, wide, y0, y1, 0.05, NAVY);
  const mid = (y0 + y1) / 2;
  // A bold open ring (thick enough to survive the pixel pass) and three chunky text-like bars, no lettering.
  kit.disc(plate, 0.8, mid, 0.6, 0.1, WHITE, 20);
  kit.disc(plate, 0.8, mid, 0.4, 0.14, NAVY, 20);
  kit.panel(plate, 1.7, 2.7, y1 - 0.55, y1 - 0.3, 0.1, WHITE);
  kit.panel(plate, 1.7, 3.2, y1 - 0.98, y1 - 0.68, 0.1, WHITE);
  kit.panel(plate, 1.7, 2.9, y1 - 1.4, y1 - 1.12, 0.1, WHITE);
  // The double door of dark wood under a transom, in a stone frame; lamps either side.
  doorway(kit, front, 5.2);
  // The stone plaque set in the ivy on the wall beside the bed (owner photo).
  kit.panel(front, 10.3, 11.8, 2.0, 3.0, 0.2, PLAQUE);
}

/** A double wooden door with a transom and glazed side lights. */
function doorway(kit: Kit, wall: Wall, u: number): void {
  const [sill, head] = [0.25, 3.7];
  kit.panel(wall, u - 1.65, u + 1.65, sill - 0.1, head + 0.9, 0.06, TRIM);
  kit.slab(wall, u - 1.9, u + 1.9, head + 0.9, head + 1.25, 0.4, TRIM);
  kit.panel(wall, u - 1.3, u + 1.3, sill, head + 0.7, 0.1, SHADE);
  for (const side of [-1, 1]) {
    const a = side < 0 ? u - 1.2 : u + 0.05;
    kit.panel(wall, a, a + 1.15, sill, head - 0.15, 0.16, WOOD);
    kit.panel(wall, a + 0.18, a + 0.97, sill + 0.35, sill + 1.7, 0.2, WOOD_DARK);
    kit.panel(wall, a + 0.18, a + 0.97, sill + 1.95, head - 0.45, 0.2, WOOD_DARK);
    kit.panel(wall, a + 0.98 - 0.15, a + 1.0, 1.7, 2.2, 0.24, LAMP);
  }
  kit.panel(wall, u - 1.2, u + 1.2, head - 0.1, head + 0.65, 0.12, { surface: "smooth", color: "#ffcf86", kind: KIND.lit, lit: 0.7 });
  for (const side of [-1, 1]) {
    kit.disc(wall, u + side * 2.1, 3.1, 0.2, 0.3, LAMP, 8);
    kit.panel(wall, u + side * 2.1 - 0.04, u + side * 2.1 + 0.04, 2.6, 3.0, 0.28, IRON);
  }
}

function house(kit: Kit): void {
  const { belt, house: top } = MCCALL_HEIGHT;
  const plan = ccw(rect(0, HOUSE.s, 0, HOUSE.d));
  kit.walls(plan, "ground", belt, BASE);
  kit.walls(plan, belt, top, WALL);
  kit.cap(plan, top, DECK);
  kit.solid(plan, "ground", top);
  const front = edgeWall([0, 0], [HOUSE.s, 0]);
  const avenue = edgeWall([0, HOUSE.d], [0, 0]);
  const back = edgeWall([HOUSE.s, HOUSE.d], [0, HOUSE.d]);
  for (const wall of [front, avenue]) {
    kit.slab(wall, 0, wall.length, belt - 0.15, belt + 0.25, 0.3, TRIM);
    kit.slab(wall, 0, wall.length, top - 1.5, top - 0.9, 0.5, TRIM);
    kit.slab(wall, 0, wall.length, top - 0.3, top + 0.15, 0.3, TRIM);
  }
  const rows = [[6.5, 9.1], [10.9, 13.5], [15.3, 17.5]] as const;
  const holes: Hole[] = [];
  // Sherbrooke face: the door near the corner, a tall ground window, three windows a floor.
  holes.push([3.2, 7.2, 0.2, 5.6]);
  opening(kit, front, 10.2, 1.2, 4.4, 2.0, { lit: 0.6, frame: FRAME });
  opening(kit, front, 13.8, 1.2, 4.4, 2.0, { lit: 0.5, frame: FRAME });
  holes.push([9.2, 11.2, 1.2, 4.4], [12.8, 14.8, 1.2, 4.4]);
  for (const u of [5.2, 10.2, 13.8]) {
    for (const [y0, y1] of rows) {
      kit.window(front, u, y0, y1, 1.5, { lit: 0.45, frame: FRAME, surround: "#c9c4b4" });
      holes.push([u - 0.75, u + 0.75, y0, y1]);
    }
  }
  const frontIvy = (u: number, y: number): number => (y < 5.4 && u > 2 ? 0.85 : 1);
  ivy(kit, front, "front", 0.6, top + 0.2, holes, (u, y) => (u < 8 && y < 5 ? 0 : frontIvy(u, y)));
  // The avenue face: pilastered, with tall windows; dense ivy near the corner, stone showing higher up and far along.
  const avenueHoles: Hole[] = [];
  for (let k = 0; k < 6; k++) {
    const u = 3.2 + k * 4.85;
    opening(kit, avenue, u, 1.3, 4.6, 1.8, { lit: 0.55, frame: FRAME });
    avenueHoles.push([u - 0.9, u + 0.9, 1.3, 4.6]);
    for (const [y0, y1] of rows) {
      kit.window(avenue, u, y0, y1, 1.5, { lit: 0.45, frame: FRAME, surround: "#c9c4b4" });
      avenueHoles.push([u - 0.75, u + 0.75, y0, y1]);
    }
    kit.slab(avenue, u + 2.4 - 0.3, u + 2.4 + 0.3, 0.2, belt - 0.3, 0.3, TRIM);
  }
  const blob = (u: number, y: number): number => 0.5 + 0.5 * Math.sin(u * 0.55 + y * 0.31) * Math.cos(u * 0.23 - y * 0.47);
  ivy(kit, avenue, "avenue", 0.6, top + 0.2, avenueHoles, (u, y) => {
    const nearCorner = u > 21 ? 1 : u > 12 ? (u - 12) / 9 : 0;
    const base = 0.6 + 0.4 * nearCorner;
    const low = y < 5 ? (u > 6 ? 0.55 : 0.3) : 1;
    return Math.min(1, base * (0.8 + 0.5 * blob(u, y))) * low;
  });
  for (let k = 0; k < 3; k++) {
    const u = 3.5 + k * 4.4;
    for (const [y0, y1] of rows) kit.window(back, u, y0, y1, 1.5, { lit: 0.3, frame: FRAME, surround: "#c9c4b4" });
  }
  entrance(kit, front);
}

/** The glass link between the corner house and the stone neighbour. */
function link(kit: Kit): void {
  const plan = ccw(rect(SEAM_S[0], SEAM_S[1], 3.4, 12));
  const top = 14.5;
  kit.walls(plan, "ground", top, GLASS);
  kit.cap(plan, top, DECK);
  kit.solid(plan, "ground", top);
  const wall = edgeWall([SEAM_S[0], 3.4], [SEAM_S[1], 3.4]);
  for (const u of [1.6, 4.2, 6.8, 9.4 - 0.7]) {
    for (const [y0, y1] of [[0.6, 4.4], [4.9, 8.7], [9.2, 13.4]] as const) {
      if (u > wall.length - 0.8) continue;
      opening(kit, wall, u, y0, y1, 2.0, { lit: 0.4, surround: null, frame: "#5d6877" });
    }
  }
  for (const u of [0, 2.9, 5.5, 8.1, wall.length]) kit.panel(wall, u - 0.07, u + 0.07, 0, top, 0.12, { surface: "smooth", color: "#39414d", kind: KIND.bare });
  kit.slab(wall, 0, wall.length, top - 0.3, top, 0.2, { surface: "smooth", color: "#39414d", kind: KIND.bare });
}

/** The grey stone house with the green mansard roof and dormers. */
function neighbour(kit: Kit): void {
  const { neighbourEave: eave, mansardTop: crest } = MCCALL_HEIGHT;
  const plan = ccw(NEIGHBOUR);
  // Down to the ground: the stone house has no other base, and its solid blocks at the foot of the wall.
  kit.walls(plan, "ground", eave, GREY_WALL);
  kit.cap(plan, eave, DECK);
  kit.solid(plan, "ground", eave);
  eachWall(plan, (wall) => {
    kit.slab(wall, 0, wall.length, 3.2, 3.6, 0.22, TRIM);
    kit.slab(wall, 0, wall.length, eave - 0.9, eave + 0.1, 0.55, TRIM);
    if (wall.out[1] > -0.9 && wall.length < 9) return;
    if (wall.out[1] > -0.9) return;
    // The front: pairs of tall windows in stone surrounds, every 3.6 m.
    const count = Math.floor((wall.length - 3) / 3.7);
    for (let i = 0; i < count; i++) {
      const u = 2.2 + i * 3.7;
      for (const [y0, y1] of [[0.9, 3.2], [4.4, 7.2], [8.1, 10.7]] as const) {
        opening(kit, wall, u, y0, y1, 1.45, { lit: 0.5, frame: FRAME, surround: y0 > 4 && y0 < 5 ? "#bdbab2" : null });
      }
    }
  });
  // The mansard over the front block, with a flat top between dormers.
  const [s0, s1, d0, d1] = [26.1, 64, 0.9, 8.2];
  kit.hipRoof(s0 - 0.2, s1 + 0.2, d0 - 1.4, d1 - 0.3, eave + 0.1, crest - eave, COPPER);
  const rise = (crest - eave) / ((d1 - d0 + 1.1) / 2);
  const slopeY = (d: number): number => eave + 0.1 + (d - (d0 - 1.4)) * rise;
  const front = (s: number): number => 0.9 - ((s - 26.1) / 38.1) * 1.5;
  for (let i = 0; i < 10; i++) {
    const s = 28.4 + i * 3.7;
    if (s > 62) break;
    const d = front(s) - 0.3;
    const y = slopeY(d + 1.7);
    kit.box(s - 0.85, s + 0.85, d + 1.2, d + 2.4, y - 0.5, y + 1.8, GREY_WALL, null);
    kit.window({ ...frontWall(d + 1.2) }, s, y - 0.1, y + 1.5, 1.05, { lit: 0.5, frame: FRAME, surround: "#bdbab2" });
    kit.gableRoof(s - 1.05, s + 1.05, d + 1.2, d + 2.9, y + 1.8, 0.9, COPPER, GREY_WALL);
  }
  // A chimney stack at each end.
  for (const s of [30.5, 60]) kit.box(s - 0.7, s + 0.7, 5.4, 6.7, eave, crest + 1.2, GREY_BASE);
}

/**
 * The rest of the outline, behind the stone house: grey stone like the neighbour's, not a blank concrete block (review 8;
 * the photograph shows the ivied house, the glass link and the stone house, with a glass tower behind). The faces that
 * look onto the avenue stay bare stone: the ivy is the corner house's own, and its budget is paid by thinner rings below.
 */
function rear(kit: Kit): void {
  const top = 15;
  const plan = ccw(REAR);
  kit.walls(plan, "ground", top, GREY_WALL);
  kit.cap(plan, top, DECK);
  kit.solid(plan, "ground", top);
  eachWall(plan, (wall, i) => {
    const a = plan[i]!;
    const b = plan[(i + 1) % plan.length]!;
    const seam = (a[0] === b[0] && (a[0] === 16.3 || a[0] === 26.1)) || (a[1] === b[1] && [12, 17.8, 30.6].includes(a[1]));
    if (seam || wall.length < 3) return;
    for (let u = 1.6; u < wall.length - 0.8; u += 4.2) {
      for (const [y0, y1] of [[1.5, 4.3], [6.6, 9.4]] as const) {
        opening(kit, wall, u, y0, y1, 1.7, { lit: 0.3, frame: "#59606c", surround: null });
      }
    }
  });
}

export const mccall: Landmark = {
  name: "mccall-macbain-house",
  replaces: ["way/340041669"],
  build(kit) {
    kit.frame("mccall-macbain-house", MCCALL_AXIS, 0, MCCALL_CORNER);
    kit.datum = kit.ground([5.2, -2.6]);
    house(kit);
    link(kit);
    neighbour(kit);
    rear(kit);
    sculpture(kit);
  },
};
