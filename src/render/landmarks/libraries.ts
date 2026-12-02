/**
 * The McLennan and Redpath library complex (FEAT-102.5), modelled by hand: a cool grey
 * concrete tower of stepped bays and snow-covered sunshades over a recessed ground floor,
 * with a broken roofline and copper penthouse roofs, beside a brick Redpath wing: stone plinth, string courses,
 * round-headed windows, a corbelled cornice, slate dormers and a pinnacled tower.
 *
 * Plans are the OSM outlines of way/19912993 and way/20168923. The look of each is read by
 * eye from openly licensed photographs (docs/provenance/landmark-references.json) that show
 * only some sides; the same treatment is repeated on the others, so most of this is a guess,
 * as are the heights, storey counts and entrances. Banners and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { bays, ccw, edgeWall, ngon, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import { roundArch, spire } from "./stonework.ts";
import { dentils } from "./ornament.ts";
import type { Landmark } from "./landmark.ts";
import { PALETTE } from "../tokens.ts";

export const LIBRARY_HEIGHT = { lobby: 7, storey: 3.7, storeys: 6, tower: 30.3, low: 12.4 } as const;

const CONCRETE: Paint = stone("concrete", "#76828f");
const BAND: Paint = stone("concrete", "#ccd7e2");
const PIER: Paint = stone("concrete", "#dde7f0");
const RECESS: Paint = { surface: "concrete", color: "#3f444c" };
const SNOW: Paint = { surface: "smooth", color: PALETTE.snowLight, kind: KIND.bare };
const COPPER: Paint = { surface: "copper", kind: KIND.bare };
const BRICK: Paint = brick("#b88470");
const PLINTH: Paint = { surface: "rusticated", color: "#aaa79d" };
const TRIM: Paint = { surface: "smooth", color: "#c3b9a4" };
const SLATE: Paint = { surface: "slate", color: "#bcc3d6" };
const UNDER: Paint = { surface: "smooth", color: "#232a33", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#5f636a";

const groundAt = (kit: Kit, wall: Wall, u: number): number =>
  kit.ground([wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u]);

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

/** The brick wing: stone plinth, string courses, round-headed top windows, a corbelled cornice. */
function lowWing(kit: Kit, wall: Wall, length: number): void {
  const top = LIBRARY_HEIGHT.low;
  const foot = Math.min(groundAt(kit, wall, 0), groundAt(kit, wall, length)) - 0.4;
  const centres = bays(0.5, length - 0.5, 3.6);
  for (const centre of centres) {
    for (const y of [0.9, 4.8]) {
      if (groundAt(kit, wall, centre) > y - 0.2) continue;
      kit.window(wall, centre, y, y + 2.6, 1.3, { lit: 0.5, surround: null, frame: FRAME });
      kit.slab(wall, centre - 0.85, centre + 0.85, y + 2.65, y + 2.85, 0.2, TRIM);
    }
    if (groundAt(kit, wall, centre) < 8.6) {
      kit.window(wall, centre, 8.8, 10.6, 1.3, { lit: 0.5, surround: null, frame: FRAME });
      kit.halfDisc(wall, centre, 10.6, 0.7, 0.12, TRIM, 6);
      kit.halfDisc(wall, centre, 10.6, 0.55, 0.16, UNDER, 6);
    }
  }
  // Stone plinth, then two string courses.
  kit.slab(wall, 0, length, foot, 1.1, 0.3, PLINTH);
  kit.slab(wall, 0, length, 1.1, 1.3, 0.38, TRIM);
  for (const y of [4.3, 8.2]) kit.slab(wall, 0, length, y, y + 0.3, 0.3, TRIM);
  // A corbel table under the eaves, then the roof edge.
  dentils(kit, wall, 0.3, length - 0.3, top - 1.6, TRIM, 1, 0.45, 0.42);
  kit.slab(wall, 0, length, top - 1.1, top - 0.6, 0.55, TRIM);
  kit.slab(wall, 0, length, top - 0.6, top, 0.35, TRIM);
}

/** The tower on a wing: a square brick shaft with belts, a round-headed belfry, pinnacles and a pyramid roof. */
function bellTower(kit: Kit, wall: Wall & { length: number }, u: number): void {
  const half = 2.8;
  const [shaft, belfry, cap] = [24.4, 20.6, 30];
  const plan = ccw([onWall(wall, u - half, -0.6), onWall(wall, u + half, -0.6), onWall(wall, u + half, 2.4), onWall(wall, u - half, 2.4)]);
  kit.prism(plan, "ground", shaft, BRICK, TRIM, TRIM);
  kit.solid(plan, "ground", shaft);
  plan.forEach((a, k) => {
    const w = edgeWall(a, plan[(k + 1) % 4]!);
    kit.slab(w, 0, w.length, kit.footing(plan) + 0.1, 1.4, 0.2, PLINTH);
    for (const y of [7.4, 14.2, belfry - 0.6]) kit.slab(w, 0, w.length, y, y + 0.35, 0.25, TRIM);
    // Narrow lights in the shaft and a round-headed pair in the belfry, on the two broad faces.
    if (w.length > 4) {
      for (const y of [4, 10.4]) kit.window(w, w.length / 2, y, y + 2.2, 0.8, { lit: 0.5, surround: "#cdc4b0", frame: FRAME });
      for (const du of [-0.9, 0.9]) roundArch(kit, w, w.length / 2 + du, belfry, belfry + 2.6, 0.9, TRIM, { lit: 0.5, frame: FRAME });
    }
    kit.slab(w, 0, w.length, shaft - 1.2, shaft - 0.7, 0.5, TRIM);
    kit.slab(w, 0, 0.5, 1.4, shaft - 1.2, 0.18, TRIM);
  });
  // A pinnacle at each corner, and the pyramid with a finial.
  for (const p of plan) {
    kit.prism(ngon(p[0], p[1], 0.42, 4, Math.PI / 4), shaft, shaft + 1.1, TRIM, TRIM, null);
    spire(kit, ngon(p[0], p[1], 0.45, 4, Math.PI / 4), shaft + 1.1, shaft + 2.2, SLATE);
  }
  const cs = plan.reduce((n, p) => n + p[0], 0) / 4;
  const cd = plan.reduce((n, p) => n + p[1], 0) / 4;
  spire(kit, inset(plan, 0.25), shaft + 0.3, cap, SLATE);
  kit.prism(ngon(cs, cd, 0.12, 4), cap, cap + 1.2, TRIM, TRIM, null);
}

/** A slate roof round the edge of the wing, with gabled dormers, over a flat deck. */
function roofline(kit: Kit, outline: readonly P2[]): void {
  const { low } = LIBRARY_HEIGHT;
  const ring = ccw(outline);
  const inner = inset(ring, 2.6);
  const rise = 2.6;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const [c, d] = [inner[(i + 1) % ring.length]!, inner[i]!];
    const wall = edgeWall(a, b);
    kit.quad([[a[0], low, a[1]], [b[0], low, b[1]], [c[0], low + rise, c[1]], [d[0], low + rise, d[1]]], [wall.out[0], 1, wall.out[1]], SLATE);
    if (wall.length < 7) return;
    for (const u of bays(1.8, wall.length - 1.8, 7.2)) {
      // A small gabled dormer with a window, standing on the slope.
      const shell = ccw([onWall(wall, u - 0.9, -0.4), onWall(wall, u + 0.9, -0.4), onWall(wall, u + 0.9, -1.8), onWall(wall, u - 0.9, -1.8)]);
      kit.prism(shell, low + 0.5, low + 2.4, BRICK, SLATE, null);
      const face: Wall = { ...wall, origin: onWall(wall, 0, -0.4) };
      kit.window(face, u, low + 0.8, low + 2.2, 0.8, { lit: 0.5, surround: "#cdc4b0", frame: FRAME });
      kit.pediment(face, u - 1.05, u + 1.05, low + 2.4, 1, 0.02, BRICK, TRIM, 0.18);
    }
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
      if (wall.length >= 3) brutalist(kit, wall, wall.length, i);
      else kit.panel(wall, 0, wall.length, kit.ground(a) - 0.4, tower, 0.12, PIER);
    });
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
    kit.mass(redpath, low, BRICK, DECK);
    let longest = 0;
    redpath.forEach((a, i) => {
      const wall = edgeWall(a, redpath[(i + 1) % redpath.length]!);
      if (wall.length >= 4) lowWing(kit, wall, wall.length);
      if (wall.length > edgeWall(redpath[longest]!, redpath[(longest + 1) % redpath.length]!).length) longest = i;
    });
    roofline(kit, redpath);
    // The tower stands out from the middle of the long front.
    const front = edgeWall(redpath[longest]!, redpath[(longest + 1) % redpath.length]!);
    bellTower(kit, front, front.length * 0.45);
  },
};
