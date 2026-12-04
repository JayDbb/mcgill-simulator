/**
 * The McLennan and Redpath library complex (FEAT-102.5), modelled by hand: a cool grey
 * concrete tower of stepped bays and snow-covered sunshades over a recessed ground floor,
 * with a broken roofline and copper penthouse roofs, beside the stone Redpath Library wing: stone plinth, string courses,
 * round-headed windows, a corbelled cornice and slate dormers. The slate pyramid tower is Redpath Hall's (hall.ts), not this wing's.
 *
 * Plans are the OSM outlines of way/19912993 and way/20168923. The look of each is read by
 * eye from openly licensed photographs (docs/provenance/landmark-references.json) that show
 * only some sides; the same treatment is repeated on the others, so most of this is a guess,
 * as are the heights, storey counts and entrances. Banners and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { bays, ccw, edgeWall, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import { cornerTurret, dentils } from "./ornament.ts";
import type { Landmark } from "./landmark.ts";
import { PALETTE } from "../tokens.ts";

export const LIBRARY_HEIGHT = { lobby: 7, storey: 3.7, storeys: 6, tower: 30.3, low: 12.4, modern: 11.2 } as const;

// FEAT-215.10/.14: McLennan is warm board-marked beige-brown concrete (owner photos), not a cool grey.
const CONCRETE: Paint = stone("flat", "#e2e3e5", 0.5);
const BAND: Paint = stone("flat", "#ebecee", 0.5);
const PIER: Paint = stone("flat", "#e6e7e9", 0.5);
const RECESS: Paint = { surface: "concrete", color: "#8d8b87" };
const SNOW: Paint = { surface: "smooth", color: PALETTE.snowLight, kind: KIND.bare };
const COPPER: Paint = { surface: "copper", kind: KIND.bare };
/**
 * FEAT-215.10: the Redpath Library (1893, Richardsonian Romanesque) is rock-faced pink-grey ashlar, not brick
 * (Commons "Redpath Library, 3459 rue McTavish, face arrière" shows ashlar, round arches, a gable and a
 * copper-roofed bay). Same stone as Redpath Hall beside it (hall.ts) so the two read as one 1893 building.
 */
const WALL: Paint = stone("greystone", "#eedcd8", 1.4, 1.6);
const PLINTH: Paint = { surface: "rusticated", color: "#d9c3bd" };
const TRIM: Paint = { surface: "smooth", color: "#e2d4c4" };
const SLATE: Paint = { surface: "slate", color: "#bcc3d6" };
const UNDER: Paint = { surface: "smooth", color: "#566170", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#5f636a";
/** FEAT-215.14: the Service Point podium is warm concrete: bold piers, a deep overhang and recessed glass. */
const LIMESTONE: Paint = stone("flat", "#e0e1e3", 0.5);
const LIMESTONE_BAND: Paint = stone("flat", "#e8e9eb", 0.5);
/** The Service Point's long timber bench-planter and its red door header (no lettering, no banner). */
const TIMBER: Paint = { surface: "flat", color: "#6e5645", kind: KIND.bare };
const HEADER: Paint = { surface: "flat", color: "#cf4a2c", kind: KIND.bare };
const SOFFIT: Paint = { surface: "flat", color: "#4d453d", kind: KIND.bare };
/** The modern Redpath Library wing: pale grey-beige limestone/concrete, dark glass, near-black canopy. */
const MODERN: Paint = stone("concrete", "#bdb7aa");
const MODERN_PIER: Paint = stone("concrete", "#cbc6ba");
const GLASSBOX: Paint = { surface: "smooth", color: "#456a66", kind: KIND.bare };
const CANOPY: Paint = { surface: "flat", color: "#202226", kind: KIND.bare };
const CANOPY_UNDER: Paint = { surface: "flat", color: "#4a3d33", kind: KIND.bare };
const THIN_METAL: Paint = { surface: "flat", color: "#2a2c30", kind: KIND.bare };
/** The terrace: light grey granite pavers in long bands, with dark wavy stripes; chunky granite benches and planters. */
const GRANITE: Paint = { surface: "smooth", color: "#c6c5bf", kind: KIND.bare };
const GRANITE_JOINT: Paint = { surface: "smooth", color: "#a4a39e", kind: KIND.bare };
const GRANITE_COURSE: Paint = { surface: "smooth", color: "#bcbbb5", kind: KIND.bare };
const GRANITE_BENCH: Paint = { surface: "smooth", color: "#b9bab6", kind: KIND.bare };
const STEEL: Paint = { surface: "flat", color: "#2b2d30", kind: KIND.bare };
const GRANITE_DARK: Paint = { surface: "smooth", color: "#85878a", kind: KIND.bare };
const PLANTER: Paint = { surface: "flat", color: "#25272a", kind: KIND.bare };
const FLOWERS: Paint = { surface: "flat", color: "#cf2f2a", kind: KIND.bare };
const BLOOM: Paint = { surface: "flat", color: "#f1ece4", kind: KIND.bare };
/** The winged bronze figure on its black plinth beside the terrace bed (owner photo): verdigris-dark metal. */
const BRONZE: Paint = { surface: "flat", color: "#2f3a3c", kind: KIND.bare };
const PLINTH_BLACK: Paint = { surface: "flat", color: "#1c1d20", kind: KIND.bare };
const MARBLE_EDGE: Paint = { surface: "flat", color: "#d9d6cf", kind: KIND.bare };
const FOLIAGE: Paint = { surface: "flat", color: "#587a47", kind: KIND.bare };
const BASE_STONE: Paint = stone("greystone", "#6f6c69", 1.2, 1.2);
const BRIDGE: Paint = stone("flat", "#b9bbbe", 0.7);
const BRIDGE_TOP: Paint = stone("flat", "#c8cacd", 0.6);
const MODERN_TOP = 9.0;

const groundAt = (kit: Kit, wall: Wall, u: number): number =>
  kit.ground([wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u]);

/**
 * Continuous McTavish pavilion face (Commons campus_12). The OSM outline steps; a single
 * wall keeps the podium, piers, glazing and canopy unbroken. out faces west toward McTavish.
 */
const SERVICE_POINT = edgeWall([-64.2, 52.6], [-45.2, 24.8]);
const SP_TOP = 12;

/** Footprint edges under the pavilion: clad only; glazing lives on SERVICE_POINT. */
function isServicePointFace(wall: Wall & { length: number }): boolean {
  const midZ = wall.origin[1]! + (wall.along[1]! * wall.length) / 2;
  const midX = wall.origin[0]! + (wall.along[0]! * wall.length) / 2;
  const facesMctavish = wall.out[0]! < -0.5 && wall.length >= 2.4 && midZ >= 16 && midZ <= 55 && midX < -40;
  const facesSherbrooke = wall.out[1]! < -0.5 && wall.length >= 2.4 && midX >= -50 && midX <= -32 && midZ < 25;
  return facesMctavish || facesSherbrooke;
}

/** Concrete infill on stepped outline edges so the tower mass does not show through. */
function servicePointClad(kit: Kit, wall: Wall & { length: number }): void {
  const foot = Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, wall.length)) - 0.25;
  kit.panel(wall, 0, wall.length, foot, SP_TOP, 0.06, LIMESTONE);
}

/**
 * FEAT-215.14: the Service Point podium of McLennan (owner photos): a long band of dark glass set deep under a
 * heavy concrete overhang, bold concrete piers between the bays, a thin metal canopy line, a long timber bench
 * wall along the foot of the glass, a red header over the doors, a recessed ribbon storey above. The slope
 * steps the podium bay by bay. No lettering and no banner.
 */
function servicePoint(kit: Kit, wall: Wall & { length: number }): void {
  const top = SP_TOP;
  const count = Math.max(3, Math.round(wall.length / 8.2));
  const width = wall.length / count;
  const doorBay = Math.min(count - 1, Math.round(count * 0.84));
  const doorU = (doorBay + 0.5) * width;
  const level = (i: number): number => groundAt(kit, wall, (i + 0.5) * width);

  kit.panel(wall, 0, wall.length, Math.min(...Array.from({ length: count }, (_, i) => level(i))) - 0.4, top, 0.04, LIMESTONE);

  for (let i = 0; i < count; i++) {
    const [u0, u1, u] = [i * width, (i + 1) * width, (i + 0.5) * width];
    const g = level(i);
    // The glass is the deepest layer: the piers and the overhang stand 1.5 m proud of it.
    if (i === doorBay) {
      for (const k of [-1, 1] as const) {
        kit.window(wall, u + k * 1.2, g + 0.1, g + 3.5, 2.2, { lit: 0.5, surround: null, frame: FRAME, opening: "portal" });
      }
      kit.panel(wall, u - 2.4, u + 2.4, g + 3.5, g + 4.1, 0.1, SOFFIT);
      kit.slab(wall, u - 2.5, u + 2.5, g + 3.2, g + 3.9, 1.5, HEADER, 1.25);
    } else {
      kit.window(wall, u, g + 0.1, g + 4.1, width - 1.5, { lit: 0.06, surround: null, frame: FRAME, opening: "curtain" });
    }
    // The soffit under the overhang is deep shadow; the overhang is the heavy band over each bay.
    kit.panel(wall, u0 + 0.5, u1 - 0.5, g + 3.9, g + 4.2, 0.1, SOFFIT);
    kit.slab(wall, u0, u1, g + 4.2, g + 5.45, 1.55, LIMESTONE_BAND);
    // The ribbon storey above, set back behind the overhang.
    kit.window(wall, u, g + 5.8 - 0.359 * 6, g + 5.8 - 0.359 * 6 + 6, width - 1.6,
      { lit: 0.3, surround: null, frame: FRAME, opening: "ribbon" });
    // A long timber bench-planter runs along the foot of the glass, broken at the doors.
    if (i !== doorBay) kit.slab(wall, u0 + 0.4, u1 - 0.4, g - 0.5, g + 0.55, 1.25, TIMBER, 0.45);
    // The thin metal canopy line over the glass.
    kit.slab(wall, u0 + 0.05, u1 - 0.05, g + 3.8, g + 3.9, 1.45, THIN_METAL, 0.3);
  }
  for (let i = 0; i <= count; i++) {
    const u = Math.min(wall.length - 0.55, Math.max(0.55, i * width));
    const gl = level(Math.max(0, i - 1));
    const gr = level(Math.min(count - 1, i));
    const low = Math.min(gl, gr) - 0.5;
    const strip = ccw([onWall(wall, u - 0.6, -0.04), onWall(wall, u + 0.6, -0.04), onWall(wall, u + 0.6, 1.5), onWall(wall, u - 0.6, 1.5)]);
    kit.prism(strip, low, Math.max(gl, gr) + 5.45, LIMESTONE_BAND);
    kit.slab(wall, u - 0.42, u + 0.42, Math.max(gl, gr) + 5.45, top, 0.5, LIMESTONE_BAND);
  }
  void doorU;

  kit.slab(wall, 0, wall.length, top, LIBRARY_HEIGHT.tower, 0.06, CONCRETE);
  kit.slab(wall, 0, wall.length, top - 0.25, top, 0.6, LIMESTONE_BAND);
  for (let k = 0; k < 4; k++) {
    const y = top + 1.1 + k * LIBRARY_HEIGHT.storey;
    if (y + 2.1 > LIBRARY_HEIGHT.tower - 1) break;
    for (const u of bays(0.8, wall.length - 0.8, 3.2)) {
      kit.window(wall, u, y, y + 2.1, 1.45, { lit: 0.22, surround: null, frame: FRAME });
    }
  }
}

/** A concrete ledge or sunshade with snow lying on it. */
function ledge(kit: Kit, wall: Wall, u0: number, u1: number, y: number, thick: number, depth: number, back = 0): void {
  kit.slab(wall, u0, u1, y, y + thick, depth, BAND, back);
  // The deep shadow the terrace throws on the wall under it.
  if (depth - back > 0.5) kit.panel(wall, u0 + 0.05, u1 - 0.05, y - 0.75, y, back + 0.03, UNDER);
  kit.slab(wall, u0, u1, y + thick, y + thick + 0.17, depth + 0.02, SNOW, back);
}

/** How far each projecting bay in turn stands out, the storey it starts at, and how far it passes the parapet. */
const BAY_RHYTHM = [
  { out: 2, from: 1, rise: 0.8 },
  { out: 1.1, from: 0, rise: 0.3 },
  { out: 2, from: 0, rise: 1.1 },
  { out: 1.1, from: 2, rise: 0.5 },
] as const;

/** Continuous ribbon windows deep under snow-covered sunshades, on one storey of one bay (tall narrow panes, no gaps). */
function ribbon(kit: Kit, wall: Wall, u0: number, u1: number, y: number, out: number): void {
  const face: Wall = { ...wall, origin: onWall(wall, 0, out) };
  const span = u1 - u0 - 0.2;
  const units = Math.max(1, Math.round(span / 4.4));
  const [glass0, glass1] = [y + 1.45, y + LIBRARY_HEIGHT.storey - 0.6];
  const height = (glass1 - glass0) / 0.375;
  for (let i = 0; i < units; i++) {
    kit.window(face, u0 + 0.1 + ((i + 0.5) * span) / units, glass0 - 0.359 * height, glass0 - 0.359 * height + height, span / units,
      { lit: 0.3, surround: null, frame: FRAME, opening: "ribbon" });
  }
  ledge(kit, face, u0, u1, y + LIBRARY_HEIGHT.storey - 0.5, 0.28, 0.75);
  kit.slab(face, u0, u1, y + 0.95, y + 1.45, 0.38, BAND);
}

/** The tower: bays that step in and out over a recessed ground floor, under a broken roofline. */
function brutalist(kit: Kit, wall: Wall, length: number, phase: number): void {
  const { lobby, storey, storeys, tower } = LIBRARY_HEIGHT;
  // The mapped outline already steps in and out. Long edges are split into three bays or more
  // and the middle ones stand out; every other middling edge stands out as a whole.
  const count = length >= 9 ? Math.max(3, Math.round(length / 4.2)) : 1;
  const width = length / count;
  // The ground floor is dark glass, set back under everything above it.
  for (const u of bays(0.3, length - 0.3, 1.85)) {
    for (const [y0, y1] of [[0.6, 3], [3.7, lobby - 1.1]] as const) {
      if (groundAt(kit, wall, u) < y0 - 0.2) kit.window(wall, u, y0, y1, 1.65, { lit: 0.75, surround: null, frame: FRAME });
    }
  }
  for (let i = 0; i < count; i++) {
    const [u0, u1] = [i * width, (i + 1) * width];
    const proud = count > 1 ? i % 2 === 1 && i < count - 1 : length >= 4.6 && phase % 3 !== 1;
    const rhythm = BAY_RHYTHM[(phase + (i >> 1)) % BAY_RHYTHM.length]!;
    const out = proud ? rhythm.out : 0;
    const from = lobby + (proud ? rhythm.from * storey : 0);
    if (proud) {
      const top = tower + rhythm.rise;
      const [left, right] = [u0 + 0.5, u1 - 0.5];
      const poly = ccw([onWall(wall, left, -1.2), onWall(wall, right, -1.2), onWall(wall, right, out), onWall(wall, left, out)]);
      kit.prism(poly, from, top, PIER, DECK, RECESS);
      kit.solid(poly, from, top);
      ledge(kit, wall, left - 0.12, right + 0.12, top - 0.5, 0.5, out + 0.25, out - 0.25);
      ledge(kit, wall, left, right, from, 0.45, out + 0.3, out);
    }
    for (let k = 0; k < storeys; k++) {
      const y = lobby + k * storey;
      const face = y >= from ? out : 0;
      const inset = face ? 0.95 : 0.3;
      if (groundAt(kit, wall, (u0 + u1) / 2) < y) ribbon(kit, wall, u0 + inset, u1 - inset, y, face);
    }
    // The wall behind the sunshades, which ends at a different height from bay to bay.
    if (!proud) kit.slab(wall, u0, u1, lobby, tower - (i % 4 === 2 ? 1.3 : 0), 0.06, CONCRETE);
  }
  // Deep fins at the joints of the bays, each ending at its own height.
  for (let i = 0; i <= count; i++) {
    const u = Math.min(length - 0.4, Math.max(0.4, i * width));
    const top = tower + 0.45;
    kit.slab(wall, u - 0.36, u + 0.36, lobby - 0.8, top, 1.05, PIER);
    kit.slab(wall, u - 0.5, u + 0.5, top, top + 0.28, 1.2, BAND, 0.1);
    // Square posts carry the upper floors in front of the glass.
    // Only on level ground: on the sunken side, posts and the steep bank would pen the player in.
    const level = [0, 2.5].every((reach) => Math.abs(kit.ground(onWall(wall, u, reach))) < 1.2);
    if (i > 0 && i < count && level) {
      // They reach back to the wall: a narrower gap behind them would trap the player.
      const foot = ccw([onWall(wall, u - 0.3, -0.05), onWall(wall, u + 0.3, -0.05), onWall(wall, u + 0.3, 1.05),
        onWall(wall, u - 0.3, 1.05)]);
      kit.prism(foot, "ground", lobby - 0.8, PIER);
      kit.solid(foot, "ground", lobby - 0.8);
    }
  }
  ledge(kit, wall, 0, length, lobby - 0.8, 0.8, 1.2);
}

/** Whether a wall's outward normal points along frame direction (ax, az) (a unit vector) within the given cosine. */
const faces = (wall: Wall, [ax, az]: P2, cos: number): boolean => wall.out[0] * ax + wall.out[1] * az > cos;
const AXIS: P2 = [0.8192, 0.5736];
const ACROSS: P2 = [-0.5736, 0.8192];
/** Frame-x of the join between the modern wing and the Romanesque east end. */
const SPLIT = -74.3;
const alongAxis = (p: P2): number => p[0] * AXIS[0] + p[1] * AXIS[1];

/** Clips a ring to one side of the join (Sutherland-Hodgman against a line across the long axis). */
function clipRing(ring: readonly P2[], keepEast: boolean): P2[] {
  const side = (p: P2): number => (keepEast ? alongAxis(p) - SPLIT : SPLIT - alongAxis(p));
  const out: P2[] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const [sa, sb] = [side(a), side(b)];
    if (sa >= 0) out.push(a);
    if ((sa >= 0) !== (sb >= 0)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}

/** One granite bench: a chunky slab on two blocks, long side along the wall. */
function graniteBench(kit: Kit, wall: Wall, u: number, out: number, y: number): void {
  kit.slab(wall, u - 1.15, u + 1.15, y + 0.34, y + 0.58, out + 0.3, GRANITE_BENCH, out - 0.3);
  for (const k of [-1, 1] as const) kit.slab(wall, u + k * 0.85 - 0.05, u + k * 0.85 + 0.05, y, y + 0.34, out + 0.22, STEEL, out - 0.22);
}

/** A black square planter with a bed of flowers and low foliage. */
function planter(kit: Kit, wall: Wall, u: number, out: number, y: number): void {
  kit.slab(wall, u - 0.4, u + 0.4, y, y + 0.62, out + 0.4, PLANTER, out - 0.4);
  kit.slab(wall, u - 0.34, u + 0.34, y + 0.62, y + 0.82, out + 0.34, FLOWERS, out - 0.34);
  kit.slab(wall, u - 0.3, u - 0.02, y + 0.82, y + 1.2, out + 0.15, FOLIAGE, out - 0.3);
  kit.slab(wall, u + 0.04, u + 0.3, y + 0.82, y + 1.0, out + 0.3, BLOOM, out + 0.0);
  kit.slab(wall, u - 0.3, u - 0.06, y + 0.82, y + 0.98, out + 0.3, BLOOM, out + 0.1);
}

/**
 * The upper terrace in front of the wing (owner photos): a platform of light grey granite pavers in long bands with
 * wavy dark stripes running along it, a dark rock-faced retaining wall down to the Lower Field, a pale coping with
 * posts and a rail, chunky granite benches, black planters and a row of low pale bollards at the edge.
 */
function terrace(kit: Kit, wall: Wall, length: number): void {
  const depth = 8;
  const level = 0.18;
  const [e0, e1] = [2.2, length - 0.6];
  const poly = ccw([onWall(wall, e0, -0.4), onWall(wall, e1, -0.4), onWall(wall, e1, depth), onWall(wall, e0, depth)]);
  kit.prism(poly, "ground", level, BASE_STONE, GRANITE);
  kit.solid(poly, "ground", level);
  const edge: Wall = { ...wall, origin: onWall(wall, 0, depth) };
  kit.slab(edge, e0, e1, level - 0.15, level + 0.06, 0.3, MODERN_PIER, -0.3);
  // The library's lower floor shows as a long low strip of glazing in the dark retaining wall above the Lower Field.
  const strip = Math.max(1, Math.floor((e1 - e0 - 4) / 4.4));
  const glass0 = level - 1.45;
  for (let i = 0; i < strip; i++) {
    const u = e0 + 2 + ((i + 0.5) * (e1 - e0 - 4)) / strip;
    if (kit.ground(onWall(wall, u, depth + 0.3)) < glass0 - 0.2) {
      kit.window(edge, u, glass0 - 0.359 * 3, glass0 - 0.359 * 3 + 3, (e1 - e0 - 4) / strip - 0.05,
        { lit: 0.2, surround: null, frame: FRAME, opening: "ribbon" });
    }
  }
  // Wavy dark stripes of darker pavers, in long runs along the terrace.
  const y = level + 0.012;
  // Long courses of pavers: every other band a shade darker, running the length of the terrace.
  for (let o = 0.6; o < depth - 0.6; o += 1.2) {
    kit.quad([onWall(wall, e0, o), onWall(wall, e1, o), onWall(wall, e1, o + 0.6), onWall(wall, e0, o + 0.6)]
      .map(([s0, d0]) => [s0, y - 0.005, d0] as const) as never, [0, 1, 0], GRANITE_COURSE);
  }
  // Running-bond joints: a thin dark line across each course every metre or so, staggered course by course.
  let course = 0;
  for (let o = 0.6; o < depth - 0.6; o += 0.6, course++) {
    for (let u = e0 + (course % 2) * 0.55; u < e1 - 0.1; u += 1.1) {
      kit.quad([onWall(wall, u, o), onWall(wall, u + 0.035, o), onWall(wall, u + 0.035, o + 0.6), onWall(wall, u, o + 0.6)]
        .map(([s0, d0]) => [s0, y + 0.002, d0] as const) as never, [0, 1, 0], GRANITE_JOINT);
    }
  }
  const lanes: [number, number][] = [[1.1, 0.22], [2.3, 0.34], [3.4, 0.2], [4.9, 0.3], [6.0, 0.22], [7.0, 0.3]];
  lanes.forEach(([base, w], k) => {
    for (let u0 = e0; u0 < e1 - 0.1; u0 += 2.6) {
      const u1 = Math.min(e1, u0 + 2.6);
      const c = (u: number): number => base + 0.28 * Math.sin(u * 0.33 + k * 1.9);
      kit.quad([onWall(wall, u0, c(u0) - w / 2), onWall(wall, u1, c(u1) - w / 2), onWall(wall, u1, c(u1) + w / 2),
        onWall(wall, u0, c(u0) + w / 2)].map(([s0, d0]) => [s0, y, d0] as const) as never, [0, 1, 0], GRANITE_DARK);
    }
  });
  // Rail and posts along the edge; a row of pale bollards inside it.
  kit.slab(edge, e0, e1, level + 0.95, level + 1.0, 0.05, THIN_METAL, -0.05);
  for (let u = e0 + 0.2; u < e1; u += 2.4) kit.slab(edge, u - 0.03, u + 0.03, level, level + 0.96, 0.03, THIN_METAL, -0.03);
  for (let u = e0 + 1.5; u < e1 - 1; u += 4.2) kit.slab(wall, u - 0.12, u + 0.12, level, level + 0.85, 7.2 + 0.12, MODERN_PIER, 7.2 - 0.12);
  // A row of black A-frame bike racks along the foot of the wall.
  for (let u = e0 + 6; u < e0 + 6 + 16; u += 1.4) {
    for (const k of [-1, 1] as const) kit.slab(wall, u + k * 0.28 - 0.025, u + k * 0.28 + 0.025, level, level + 0.78, 1.05, STEEL, 0.95);
    kit.slab(wall, u - 0.3, u + 0.3, level + 0.74, level + 0.79, 1.05, STEEL, 0.95);
  }
  // Benches and planters in a row between the doors and the Hall end.
  for (let u = e0 + 2.4; u < e1 - 2; u += 6.4) {
    graniteBench(kit, wall, u, 4.6, level);
    graniteBench(kit, wall, u + 2.7, 4.6, level);
    planter(kit, wall, u + 4.8, 4.6, level);
  }
  wingedFigure(kit, wall, Math.min(e1 - 5, e0 + 34), 6.2, level);
}

/** The winged bronze figure on a black plinth in a low marble-edged bed (owner photo of the terrace). Decoration only. */
function wingedFigure(kit: Kit, wall: Wall, u: number, out: number, y: number): void {
  const box = (u0: number, u1: number, o0: number, o1: number, y0: number, y1: number, paint: Paint): void => {
    kit.slab(wall, u0, u1, y0, y1, o1, paint, o0);
  };
  box(u - 1.5, u + 1.5, out - 1.5, out + 1.5, y, y + 0.06, MARBLE_EDGE);
  box(u - 0.55, u + 0.55, out - 0.55, out + 0.55, y + 0.06, y + 1.15, PLINTH_BLACK);
  box(u - 0.18, u + 0.18, out - 0.12, out + 0.12, y + 1.15, y + 2.15, BRONZE);
  box(u - 0.12, u + 0.12, out - 0.1, out + 0.1, y + 2.15, y + 2.45, BRONZE);
  // Two swept wings, the nearer one raised higher.
  box(u + 0.18, u + 0.95, out - 0.04, out + 0.04, y + 1.6, y + 2.95, BRONZE);
  box(u - 0.85, u - 0.18, out - 0.04, out + 0.04, y + 1.5, y + 2.4, BRONZE);
}

/** The glazed stair box: dark glass on a slim frame, lower than the roof edge. */
function stairBox(kit: Kit, wall: Wall, u: number): void {
  const pts: P2[] = [onWall(wall, u - 2.2, 0.1), onWall(wall, u + 2.2, 0.1), onWall(wall, u + 2.2, 2.2), onWall(wall, u - 2.2, 2.2)];
  const box = ccw(pts);
  const h = MODERN_TOP - 1.1;
  kit.prism(box, "ground", h, GLASSBOX, MODERN_PIER);
  kit.solid(box, "ground", h);
  const front: Wall = { ...wall, origin: onWall(wall, 0, 2.2) };
  kit.window(front, u, 0.3, h - 0.2, 4.2, { lit: 0.06, surround: null, frame: FRAME, opening: "curtain" });
  for (const side of [-1, 1] as const) {
    const sw = edgeWall(onWall(wall, u + side * 2.2, side > 0 ? 2.2 : 0.1), onWall(wall, u + side * 2.2, side > 0 ? 0.1 : 2.2));
    kit.window(sw, 1.05, 0.3, h - 0.2, 2.0, { lit: 0.4, surround: null, frame: FRAME, opening: "curtain" });
  }
}

/**
 * The modern Redpath Library wing (owner photos): a low flat-roofed limestone/concrete block. On the terrace face:
 * a tall glazed ground floor, a four-door entrance under a deep flat near-black canopy, and a continuous ribbon
 * storey of dark tall narrow panes in runs between slim piers (the runs step down toward the Hall), a pale roof edge.
 * Lettering is left out.
 */
function modernWing(kit: Kit, wall: Wall, length: number): void {
  const top = MODERN_TOP;
  const foot = Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, length)) - 0.4;
  const terraceFace = faces(wall, [-ACROSS[0], -ACROSS[1]], 0.7) && length >= 20;
  if (!terraceFace) {
    // Passage side and ends: pale stone with tall narrow punched windows in pairs.
    const pitch = 3.0;
    for (const centre of bays(0.6, length - 0.6, pitch)) {
      for (const [y0, y1] of [[0.9, 3.7], [5.2, 8.0]] as const) {
        if (groundAt(kit, wall, centre) > y0 - 0.2) continue;
        for (const k of [-0.5, 0.5]) kit.window(wall, centre + k * 1.1, y0, y1, 0.95, { lit: 0.3, surround: null, frame: FRAME });
      }
    }
    for (let u = 0.3; u < length; u += pitch) kit.slab(wall, u - 0.2, u + 0.2, foot, top - 0.5, 0.34, MODERN_PIER);
    for (const y of [4.3]) kit.slab(wall, 0, length, y, y + 0.4, 0.3, MODERN_PIER);
    kit.slab(wall, 0, length, top - 0.7, top, 0.5, MODERN_PIER);
    // A line of black A-frame bike racks along the foot of the passage wall.
    if (length >= 15) {
      for (let u = 2.5; u < length - 2.5; u += 1.5) {
        const g = groundAt(kit, wall, u);
        for (const k of [-1, 1] as const) kit.slab(wall, u + k * 0.3 - 0.025, u + k * 0.3 + 0.025, g, g + 0.8, 1.2, STEEL, 1.1);
        kit.slab(wall, u - 0.32, u + 0.32, g + 0.76, g + 0.81, 1.2, STEEL, 1.1);
      }
    }
    return;
  }
  const hallStart = alongAxis(onWall(wall, 0)) < alongAxis(onWall(wall, length));
  const at = (d: number): number => (hallStart ? d : length - d);
  const cell = 4.6;
  const cells = Math.floor((length - 0.4) / cell);
  const margin = (length - cells * cell) / 2;
  const doorCell = Math.round(cells * 0.45);
  const cellU = (i: number): number => at(margin + (i + 0.5) * cell);
  // Ground floor: tall glass, the four doors under a deep canopy; a pale plinth course below.
  kit.slab(wall, 0, length, foot, 0.5, 0.3, MODERN_PIER);
  for (let i = 0; i < cells; i++) {
    const u = cellU(i);
    if (i === doorCell || i === doorCell + 1) {
      for (const k of [-1, 1] as const) {
        kit.window(wall, u + k * (cell / 4), 0.15, 3.6, cell / 2 - 0.15, { lit: 0.5, surround: null, frame: FRAME, opening: "portal" });
      }
    } else {
      // Two tall panes per bay, a pale mullion between, as in the photographs.
      for (const k of [-1, 1] as const) kit.window(wall, u + k * (cell / 4 - 0.02), 1.05, 3.4, cell / 2 - 0.85, { lit: 0.08, surround: "#cfcabf", frame: FRAME, opening: "curtain" });
      kit.slab(wall, u - 0.07, u + 0.07, 0.5, 3.8, 0.3, MODERN_PIER);
      // A solid pale spandrel under the panes and a head band over them: the real ground floor is wall as much as glass.
      kit.slab(wall, u - cell / 2 + 0.14, u + cell / 2 - 0.14, 0.5, 1.05, 0.28, MODERN_PIER);
      kit.slab(wall, u - cell / 2 + 0.14, u + cell / 2 - 0.14, 3.4, 3.8, 0.28, MODERN_PIER);
    }
  }
  // The canopy: dark top, lighter underside, over the doors and a little beyond.
  const cu = (cellU(doorCell) + cellU(doorCell + 1)) / 2;
  kit.slab(wall, cu - cell - 0.2, cu + cell + 0.2, 3.62, 3.72, 2.0, CANOPY_UNDER);
  kit.slab(wall, cu - cell - 0.2, cu + cell + 0.2, 3.72, 4.0, 2.0, CANOPY);
  // A thin verdigris edge on the canopy front.
  kit.slab(wall, cu - cell - 0.2, cu + cell + 0.2, 3.7, 3.78, 2.06, COPPER, 1.98);
  // The floor band, then runs of ribbon glazing: units of four panes, runs of 1, 1, 2, 2, 3 units from the Hall end.
  kit.slab(wall, 0, length, 4.45, 5.0, 0.32, MODERN_PIER);
  const runs = [1, 1, 2, 2, 2, 3, 3];
  let cell0 = 0;
  const bounds: number[] = [0];
  for (const run of runs) {
    if (cell0 >= cells) break;
    const n = Math.min(run, cells - cell0);
    for (let k = 0; k < n; k++) {
      kit.window(wall, cellU(cell0 + k), 5.3 - 0.359 * 6, 5.3 - 0.359 * 6 + 6, cell - 0.05, { lit: 0.1, surround: null, frame: FRAME, opening: "ribbon" });
    }
    cell0 += n;
    bounds.push(cell0);
  }
  for (const b of bounds) {
    const u = at(margin + b * cell);
    // Broad pale piers between the runs of ribbon glazing: the wall carries as much of the upper floor as the glass.
    kit.slab(wall, u - 0.5, u + 0.5, 0.5, top - 0.6, 0.34, MODERN_PIER);
  }
  // Pale slim piers at every ground-floor bay too.
  for (let i = 0; i <= cells; i++) {
    const u = at(margin + i * cell);
    kit.slab(wall, u - 0.14, u + 0.14, 0.5, 4.45, 0.26, MODERN_PIER);
  }
  // The roof edge: a pale concrete fascia with a slight overhang.
  kit.slab(wall, 0, length, top - 0.75, top, 0.5, MODERN_PIER);
  stairBox(kit, wall, at(margin + (cells - 1.2) * cell));
  terrace(kit, wall, length);
}

/** A ring pulled in by `d` along each corner's bisector; fine for the small distances used here. */
function inset(poly: readonly P2[], d: number): P2[] {
  const ring = ccw(poly);
  return ring.map((p, i) => {
    const a = edgeWall(ring[(i + ring.length - 1) % ring.length]!, p);
    const b = edgeWall(p, ring[(i + 1) % ring.length]!);
    const [nx, nz] = [a.out[0] + b.out[0], a.out[1] + b.out[1]];
    const len = Math.hypot(nx, nz) || 1;
    const k = Math.min(2, 1 / Math.max(0.5, (nx * a.out[0] + nz * a.out[1]) / len));
    return [p[0] - (nx / len) * d * k, p[1] - (nz / len) * d * k] as const;
  });
}

/** The stone wing: plinth, string courses, round-headed top windows, a corbelled cornice. */
function lowWing(kit: Kit, wall: Wall, length: number): void {
  const top = LIBRARY_HEIGHT.low;
  const foot = Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, length)) - 0.4;
  const centres = bays(0.5, length - 0.5, 3.6);
  // Long McTavish-facing walls get a slightly proud arched entrance bay (Commons campus_12 / rear views).
  const doorAt = length >= 18 && Math.abs(wall.out[0] * AXIS[0] + wall.out[1] * AXIS[1]) < 0.5 ? length * 0.42 : -1;
  for (const centre of centres) {
    if (doorAt > 0 && Math.abs(centre - doorAt) < 1.6) continue;
    for (const y of [0.9, 4.8]) {
      if (groundAt(kit, wall, centre) > y - 0.2) continue;
      kit.window(wall, centre, y, y + 2.6, 1.3, { lit: 0.5, surround: "#d2c8b4", frame: FRAME });
      // Romanesque round heads on every floor: a glazed fanlight inside a stone ring.
      kit.halfDisc(wall, centre, y + 2.6, 0.82, 0.12, TRIM, 6);
      kit.halfDisc(wall, centre, y + 2.6, 0.62, 0.16, UNDER, 6);
    }
    if (groundAt(kit, wall, centre) < 8.6) {
      kit.window(wall, centre, 8.8, 10.6, 1.3, { lit: 0.5, surround: "#d2c8b4", frame: FRAME });
      kit.halfDisc(wall, centre, 10.6, 0.7, 0.12, TRIM, 6);
      kit.halfDisc(wall, centre, 10.6, 0.55, 0.16, UNDER, 6);
    }
  }
  if (doorAt > 0 && groundAt(kit, wall, doorAt) < 1.2) {
    kit.slab(wall, doorAt - 2.1, doorAt + 2.1, foot, 5.4, 0.55, PLINTH);
    kit.panel(wall, doorAt - 1.55, doorAt + 1.55, 0.35, 4.6, 0.22, UNDER);
    kit.halfDisc(wall, doorAt, 4.6, 1.55, 0.22, TRIM, 8);
    kit.halfDisc(wall, doorAt, 4.6, 1.25, 0.28, UNDER, 8);
    kit.slab(wall, doorAt - 2.1, doorAt + 2.1, 5.3, 5.55, 0.6, TRIM);
  }
  // The gable: a wide stone gable over a group of five tall arched windows, centred on the entrance bay.
  if (doorAt > 0) {
    const g0 = doorAt - 7.2;
    const g1 = doorAt + 7.2;
    kit.slab(wall, g0, g1, top - 5.6, top, 0.62, WALL);
    const front: Wall = { ...wall, origin: onWall(wall, 0, 0.62) };
    for (let k = -2; k <= 2; k++) {
      const u = doorAt + k * 2.3;
      const h = k === 0 ? 6.2 : k % 2 === 0 ? 5.6 : 5.0;
      kit.window(front, u, top - 5.2, top - 5.2 + h - 0.8, 1.2, { lit: 0.5, surround: null, frame: FRAME });
      // Nested Romanesque arch mouldings over the five tall lights.
      kit.halfDisc(front, u, top - 5.2 + h - 0.8, 1.05, 0.02, TRIM, 8);
      kit.halfDisc(front, u, top - 5.2 + h - 0.8, 0.66, 0.05, UNDER, 8);
    }
    kit.pediment(wall, g0, g1, top, 7.4, 0.62, WALL, TRIM, 0.4);
    // The polygonal copper-coned bay beside the gable (the photograph's round bay), standing proud of the wall.
    cornerTurret(kit, onWall(wall, doorAt + 10.2, 0.4), 3.1, 6.4, top + 1.4, WALL, COPPER, TRIM, top + 9.6, 8);
  }
  // Stone plinth, then two string courses.
  kit.slab(wall, 0, length, foot, 1.25, 0.38, PLINTH);
  kit.slab(wall, 0, length, 1.25, 1.5, 0.42, TRIM);
  for (const y of [4.3, 8.2]) kit.slab(wall, 0, length, y, y + 0.3, 0.3, TRIM);
  // A corbel table under the eaves, then the roof edge.
  dentils(kit, wall, 0.3, length - 0.3, top - 1.6, TRIM, 1.4, 0.45, 0.42);
  kit.slab(wall, 0, length, top - 1.1, top - 0.6, 0.55, TRIM);
  kit.slab(wall, 0, length, top - 0.6, top, 0.35, COPPER);
}

/** A slate roof round the edge of the wing over a flat deck. */
function roofline(kit: Kit, outline: readonly P2[]): void {
  const { low } = LIBRARY_HEIGHT;
  const ring = ccw(outline);
  const inner = inset(ring, 2.6);
  const rise = 4.4;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const [c, d] = [inner[(i + 1) % ring.length]!, inner[i]!];
    const wall = edgeWall(a, b);
    kit.quad([[a[0], low, a[1]], [b[0], low, b[1]], [c[0], low + rise, c[1]], [d[0], low + rise, d[1]]], [wall.out[0], 1, wall.out[1]], SLATE);
    // No dormers: the real roofs carry none; the gable and the copper-coned bay are the features.
  });
  kit.cap(inner, low + rise, DECK);
}

/**
 * The two links that bridge the McTavish passage between McLennan and the library wing (the mapped way/1178322498 and
 * way/1178322499, otherwise drawn as brick boxes): a weathered concrete underbeam, a band of dark glass looking along
 * the passage and a concrete top, raised so that the passage runs under them with no collision.
 */
const BRIDGES = ["way/1178322498", "way/1178322499"] as const;

function bridge(kit: Kit, ring: readonly P2[]): void {
  const [y0, y1, y2, y3] = [1.1, 2.5, 4.7, 6.4];
  kit.prism(ring, y0, y1, BRIDGE, BRIDGE, BRIDGE);
  kit.prism(ring, y1, y2, GLASSBOX, null);
  kit.prism(ring, y2, y3, BRIDGE_TOP, BRIDGE_TOP, BRIDGE);
  ring.forEach((a, i) => {
    const wall = edgeWall(a, ring[(i + 1) % ring.length]!);
    // The passage runs along the long way; the glass shows on the two ends that look down it.
    if (wall.length < 6 || wall.length > 9) return;
    kit.window(wall, wall.length / 2, y1 + 0.15, y2 - 0.15, wall.length - 0.8, { lit: 0.3, surround: null, frame: FRAME, opening: "curtain" });
  });
}

export const libraries: Landmark = {
  name: "libraries",
  replaces: ["way/19912993", "way/20168923", ...BRIDGES],
  build(kit) {
    kit.frame("libraries");
    const find = (id: string) => kit.world.buildings.find((building) => building.id === id)!;

    // McLennan: heights run from the ground along its western side.
    kit.datum = 0;
    const mclennan = kit.outline(find("way/19912993"));
    kit.datum = kit.ground([-60, 47]);
    const { tower, low } = LIBRARY_HEIGHT;
    kit.mass(mclennan, tower, RECESS, DECK);
    mclennan.forEach((a, i) => {
      const wall = edgeWall(a, mclennan[(i + 1) % mclennan.length]!);
      if (isServicePointFace(wall)) servicePointClad(kit, wall);
      else if (wall.length >= 3) brutalist(kit, wall, wall.length, i);
      else kit.panel(wall, 0, wall.length, kit.ground(a) - 0.4, tower, 0.12, PIER);
    });
    // One unbroken McTavish pavilion (campus_12): piers, glazing, canopy.
    servicePoint(kit, SERVICE_POINT);
    // Plant rooms of different heights break the roofline.
    for (const [s0, s1, d0, d1, rise] of [[-48, -34, 50, 66, 3.6], [-34, -22, 53, 63, 2], [-22, -15, 51, 60, 4.4]] as const) {
      kit.box(s0, s1, d0, d1, tower, tower + rise, CONCRETE, DECK);
      kit.box(s0 - 0.3, s1 + 0.3, d0 - 0.3, d1 + 0.3, tower + rise, tower + rise + 0.35, BAND, SNOW);
      // A smaller tier set back on top, so that the roof reads as terraces.
      kit.box(s0 + 2.5, s1 - 2.5, d0 + 2.5, d1 - 2.5, tower + rise + 0.35, tower + rise + 2.2, CONCRETE, DECK);
      kit.box(s0 + 2.2, s1 - 2.2, d0 + 2.2, d1 - 2.2, tower + rise + 2.2, tower + rise + 2.5, BAND, SNOW);
      // A copper hip roof over each penthouse, with a pale eaves course under it.
      kit.hipRoof(s0 + 2.2, s1 - 2.2, d0 + 2.2, d1 - 2.2, tower + rise + 2.5, 2.2 + rise * 0.3, COPPER);
    }

    const redpath: P2[] = kit.outline(find("way/20168923"));
    kit.datum = 0;
    kit.datum = kit.ground([-100, -2]);
    // The modern library wing (east of the join) and the Romanesque east end (west of it).
    const east = clipRing(redpath, true);
    const west = clipRing(redpath, false);
    kit.mass(east, LIBRARY_HEIGHT.modern, MODERN, DECK);
    east.forEach((a, i) => {
      const wall = edgeWall(a, east[(i + 1) % east.length]!);
      const mid = onWall(wall, wall.length / 2);
      if (Math.abs(alongAxis(mid) - SPLIT) < 0.5 && wall.length > 10) return;
      if (wall.length >= 4) modernWing(kit, wall, wall.length);
    });
    kit.mass(west, low, WALL, DECK);
    west.forEach((a, i) => {
      const wall = edgeWall(a, west[(i + 1) % west.length]!);
      const mid = onWall(wall, wall.length / 2);
      if (Math.abs(alongAxis(mid) - SPLIT) < 0.5) return;
      if (wall.length >= 4) lowWing(kit, wall, wall.length);
    });
    roofline(kit, west);
    for (const id of BRIDGES) bridge(kit, kit.outline(find(id)));
    // No tower here: the slate pyramid tower belongs to Redpath Hall (way/20168924, hall.ts).
  },
};
