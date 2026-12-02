/**
 * Roddick Gates (ART-108.4), modelled by hand: two curved colonnades that open toward
 * Sherbrooke Street, a square pillar on each side of the drive and a clock tower at the
 * south-west end.
 *
 * The two arcs follow the middle of the OSM outline way/143798969, which draws the gates as
 * one thin curved strip. Column count and spacing, heights and the north-east end pillar are
 * estimates by eye from openly licensed photographs
 * (docs/provenance/landmark-references.json). The iron gate leaves, inscriptions, clock
 * maker's lettering and carved ornament are left out, so the drive stays open. The two
 * basins follow the photograph from December 2023; their size and exact places are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, ngon, type Kit, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

/** Local x, z in metres, from the drive outwards. */
export const GATE_ARCS: readonly (readonly P2[])[] = [
  [[47, -11.3], [45.7, -9], [44.6, -6.6], [43.9, -4], [43.95, -2.3], [44.6, -0.4], [45.7, 1], [47.2, 2.4]],
  [[50.4, -16.7], [51.9, -18.8], [53.6, -20.6], [55.6, -21.9], [58, -22.9], [60.4, -23], [62.4, -22.2], [63.8, -21.2]],
];

export const GATES_HEIGHT = { column: 4.1, entablature: 5.25, tower: 7.4 } as const;
/** Metres along each arc from the pillar at the drive to the round columns. */
const COLUMNS = [3.2, 6.4, 9.6, 12.6] as const;
const PILLAR = 0.9;
const FENCE_TOP = 2.15;

/** Centres of the two basins, local x and z, on the Sherbrooke side of each colonnade. */
export const GATE_BASINS: readonly P2[] = [[52.6, -2.4], [58.6, -15.2]];
export const BASIN = { radius: 2.3, height: 0.5 } as const;

const BASIN_STONE: Paint = { surface: "smooth", color: "#23252d", kind: KIND.bare };
const ICE: Paint = { surface: "smooth", color: "#c3d0e8", kind: KIND.bare };
const STONE: Paint = { surface: "greystone", color: "#f0e8d4", kind: KIND.lit, lit: 0.07 };
const TRIM: Paint = { surface: "smooth", color: "#b8ae98" };
const WEATHERED: Paint = { surface: "smooth", color: "#8a8170" };
const IRON: Paint = { surface: "smooth", color: "#15171d", kind: KIND.bare };
const DIAL: Paint = { surface: "smooth", color: "#efe3c4", kind: KIND.lit, lit: 0.45 };
const COLUMN = "#c3b9a3";

interface Station {
  p: P2;
  /** Unit direction of travel along the arc. */
  t: P2;
}

const lengthOf = (arc: readonly P2[]): number =>
  arc.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - arc[i]![0], p[1] - arc[i]![1]), 0);

/** The point `s` metres along a polyline; ends extend in a straight line. */
function station(arc: readonly P2[], s: number): Station {
  let left = s;
  for (let i = 0; ; i++) {
    const a = arc[i]!;
    const b = arc[i + 1]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    if (left <= length || i === arc.length - 2) return { p: [a[0] + t[0] * left, a[1] + t[1] * left], t };
    left -= length;
  }
}

/** A point beside a station. */
const beside = ({ p, t }: Station, along: number, across: number): P2 =>
  [p[0] + t[0] * along - t[1] * across, p[1] + t[1] * along + t[0] * across];

const block = (at: Station, along: number, across: number): P2[] => ccw([
  beside(at, -along / 2, -across / 2), beside(at, along / 2, -across / 2),
  beside(at, along / 2, across / 2), beside(at, -along / 2, across / 2),
]);

/** A strip of a given width along part of an arc, as short four-cornered pieces. */
function strip(arc: readonly P2[], from: number, to: number, width: number): P2[][] {
  const pieces = Math.max(1, Math.ceil((to - from) / 1.1));
  const edge = (i: number, side: number): P2 => beside(station(arc, from + ((to - from) * i) / pieces), 0, side * width / 2);
  return Array.from({ length: pieces }, (_, i) => ccw([edge(i, -1), edge(i + 1, -1), edge(i + 1, 1), edge(i, 1)]));
}

function pillar(kit: Kit, at: Station, size: number, top: number): void {
  const shaft = block(at, size, size);
  kit.prism(block(at, size + 0.24, size + 0.24), "ground", 0.5, TRIM);
  kit.walls(shaft, 0.5, top - 0.22, STONE);
  kit.prism(block(at, size + 0.2, size + 0.2), top - 0.22, top, TRIM, TRIM, TRIM);
  kit.solid(shaft, "ground", top);
}

/** A low stone wall with iron railings between two points of an arc. */
function fence(kit: Kit, arc: readonly P2[], from: number, to: number): void {
  for (const piece of strip(arc, from, to, 0.42)) {
    kit.prism(piece, "ground", 0.85, TRIM);
    kit.solid(piece, "ground", FENCE_TOP);
  }
  for (let s = from + 0.14; s < to; s += 0.24) kit.prism(block(station(arc, s), 0.06, 0.06), 0.85, FENCE_TOP, IRON);
  for (const y of [1.05, 1.95]) {
    for (const piece of strip(arc, from, to, 0.08)) kit.prism(piece, y, y + 0.09, IRON, IRON, IRON);
  }
}

function colonnade(kit: Kit, arc: readonly P2[], end: number): void {
  const { column, entablature } = GATES_HEIGHT;
  pillar(kit, station(arc, 0), PILLAR, column);
  let before = PILLAR / 2;
  for (const s of COLUMNS) {
    const [x, z] = station(arc, s).p;
    // Smooth round shafts: many sides and only a faint fluting.
    kit.column(x, z, 0.43, 0, column, COLUMN, 24, 0.1, 0.9);
    kit.solid(ngon(x, z, 0.46, 12), "ground", column);
    fence(kit, arc, before, s - 0.45);
    before = s + 0.45;
  }
  fence(kit, arc, before, end);

  // The entablature stops at the drive: the gateway is open to the sky.
  for (const [width, y0, y1, paint] of [
    [0.82, column, entablature - 0.35, STONE],
    [1.02, entablature - 0.35, entablature - 0.12, TRIM],
    [1.18, entablature - 0.12, entablature, WEATHERED],
  ] as const) {
    for (const piece of strip(arc, -PILLAR / 2 - (width - 0.82) / 2, end, width)) {
      kit.prism(piece, y0, y1, paint, paint, paint);
      if (paint === STONE) kit.solid(piece, column, entablature);
    }
  }
}

/**
 * One of the two low round basins on the forecourt: a dark stone drum with snow lying
 * inside its rim. It is no higher than a step, so the player walks up onto it.
 */
function basin(kit: Kit, [x, z]: P2): void {
  const outline = ngon(x, z, BASIN.radius, 28);
  const top = Math.min(kit.highestGround(outline) + 0.36, kit.footing(outline) + 0.5 + BASIN.height);
  const rim = ngon(x, z, BASIN.radius - 0.32, 28);
  kit.walls(outline, "ground", top, BASIN_STONE);
  kit.cap(rim, top, ICE);
  outline.forEach((a, i) => {
    const j = (i + 1) % outline.length;
    kit.quad([[a[0], top, a[1]], [outline[j]![0], top, outline[j]![1]], [rim[j]![0], top, rim[j]![1]],
      [rim[i]![0], top, rim[i]![1]]], [0, 1, 0], BASIN_STONE);
  });
  kit.floor(outline, top);
}

function clockTower(kit: Kit, at: Station): void {
  const top = GATES_HEIGHT.tower;
  pillar(kit, at, 1.9, top - 0.75);
  kit.prism(block(at, 2.3, 2.3), top - 0.75, top - 0.45, TRIM, TRIM, TRIM);
  kit.prism(block(at, 1.75, 1.75), top - 0.45, top, WEATHERED);
  const faces = block(at, 1.9, 1.9);
  faces.forEach((a, i) => {
    const wall = edgeWall(a, faces[(i + 1) % faces.length]!);
    const [u, y] = [wall.length / 2, top - 1.45];
    kit.disc(wall, u, y, 0.62, 0.05, IRON, 14);
    kit.disc(wall, u, y, 0.48, 0.1, DIAL, 14);
    // Two plain hands, with no numerals or lettering.
    kit.panel(wall, u - 0.035, u + 0.035, y, y + 0.38, 0.15, IRON);
    kit.panel(wall, u, u + 0.28, y - 0.035, y + 0.035, 0.15, IRON);
  });
}

export const gates: Landmark = {
  name: "roddick-gates",
  replaces: ["way/143798969"],
  build(kit) {
    kit.frame("roddick-gates");
    kit.datum = kit.ground([48.7, -14]);
    const [west, east] = GATE_ARCS as [P2[], P2[]];
    const westEnd = lengthOf(west);
    const eastEnd = lengthOf(east);
    colonnade(kit, west, westEnd - 0.7);
    colonnade(kit, east, eastEnd - 0.4);
    for (const centre of GATE_BASINS) basin(kit, centre);
    clockTower(kit, station(west, westEnd));
    pillar(kit, station(east, eastEnd), 1.15, GATES_HEIGHT.entablature + 0.25);
  },
};
