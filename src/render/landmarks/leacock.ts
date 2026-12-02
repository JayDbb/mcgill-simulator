/**
 * The Leacock Building (FEAT-102.6), modelled by hand: a tall precast grid of many narrow
 * windows between cream fins, under a steep pale green mansard with standing seams, with a
 * projecting window bay on the south-east end.
 *
 * Plan: the OSM outline of way/19912994, split into a tower and a low northern part. Storey
 * count, fin rhythm and the mansard are read by eye from openly licensed photographs
 * (docs/provenance/landmark-references.json). All heights are estimates: the elevation data
 * rejected this footprint, and the height of the low northern part is a guess.
 */
import { KIND } from "../facades/geometry.ts";
import { ARTS_AXIS } from "./arts.ts";
import { bays, ccw, edgeWall, rect, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";

export const LEACOCK_HEIGHT = { lobby: 4.2, storey: 3.5, storeys: 6, eave: 26.4, mansard: 31, low: 11 } as const;

/** The window bay on the south-east end, part of the tower's outline. */
export const LEACOCK_BAY: readonly P2[] = [[-65.2, -179.4], [-64.7, -178.2], [-58.4, -178.2], [-57.3, -179.4]];
const TOWER: readonly P2[] = [
  [-72.7, -216.2], [-72.7, -179.4], ...LEACOCK_BAY, [-50.6, -179.4], [-50.6, -216.2],
];
const NORTH: readonly P2[] = [
  [-72.7, -216.2], [-58.3, -216.2], [-53.2, -221.6], [-15.6, -222], [-16.1, -261.8], [-25.3, -255], [-45.3, -239.4],
  [-45.3, -229.8], [-54, -230], [-66.5, -216.6],
];

const PRECAST: Paint = stone("concrete", "#fbefd2");
const FIN: Paint = { ...stone("smooth", "#eadcb4", 0.6), kind: KIND.bare };
/** The low wing roof: pale green copper, standing-seam sheet. */
const WING_ROOF: Paint = { surface: "copper", color: "#9cc9b0", kind: KIND.bare };
const GLASS_WALL: Paint = { surface: "concrete", color: "#a89c82" };
/** Lighter panels under the bay's panes. */
const SPANDREL: Paint = { surface: "smooth", color: "#e3d6b4", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
/** The low wing is a flat gravel roof (default surface, so snow settles on it), not a bare green sheet. */
const WING_DECK: Paint = { surface: "flat", color: "#a29e96" };
/** Weathered pale copper; the standing seams are drawn as ribs. */
const COPPER: Paint = { surface: "smooth", color: "#8dbba4", kind: KIND.bare };
const SEAM: Paint = { surface: "smooth", color: "#b4d8c4", kind: KIND.bare };
const RIDGE: Paint = { surface: "smooth", color: "#76a38c", kind: KIND.bare };
const FRAME = "#807a70";

const BAY = 1.12;

/** Many narrow windows between deep cream fins, one grid for each storey. */
function grid(kit: Kit, wall: Wall, length: number, skip: (u: number) => boolean = () => false): void {
  const { lobby, storey, storeys, eave } = LEACOCK_HEIGHT;
  const columns = bays(0.2, length - 0.2, BAY);
  if (!columns.length) return;
  const ground = (u: number): number => kit.ground([wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u]);
  const below = (u: number, y: number): boolean => ground(u) < y - 0.2;
  const top = lobby + storey * storeys;
  columns.forEach((u, index) => {
    for (let k = 0; k < storeys; k++) {
      const y = lobby + k * storey;
      if (!skip(u) && below(u, y + 0.6)) {
        kit.window(wall, u, y + 0.55, y + storey - 0.25, 0.68, { lit: 0.3, surround: null, frame: FRAME });
      }
    }
    // A glazed ground storey between square posts, two bays to a pane.
    if (index % 2 === 0 && below(u, 0.7)) kit.window(wall, u, 0.7, lobby - 0.6, 1, { lit: 0.7, surround: null, frame: FRAME });
  });
  const first = columns[0]!;
  const step = columns.length > 1 ? columns[1]! - first : BAY;
  for (let i = 0; i <= columns.length; i++) {
    const u = first + (i - 0.5) * step;
    if (!skip(u)) kit.slab(wall, u - 0.15, u + 0.15, lobby, eave + 0.7, 0.8, FIN);
    if (i % 3 === 0 && below(u, lobby - 0.5)) kit.slab(wall, u - 0.24, u + 0.24, ground(u) - 0.3, lobby, 0.3, FIN);
  }
  for (let k = 0; k <= storeys; k++) kit.slab(wall, 0, length, lobby + k * storey - 0.2, lobby + k * storey + 0.3, 0.32, FIN);
  // The blank panelled band under the roof.
  kit.slab(wall, 0, length, top + 0.4, eave, 0.22, PRECAST);
  for (let i = 0; i <= columns.length; i += 2) {
    const u = first + (i - 0.5) * step;
    kit.slab(wall, u - 0.1, u + 0.1, top + 0.4, eave, 0.4, FIN);
  }
}

/**
 * The projecting bay: wide glass between cream piers, with a pale spandrel under every pane, and
 * the entrance (glazed doors and a lit transom under a deep canopy) in the middle of its flat
 * south-east face. The bay's edges are walked from high s to low s: that is the direction whose
 * normal points out of the building (the other way round, every pane faced into the wall and the
 * glazing read as a black slab).
 */
function windowBay(kit: Kit): void {
  const { lobby, storey, storeys, eave } = LEACOCK_HEIGHT;
  const top = lobby + storey * storeys + 0.4;
  const last = LEACOCK_BAY.length - 1;
  for (let i = 0; i < last; i++) {
    const wall = edgeWall(LEACOCK_BAY[last - i]!, LEACOCK_BAY[last - 1 - i]!);
    const count = wall.length > 4 ? 5 : 1;
    const width = wall.length / count;
    const at = (u: number): P2 => [wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u];
    // The doors fill the middle of the flat face, from the pavement up to the canopy at the first-floor band.
    const flat = wall.length > 4;
    const mid = wall.length / 2;
    const reach = 1.9;
    const canopy = lobby + storey - 0.2;
    const floor = flat ? kit.ground(at(mid)) : 0;
    const inDoor = (u: number): boolean => flat && Math.abs(u - mid) < reach;
    for (let k = 0; k < storeys; k++) {
      const y = lobby + k * storey;
      for (let c = 0; c < count; c++) {
        const u = (c + 0.5) * width;
        if (kit.ground(at(u)) < y + 0.3 && !(k === 0 && inDoor(u))) {
          kit.panel(wall, u - width / 2 + 0.2, u + width / 2 - 0.2, y + 0.3, y + 1.15, 0.08, SPANDREL);
          kit.window(wall, u, y + 1.15, y + storey - 0.2, width - 0.55, { lit: 0.55, surround: null, frame: FRAME });
        }
      }
    }
    for (let k = 0; k <= storeys; k++) {
      const [y0, y1] = [lobby + k * storey - 0.2, Math.min(top, lobby + k * storey + 0.42)];
      if (k === 0 && flat) {
        kit.slab(wall, 0, mid - reach, y0, y1, 0.3, FIN);
        kit.slab(wall, mid + reach, wall.length, y0, y1, 0.3, FIN);
      } else kit.slab(wall, 0, wall.length, y0, y1, 0.3, FIN);
    }
    for (let c = 0; c <= count; c++) {
      const u = Math.min(wall.length - 0.07, Math.max(0.07, c * width));
      kit.slab(wall, u - 0.13, u + 0.13, inDoor(u) ? canopy : lobby - 0.2, top, 0.42, FIN);
    }
    kit.slab(wall, 0, wall.length, top, eave, 0.22, PRECAST);
    if (!flat) continue;
    // Glazed double doors in a pale surround, a lit transom above, a canopy on two square posts.
    kit.panel(wall, mid - reach, mid + reach, floor - 0.1, canopy, 0.1, FIN);
    kit.window(wall, mid, floor, floor + 2.9, 2 * reach - 0.5, { lit: 0.9, surround: null, frame: FRAME, opening: "portal" });
    kit.panel(wall, mid - reach + 0.25, mid + reach - 0.25, floor + 3, canopy - 0.2, 0.14, { surface: "smooth", color: "#ffd9a0", kind: KIND.lit, lit: 0.7 });
    kit.slab(wall, mid - 3.2, mid + 3.2, canopy, canopy + 0.5, 2.6, FIN);
    for (const side of [-1, 1]) kit.slab(wall, mid + side * 2.9 - 0.16, mid + side * 2.9 + 0.16, floor - 0.2, canopy, 2.5, FIN, 2.2);
  }
}

/** The steep copper roof storey, set back from the walls. */
function mansard(kit: Kit): void {
  const { eave, mansard: top } = LEACOCK_HEIGHT;
  const [s0, s1, d0, d1] = [-71.8, -51.5, -215.3, -180.3];
  const inset = 1.7;
  const low = rect(s0, s1, d0, d1);
  const high = rect(s0 + inset, s1 - inset, d0 + inset, d1 - inset);
  const out: At[] = [[0, 0.4, -1], [1, 0.4, 0], [0, 0.4, 1], [-1, 0.4, 0]];
  low.forEach((a, i) => {
    const j = (i + 1) % 4;
    const b = low[j]!;
    const c = high[j]!;
    const e = high[i]!;
    kit.quad([[a[0], eave, a[1]], [b[0], eave, b[1]], [c[0], top, c[1]], [e[0], top, e[1]]], out[i]!, COPPER);
    // Standing seams, a little proud of the sheet, running straight up the slope.
    const [ox, , od] = out[i]!;
    const wall = edgeWall(a, b);
    const ridge = Math.hypot(c[0] - e[0], c[1] - e[1]);
    const seams = Math.floor((ridge - 0.2) / 1.1);
    for (let k = 0; k <= seams; k++) {
      const u = inset + 0.1 + (k * (ridge - 0.2)) / seams;
      // `climbed` is 0 at the eave and 1 at the top, where the sheet has leant back by `inset`.
      const at = (side: number, climbed: number): At => [
        a[0] + wall.along[0] * (u + side) + ox * (0.05 - climbed * inset), eave + climbed * (top - eave),
        a[1] + wall.along[1] * (u + side) + od * (0.05 - climbed * inset)];
      kit.quad([at(-0.07, 0), at(0.07, 0), at(0.07, 1), at(-0.07, 1)], out[i]!, SEAM);
    }
  });
  kit.cap(high, top, DECK);
  kit.prism(rect(s0 + inset - 0.15, s1 - inset + 0.15, d0 + inset - 0.15, d1 - inset + 0.15), top, top + 0.25, RIDGE, null);
}

export const leacock: Landmark = {
  name: "leacock",
  replaces: ["way/19912994"],
  build(kit) {
    kit.frame("leacock", ARTS_AXIS);
    kit.datum = kit.ground([-49.5, -197]);
    const { eave, low } = LEACOCK_HEIGHT;

    const tower = ccw(TOWER);
    kit.mass(tower, eave, GLASS_WALL, DECK);
    tower.forEach((a, i) => {
      const wall = edgeWall(a, tower[(i + 1) % tower.length]!);
      if (wall.length < 3 || (LEACOCK_BAY.includes(a) && LEACOCK_BAY.includes(tower[(i + 1) % tower.length]!))) return;
      // The bay takes the place of the grid on the south-east end.
      grid(kit, wall, wall.length, (u) => {
        const s = wall.origin[0] + wall.along[0] * u;
        return wall.out[1] > 0.9 && s > LEACOCK_BAY[0]![0] - 0.2 && s < LEACOCK_BAY.at(-1)![0] + 0.2;
      });
    });
    windowBay(kit);
    mansard(kit);

    const north = ccw(NORTH);
    kit.mass(north, low, PRECAST, WING_DECK);
    north.forEach((a, i) => {
      const wall = edgeWall(a, north[(i + 1) % north.length]!);
      // The edge shared with the tower has no windows.
      if (wall.length < 3 || (a[1] === -216.2 && wall.out[1] < -0.9)) return;
      for (const u of bays(0.4, wall.length - 0.4, 2.4)) {
        for (const y of [1, 4.5, 8]) {
          if (kit.ground([wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u]) < y - 0.2) {
            kit.window(wall, u, y, y + 2.3, 1.4, { lit: 0.35, surround: null, frame: FRAME });
          }
        }
      }
      // A deep copper fascia: the edge of the green roof.
      kit.slab(wall, 0, wall.length, low - 0.9, low + 1.2, 0.5, WING_ROOF);
      kit.slab(wall, 0, wall.length, low - 1.05, low - 0.9, 0.55, FIN);
    });
  },
};
