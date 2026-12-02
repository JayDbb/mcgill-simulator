/**
 * The McLennan and Redpath library complex (FEAT-102.5), modelled by hand: a cool grey
 * concrete tower of stepped bays and snow-covered sunshades over a recessed ground floor,
 * with a broken roofline, beside a low limestone wing with long window
 * groups and a copper edge.
 *
 * Plans are the OSM outlines of way/19912993 and way/20168923. The look of each is read by
 * eye from openly licensed photographs (docs/provenance/landmark-references.json) that show
 * only some sides; the same treatment is repeated on the others, so most of this is a guess,
 * as are the heights, storey counts and entrances. Banners and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { bays, ccw, edgeWall, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { PALETTE } from "../tokens.ts";

export const LIBRARY_HEIGHT = { lobby: 7, storey: 3.7, storeys: 6, tower: 30.3, low: 12.4 } as const;

const CONCRETE: Paint = stone("concrete", "#76828f");
const BAND: Paint = stone("concrete", "#ccd7e2");
const PIER: Paint = stone("concrete", "#dde7f0");
const RECESS: Paint = { surface: "concrete", color: "#3f444c" };
const SNOW: Paint = { surface: "smooth", color: PALETTE.snowLight, kind: KIND.bare };
const LIMESTONE: Paint = stone("greystone", "#eee4cf");
const COPPER: Paint = { surface: "copper", kind: KIND.bare };
const UNDER: Paint = { surface: "smooth", color: "#232a33", kind: KIND.bare };
const CANOPY: Paint = { surface: "smooth", color: "#2c2824", kind: KIND.bare };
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
    kit.slab(wall, u - 0.36, u + 0.36, top, top + 0.1, 1.05, SNOW);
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

/** Two and three storeys of long mullioned window groups under a copper edge. */
function lowWing(kit: Kit, wall: Wall, length: number): void {
  const top = LIBRARY_HEIGHT.low;
  for (const centre of bays(0.4, length - 0.4, 5.2)) {
    for (const y of [0.8, 4.7, 8.6]) {
      if (groundAt(kit, wall, centre) > y - 0.2) continue;
      for (const offset of [-1.5, -0.5, 0.5, 1.5]) {
        kit.window(wall, centre + offset, y, y + 2.7, 0.92, { lit: 0.5, surround: null, frame: FRAME });
      }
      kit.slab(wall, centre - 2.15, centre + 2.15, y - 0.2, y, 0.28, LIMESTONE);
    }
  }
  kit.slab(wall, 0, length, 4, 4.3, 0.3, CANOPY);
  // Concrete terraces between the storeys with snow on them, each over a band of shadow.
  for (const y of [4.45, 8.35]) {
    ledge(kit, wall, 0, length, y, 0.3, 1.1);
  }
  kit.panel(wall, 0, length, top - 1.9, top - 0.35, 0.34, UNDER);
  kit.slab(wall, 0, length, top - 0.35, top + 0.35, 0.8, COPPER);
  // Solid piers between the window groups give the wing its heavy, ribbed look.
  const groups = bays(0.4, length - 0.4, 5.2);
  for (const centre of groups) {
    for (const u of centre === groups[0] ? [centre - 2.6, centre + 2.6] : [centre + 2.6]) {
      if (u > 0.3 && u < length - 0.3) kit.slab(wall, u - 0.2, u + 0.2, groundAt(kit, wall, u) - 0.2, top - 0.35, 0.45, PIER);
    }
  }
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
    }

    const redpath: P2[] = kit.outline(find("way/20168923"));
    kit.datum = 0;
    kit.datum = kit.ground([-100, -2]);
    kit.mass(redpath, low, LIMESTONE, DECK);
    redpath.forEach((a, i) => {
      const wall = edgeWall(a, redpath[(i + 1) % redpath.length]!);
      if (wall.length >= 4) lowWing(kit, wall, wall.length);
    });
  },
};
