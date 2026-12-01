/**
 * The Leacock Building (FEAT-102.6), modelled by hand: a tall precast grid of narrow
 * windows under a steep green mansard, with a shallow bay on the south-east end.
 *
 * Plan: the OSM outline of way/19912994, split into a tower and a low northern part. Storey
 * count, fin rhythm and the mansard are read by eye from openly licensed photographs
 * (docs/provenance/landmark-references.json). All heights are estimates: the elevation data
 * rejected this footprint, and the height of the low northern part is a guess.
 */
import { KIND } from "../facades/geometry.ts";
import { ARTS_AXIS } from "./arts.ts";
import { bays, ccw, edgeWall, rect, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

export const LEACOCK_HEIGHT = { lobby: 4.2, storey: 3.5, storeys: 6, eave: 26.4, mansard: 31, low: 11 } as const;

const TOWER: readonly P2[] = [
  [-72.7, -216.2], [-72.7, -179.4], [-65.2, -179.4], [-64.7, -178.2], [-58.4, -178.2], [-57.3, -179.4],
  [-50.6, -179.4], [-50.6, -216.2],
];
const NORTH: readonly P2[] = [
  [-72.7, -216.2], [-58.3, -216.2], [-53.2, -221.6], [-15.6, -222], [-16.1, -261.8], [-25.3, -255], [-45.3, -239.4],
  [-45.3, -229.8], [-54, -230], [-66.5, -216.6],
];

const PRECAST: Paint = { surface: "concrete", color: "#efe4cf" };
const FIN: Paint = { surface: "smooth", color: "#d4c9b0", kind: KIND.bare };
const GLASS_WALL: Paint = { surface: "concrete", color: "#5d5a54" };
const DECK: Paint = { surface: "flat" };
const COPPER: Paint = { surface: "copper", kind: KIND.bare };
const RIDGE: Paint = { surface: "smooth", color: "#4a463e", kind: KIND.bare };
const FRAME = "#807a70";

/** Narrow windows between deep fins, one grid for each storey. */
function grid(kit: Kit, wall: Wall, length: number): void {
  const { lobby, storey, storeys, eave } = LEACOCK_HEIGHT;
  const columns = bays(0.2, length - 0.2, 1.65);
  if (!columns.length) return;
  const ground = (u: number): number => kit.ground([wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u]);
  const below = (u: number, y: number): boolean => ground(u) < y - 0.2;
  const top = lobby + storey * storeys;
  for (const u of columns) {
    for (let k = 0; k < storeys; k++) {
      const y = lobby + k * storey;
      if (below(u, y + 0.6)) kit.window(wall, u, y + 0.6, y + storey - 0.25, 0.95, { lit: 0.3, surround: null, frame: FRAME });
    }
    // A glazed ground storey between square posts.
    if (below(u, 0.7)) kit.window(wall, u, 0.7, lobby - 0.6, 1.5, { lit: 0.7, surround: null, frame: FRAME });
  }
  const first = columns[0]!;
  const step = columns.length > 1 ? columns[1]! - first : 1.65;
  for (let i = 0; i <= columns.length; i++) {
    const u = first + (i - 0.5) * step;
    kit.slab(wall, u - 0.2, u + 0.2, lobby, eave - 1.5, 0.5, FIN);
    if (i % 2 === 0 && below(u, lobby - 0.5)) kit.slab(wall, u - 0.28, u + 0.28, ground(u) - 0.3, lobby, 0.3, FIN);
  }
  for (let k = 0; k <= storeys; k++) kit.slab(wall, 0, length, lobby + k * storey - 0.2, lobby + k * storey + 0.3, 0.36, FIN);
  // The blank panelled band under the roof.
  kit.slab(wall, 0, length, top + 0.4, eave, 0.22, PRECAST);
  for (let i = 0; i <= columns.length; i++) {
    const u = first + (i - 0.5) * step;
    kit.slab(wall, u - 0.1, u + 0.1, top + 0.4, eave, 0.36, FIN);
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
      if (wall.length < 3) return;
      grid(kit, wall, wall.length);
    });
    mansard(kit);

    const north = ccw(NORTH);
    kit.mass(north, low, PRECAST, DECK);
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
      kit.slab(wall, 0, wall.length, low - 0.6, low + 0.15, 0.25, FIN);
    });
  },
};
