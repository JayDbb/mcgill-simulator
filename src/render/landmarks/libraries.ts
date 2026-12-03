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

const CONCRETE: Paint = stone("concrete", "#76828f");
const BAND: Paint = stone("concrete", "#ccd7e2");
const PIER: Paint = stone("concrete", "#dde7f0");
const RECESS: Paint = { surface: "concrete", color: "#80899a" };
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
/** FEAT-215.14: pale limestone cladding on the Service Point / McTavish corner. */
const LIMESTONE: Paint = { surface: "smooth", color: "#b4ab9d", kind: KIND.bare };
const LIMESTONE_BAND: Paint = { surface: "smooth", color: "#c4bcae", kind: KIND.bare };
/** The Service Point's timber bench-planter and its red door header (no lettering). */
const TIMBER: Paint = { surface: "flat", color: "#6e5645", kind: KIND.bare };
const HEADER: Paint = { surface: "flat", color: "#cf4a2c", kind: KIND.bare };
/** The modern Redpath Library wing: warm grey concrete and limestone, dark glass, green-copper roof edge. */
const MODERN: Paint = stone("concrete", "#c9c3b6");
const MODERN_PIER: Paint = stone("concrete", "#d9d4c8");
const GLASSBOX: Paint = { surface: "smooth", color: "#46606a", kind: KIND.bare };
const CANOPY: Paint = { surface: "flat", color: "#4a4e56" };

const groundAt = (kit: Kit, wall: Wall, u: number): number =>
  kit.ground([wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u]);

/**
 * Continuous McTavish pavilion face (Commons campus_12). The OSM outline steps; a single
 * wall keeps limestone, piers, glazing and canopy unbroken. out faces west toward McTavish.
 */
const SERVICE_POINT = edgeWall([-64.2, 52.6], [-45.2, 24.8]);

/** Footprint edges under the pavilion — clad only; glazing lives on SERVICE_POINT. */
function isServicePointFace(wall: Wall & { length: number }): boolean {
  const midZ = wall.origin[1]! + (wall.along[1]! * wall.length) / 2;
  const midX = wall.origin[0]! + (wall.along[0]! * wall.length) / 2;
  const facesMctavish = wall.out[0]! < -0.5 && wall.length >= 2.4 && midZ >= 16 && midZ <= 55 && midX < -40;
  const facesSherbrooke = wall.out[1]! < -0.5 && wall.length >= 2.4 && midX >= -50 && midX <= -32 && midZ < 25;
  return facesMctavish || facesSherbrooke;
}

/** Pale limestone infill on stepped outline edges so the tower mass does not show through. */
function servicePointClad(kit: Kit, wall: Wall & { length: number }): void {
  const top = 11.0;
  const foot = Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, wall.length)) - 0.25;
  kit.panel(wall, 0, wall.length, foot, top, 0.06, LIMESTONE);
}

/**
 * FEAT-215.14: two-storey pale limestone pavilion — stone piers, large ground lights, upper ribbon
 * of tall narrow windows, flat dark canopy over the doors. Tower floors above stay concrete.
 * Matches Commons campus_12 (omit banners and lettering).
 */
function servicePoint(kit: Kit, wall: Wall & { length: number }): void {
  const top = 11.0;
  const mid = 5.4;
  const foot = Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, wall.length)) - 0.25;
  const count = Math.max(6, Math.round(wall.length / 3.15));
  const width = wall.length / count;
  const pierHalf = 0.38;
  const pierDepth = 0.45;
  const doorBay = Math.floor(count * 0.68);

  // Backdrop behind glazing (kit.window sits at out≈0.14 — keep this panel shallower).
  kit.panel(wall, 0, wall.length, foot, top, 0.04, LIMESTONE);
  kit.slab(wall, 0, wall.length, foot, foot + 0.85, 0.28, LIMESTONE_BAND);
  kit.slab(wall, 0, wall.length, mid - 0.12, mid + 0.35, 0.28, LIMESTONE_BAND);
  kit.slab(wall, 0, wall.length, top - 0.35, top, 0.3, LIMESTONE_BAND);

  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    const glassW = width - 2 * pierHalf - 0.2;
    const door = i === doorBay || i === doorBay - 1;
    if (door) {
      kit.window(wall, u, 0.2, mid - 0.25, glassW, {
        lit: 0.35, surround: null, frame: FRAME, opening: "portal",
      });
    } else {
      kit.window(wall, u, 0.55, mid - 0.35, glassW, {
        lit: 0.28, surround: null, frame: FRAME, opening: "pane",
      });
    }
    kit.window(wall, u, mid + 0.45, top - 0.45, glassW * 0.92, {
      lit: 0.22, surround: null, frame: FRAME, opening: "pane",
    });
  }
  for (let i = 0; i <= count; i++) {
    const u = Math.min(wall.length - 0.1, Math.max(0.1, i * width));
    const strip = ccw([
      onWall(wall, u - pierHalf, -0.04),
      onWall(wall, u + pierHalf, -0.04),
      onWall(wall, u + pierHalf, pierDepth),
      onWall(wall, u - pierHalf, pierDepth),
    ]);
    kit.prism(strip, foot + 0.8, top - 0.3, LIMESTONE_BAND);
  }

  const doorU = (doorBay + 0.5) * width;
  // A long timber bench-planter runs along the foot of the glass, broken at the doors and following the ground.
  for (let u0 = 0.4; u0 < wall.length - 1; u0 += 3) {
    const u1 = Math.min(wall.length - 0.4, u0 + 2.9);
    const mid = (u0 + u1) / 2;
    if (Math.abs(mid - doorU) < 3.2) continue;
    const g = groundAt(kit, wall, mid);
    kit.slab(wall, u0, u1, g - 0.5, g + 0.6, 1.25, TIMBER);
  }
  // The red fascia under the entrance canopy.
  kit.slab(wall, Math.max(0.3, doorU - 3.2), Math.min(wall.length - 0.3, doorU + 3.2), mid - 0.75, mid - 0.3, 1.56, HEADER, 1.42);
  const canopy0 = Math.max(0.3, doorU - 3.2);
  const canopy1 = Math.min(wall.length - 0.3, doorU + 3.2);
  kit.slab(wall, canopy0, canopy1, mid - 0.35, mid - 0.05, 1.5, CANOPY);
  const canopy2 = Math.max(0.3, wall.length * 0.28 - 2.4);
  const canopy3 = Math.min(wall.length - 0.3, wall.length * 0.28 + 2.4);
  kit.slab(wall, canopy2, canopy3, mid - 0.35, mid - 0.05, 1.35, CANOPY);
  for (const side of [-1, 1] as const) {
    const u = doorU + side * 2.7;
    if (u > 0.4 && u < wall.length - 0.4) {
      kit.slab(wall, u - 0.16, u + 0.16, foot + 0.1, mid - 0.35, 1.3, LIMESTONE);
    }
  }

  kit.slab(wall, 0, wall.length, top, LIBRARY_HEIGHT.tower, 0.06, CONCRETE);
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
  { out: 2, from: 1, rise: 2.2 },
  { out: 1.1, from: 0, rise: 0.4 },
  { out: 2, from: 0, rise: 3.4 },
  { out: 1.1, from: 2, rise: 1.1 },
] as const;

/** Narrow ribbon windows deep under snow-covered sunshades, on one storey of one bay. */
function ribbon(kit: Kit, wall: Wall, u0: number, u1: number, y: number, out: number): void {
  const face: Wall = { ...wall, origin: onWall(wall, 0, out) };
  const columns = Math.max(1, Math.floor((u1 - u0 - 0.3) / 1.05));
  const width = (u1 - u0 - 0.3) / columns;
  for (let i = 0; i < columns; i++) {
    kit.window(face, u0 + 0.15 + (i + 0.5) * width, y + 1.5, y + LIBRARY_HEIGHT.storey - 0.55, width - 0.12,
      { lit: 0.38, surround: null, frame: FRAME });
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
    const top = tower + [0.5, 1.5, 0.2, 1][(i + phase) % 4]!;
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

/**
 * The modern Redpath Library wing (owner photos: low flat-roofed limestone and concrete block, ribbon
 * window bands between pale piers, a deep dark canopy over the entrance, a tall glazed stair box and a
 * green-copper roof edge along the upper terrace). Lettering is left out.
 */
function modernWing(kit: Kit, wall: Wall, length: number): void {
  const top = LIBRARY_HEIGHT.modern;
  const foot = Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, length)) - 0.4;
  const terrace = faces(wall, [-ACROSS[0], -ACROSS[1]], 0.7) && length >= 20;
  const pitch = 3.3;
  const centres = bays(0.6, length - 0.6, pitch);
  const doorAt = terrace ? length * 0.66 : -1;
  const stairAt = terrace ? length * 0.3 : -1;
  kit.slab(wall, 0, length, foot, 1.0, 0.3, MODERN_PIER);
  for (const centre of centres) {
    if (doorAt > 0 && Math.abs(centre - doorAt) < 2.6) continue;
    if (stairAt > 0 && Math.abs(centre - stairAt) < 3) continue;
    for (const [y0, y1] of [[1.2, 4.0], [5.0, 7.3], [8.2, 10.4]] as const) {
      if (groundAt(kit, wall, centre) > y0 - 0.2) continue;
      kit.window(wall, centre, y0, y1, pitch - 0.55, { lit: 0.45, surround: null, frame: FRAME });
    }
  }
  // Pale pier at every joint, and string bands at each floor.
  for (let u = 0.3; u < length; u += pitch) kit.slab(wall, u - 0.3, u + 0.3, foot, top - 0.3, 0.38, MODERN_PIER);
  for (const y of [4.3, 7.6]) kit.slab(wall, 0, length, y, y + 0.32, 0.34, MODERN_PIER);
  if (doorAt > 0 && groundAt(kit, wall, doorAt) < 1.5) {
    kit.window(wall, doorAt, 0.35, 3.9, 4.2, { lit: 0.5, surround: null, frame: FRAME, opening: "portal" });
    kit.slab(wall, doorAt - 3.4, doorAt + 3.4, 4.0, 4.5, 2.4, CANOPY);
    kit.slab(wall, doorAt - 3.4, doorAt + 3.4, 4.5, 4.8, 0.3, GLASSBOX);
  }
  if (stairAt > 0) {
    const box = ccw([onWall(wall, stairAt - 2.4, 0.1), onWall(wall, stairAt + 2.4, 0.1), onWall(wall, stairAt + 2.4, 2.4),
      onWall(wall, stairAt - 2.4, 2.4)]);
    kit.prism(box, foot, top + 1.2, GLASSBOX, MODERN_PIER);
    const front: Wall = { ...wall, origin: onWall(wall, 0, 2.4) };
    kit.window(front, stairAt, 0.4, top + 0.6, 4.2, { lit: 0.55, surround: null, frame: FRAME, opening: "pane" });
  }
  // Roof edge: a green-copper fascia on a pale parapet.
  kit.slab(wall, 0, length, top - 1.0, top - 0.5, 0.45, MODERN_PIER);
  kit.slab(wall, 0, length, top - 0.5, top + 0.15, 0.3, COPPER);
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

export const libraries: Landmark = {
  name: "libraries",
  replaces: ["way/19912993", "way/20168923"],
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
    // No tower here: the slate pyramid tower belongs to Redpath Hall (way/20168924, hall.ts).
  },
};
