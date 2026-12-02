/**
 * Percival Molson Memorial Stadium, modelled by hand: the turf with its yard lines, the red running
 * track round it, the long west stand (grey concrete rows climbing the hillside) and the taller east
 * stand (blue seats on a raised concrete structure against the Sports Complex), with the press box,
 * light masts and the stepped end walls.
 *
 * Verified from the pack: the pitch quad (OSM way/166433461) fixes the field's centre and its axis,
 * which is also the grid of the surrounding streets; terrain heights give the field floor and the
 * hillside under the west stand; the wall of the Sports Complex (way/28994383) bounds the east stand.
 * Estimated from the aerial reference (local photos indexed in assets/README.md; none is stored or used as a texture): the end zones, the
 * track width, the depth and length of both stands, row sizes, the blue seating, the press box and
 * the masts. Seat counts, signs and the scoreboard are left out. The track, lines and ring are flat
 * decals over the ground layer's own lawn (it turns to snow in winter; the decals do not, so the red
 * track shows through the snow). They are 0.1 m thick at most, so they carry no collision: the player walks on the ground beneath.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, sideWall, type Kit, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

/** Direction of the pitch's short side, and the middle of the OSM pitch quad, in local metres. */
export const MOLSON_AXIS: P2 = [0.98725, 0.15891];
export const MOLSON_CENTRE: P2 = [-406.95, -703];

export const TURF_HALF = { s: 34.5, d: 70, corner: 16 } as const;
export const TRACK_WIDTH = 6;

const LINE: Paint = { surface: "smooth", color: "#eef2ea" };
const CLAY: Paint = { surface: "smooth", color: "#b05a47" };
const CONCRETE: Paint = { surface: "concrete", color: "#bdbab2" };
const METAL: Paint = { surface: "smooth", color: "#5d6068", kind: KIND.bare };
const GOAL: Paint = { surface: "smooth", color: "#f2c230", kind: KIND.bare };
const LAMP: Paint = { surface: "smooth", color: "#fff1c8", kind: KIND.lit, lit: 1.6 };

const solid = (color: string): Paint => ({ surface: "smooth", color });

/** One stand: rows climb outward from `front` on one side of the field. */
interface Stand {
  side: -1 | 1;
  front: number;
  rows: number;
  tread: number;
  d0: number;
  d1: number;
  /** Tread and riser paints, alternating by row so that the rows read from the air. */
  treads: readonly [Paint, Paint];
  risers: readonly [Paint, Paint];
  /** A built stand on a raised structure, not rows laid on the hillside. */
  built?: boolean;
  /** Aisle steps drawn in this paint at these offsets along the stand, as d from the field's middle. */
  aisles?: { paint: Paint; at: readonly number[] };
}

/** A rounded rectangle, counter-clockwise, as the same number of points whatever the radius. */
export function roundedRect(cs: number, cd: number, hs: number, hd: number, radius: number, steps = 8): P2[] {
  const points: P2[] = [];
  const corners: [number, number, number][] = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]];
  for (const [ks, kd, quarter] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = (quarter + i / steps) * (Math.PI / 2);
      points.push([cs + ks * (hs - radius) + Math.cos(a) * radius, cd + kd * (hd - radius) + Math.sin(a) * radius]);
    }
  }
  return points;
}

function ring(kit: Kit, a: readonly P2[], b: readonly P2[], y: number, paint: Paint): void {
  a.forEach((p, i) => {
    const j = (i + 1) % a.length;
    kit.quad([[p[0], y, p[1]], [a[j]![0], y, a[j]![1]], [b[j]![0], y, b[j]![1]], [b[i]![0], y, b[i]![1]]], [0, 1, 0], paint);
  });
}

function strip(kit: Kit, s0: number, s1: number, d0: number, d1: number, y: number, paint: Paint): void {
  kit.quad([[s0, y, d0], [s1, y, d0], [s1, y, d1], [s0, y, d1]], [0, 1, 0], paint);
}

/** Field floor, track, painted lines, the centre ring and the goal posts. Returns the height they lie at. */
function field(kit: Kit, cs: number, cd: number): number {
  const { s: hs, d: hd, corner } = TURF_HALF;
  // The floor lies a hand above the middle of the flat ground; the hill and the south bank are left to cover its corners.
  const heights: number[] = [];
  for (let s = -30; s <= 30; s += 6) for (let d = -hd; d <= hd; d += 7) heights.push(kit.ground([cs + s, cd + d]));
  const y = heights.sort((p, q) => p - q)[Math.floor(heights.length * 0.75)]! + 0.08;
  const inner = roundedRect(cs, cd, hs, hd, corner);
  const outer = roundedRect(cs, cd, hs + TRACK_WIDTH, hd + TRACK_WIDTH, corner + TRACK_WIDTH);
  ring(kit, inner, outer, y, CLAY);
  // White lines between lanes and along both edges of the track.
  for (const offset of [0, 2.3, 4.6, TRACK_WIDTH - 0.14]) {
    const a = roundedRect(cs, cd, hs + offset, hd + offset, corner + offset);
    const b = roundedRect(cs, cd, hs + offset + 0.2, hd + offset + 0.2, corner + offset + 0.2);
    ring(kit, a, b, y + 0.05, LINE);
  }
  // Canadian football: goal lines 110 yards apart, end lines 20 yards beyond, a line every 5 yards.
  const yard = 0.9144;
  const half = 29.7;
  for (let k = -22; k <= 22; k++) {
    const d = cd + k * 5 * yard;
    const thick = k % 2 === 0 ? 0.36 : 0.24;
    strip(kit, cs - half, cs + half, d - thick / 2, d + thick / 2, y + 0.05, LINE);
  }
  for (const side of [-1, 1]) {
    strip(kit, cs + side * half - 0.18, cs + side * half + 0.18, cd - 68.58, cd + 68.58, y + 0.05, LINE);
    strip(kit, cs - half, cs + half, cd + side * 68.58 - 0.18, cd + side * 68.58 + 0.18, y + 0.05, LINE);
    strip(kit, cs - half, cs + half, cd + side * 50.29 - 0.28, cd + side * 50.29 + 0.28, y + 0.05, LINE);
  }
  // A plain red ring on the centre line (the real field carries a crest here; none is drawn).
  kit.cap(ngon(cs, cd, 4.2, 20), y + 0.03, { surface: "smooth", color: "#a82d35" });
  kit.cap(ngon(cs, cd, 2.6, 16), y + 0.06, LINE);
  kit.cap(ngon(cs, cd, 1.7, 12), y + 0.09, { surface: "smooth", color: "#a82d35" });
  goalPosts(kit, cs, cd, y);
  return y;
}

/**
 * Canadian-football H posts on both goal lines (the form the earlier FEAT-215 field also had):
 * a stem, a crossbar 3 m up and two uprights. Thin, so no collision.
 */
function goalPosts(kit: Kit, cs: number, cd: number, y: number): void {
  for (const side of [-1, 1]) {
    const d = cd + side * 50.29;
    kit.box(cs - 0.1, cs + 0.1, d - 0.1, d + 0.1, y, y + 3, GOAL);
    kit.box(cs - 2.82, cs + 2.82, d - 0.07, d + 0.07, y + 3, y + 3.14, GOAL);
    for (const post of [-2.8, 2.8]) kit.box(cs + post - 0.07, cs + post + 0.07, d - 0.07, d + 0.07, y + 3.14, y + 9.2, GOAL);
  }
}

/** Rise of one row: no more than the controller's ground snap, so that walking down a stand never leaves the ground. */
const ROW_RISE = 0.29;

/** Heights of each row's tread above the datum. */
function profile(kit: Kit, cs: number, cd: number, stand: Stand): number[] {
  const samples = Array.from({ length: 9 }, (_, i) => stand.d0 + ((stand.d1 - stand.d0) * i) / 8);
  const heights: number[] = [];
  for (let i = 0; i < stand.rows; i++) {
    if (stand.built) {
      heights.push(0.35 + ROW_RISE * i);
      continue;
    }
    // Rows follow the hillside; where the hill levels out they keep rising, standing clear of the ground on the back wall.
    const u = stand.front + (i + 0.5) * stand.tread;
    const wanted = Math.max(...samples.map((d) => kit.ground([cs + stand.side * u, cd + d]))) + 0.1;
    const before = heights[i - 1] ?? 0.1;
    heights.push(Math.min(before + ROW_RISE, Math.max(wanted, before + 0.2)));
  }
  return heights;
}

/** Where mapped flights of steps cross a stand, as d across the field; the ground layer draws and walks them. */
function mappedAisles(kit: Kit, cs: number, cd: number, spec: Stand): number[] {
  const found: number[] = [];
  for (const way of kit.world.ways) {
    if (way.kind !== "steps") continue;
    const points = Array.from({ length: way.points.length / 2 }, (_, i) => kit.toFrame([way.points[i * 2]!, way.points[i * 2 + 1]!]));
    const first = points[0]!;
    const last = points[points.length - 1]!;
    const [ds, dd] = [Math.abs(last[0] - first[0]), Math.abs(last[1] - first[1])];
    const u = spec.side * ((first[0] + last[0]) / 2 - cs);
    const d = (first[1] + last[1]) / 2 - cd;
    if (ds < 3 || ds < dd * 2 || u < spec.front - 3 || u > spec.front + spec.rows * spec.tread + 3 || d < spec.d0 || d > spec.d1) continue;
    found.push(d);
  }
  found.sort((p, q) => p - q);
  return found.filter((d, i) => i === 0 || d - found[i - 1]! > 3);
}

/** The rows, the stepped end walls, the back wall and the collision for one stand. */
function stand(kit: Kit, cs: number, cd: number, spec: Stand): { top: number; back: number } {
  const { side, front, rows, tread, d0, d1 } = spec;
  const y = profile(kit, cs, cd, spec);
  const at = (u: number): number => cs + side * (front + u);
  // Seat treads run between the aisle steps, which are light strips.
  const cuts: [number, number, boolean][] = [];
  let from = d0;
  for (const d of spec.aisles?.at ?? []) {
    cuts.push([from, d - 0.8, false], [d - 0.8, d + 0.8, true]);
    from = d + 0.8;
  }
  cuts.push([from, d1, false]);
  const flights = mappedAisles(kit, cs, cd, spec);
  for (let i = 0; i < rows; i++) {
    const [s0, s1] = [at(i * tread), at((i + 1) * tread)];
    const below = i === 0 ? Math.max(0, y[0]! - 0.4) : y[i - 1]!;
    kit.quad([[s0, below, cd + d0], [s0, below, cd + d1], [s0, y[i]!, cd + d1], [s0, y[i]!, cd + d0]], [-side, 0, 0], spec.risers[i % 2]!);
    for (const [da, db, aisle] of cuts) {
      kit.quad([[s0, y[i]!, cd + da], [s1, y[i]!, cd + da], [s1, y[i]!, cd + db], [s0, y[i]!, cd + db]], [0, 1, 0],
        aisle && spec.aisles ? spec.aisles.paint : spec.treads[i % 2]!);
    }
    // A tread that stands more than a step above the ground along its length is a block, not a floor: a floor has
    // no walls, and the player would walk in under it and stand inside it.
    const tread_ = rect(Math.min(s0, s1), Math.max(s0, s1), cd + d0, cd + d1);
    // Judged on the highest ground under any stretch between the flights (a hill in the middle of a row counts), not on
    // the corners of the whole row alone.
    const stretches: [number, number][] = [];
    for (let f = d0, k = 0; k <= flights.length; k++) {
      const to = Math.min((flights[k] ?? d1 + 1.4) - 1.4, d1);
      if (to - f > 0.5) stretches.push([f, to]);
      f = Math.max(f, (flights[k] ?? 0) + 1.4);
    }
    const hill = Math.max(kit.highestGround(tread_), ...stretches.map(([f, t]) => kit.highestGround(rect(Math.min(s0, s1), Math.max(s0, s1), cd + f, cd + t))));
    if (y[i]! - hill <= 1.15) kit.floor(tread_, y[i]!);
    else {
      // A block leaves the mapped flights of steps through the stand open, as the back wall does: they stay a way up and
      // down, and a player standing on one (or on its railing) is in the channel, not embedded in the rows.
      let from = d0;
      for (const d of [...flights, d1 + 1.4]) {
        const to = Math.min(d - 1.4, d1);
        if (to - from > 0.5) kit.solid(rect(Math.min(s0, s1), Math.max(s0, s1), cd + from, cd + to), "ground", y[i]!);
        from = Math.max(from, d + 1.4);
      }
    }
  }
  const top = y[rows - 1]!;
  const back = at(rows * tread);
  // A wall stands clear of the ground by more than the controller can step, even where the hill is higher than the rows.
  const wallTop = (ring: readonly P2[], base: number): number => Math.max(base, Math.max(...ring.map((p) => kit.ground(p))) + 1.3);
  for (const dEnd of [d0 - 0.5, d1]) {
    for (let g = 0; g < rows; g += 6) {
      const last = Math.min(rows, g + 6);
      const [s0, s1] = [at(g * tread), at(last * tread)];
      const ring = rect(Math.min(s0, s1), Math.max(s0, s1), cd + dEnd, cd + dEnd + 0.5);
      kit.mass(ring, wallTop(ring, y[last - 1]! + 1.15), CONCRETE, CONCRETE);
    }
  }
  // The back wall is open where a mapped flight of steps comes through, so that they stay a way in.
  let wallFrom = d0 - 0.5;
  for (const d of [...flights, d1 + 2]) {
    const wall = rect(Math.min(back, back + side * 0.7), Math.max(back, back + side * 0.7), cd + wallFrom, cd + Math.min(d - 1.4, d1 + 0.5));
    if (wall[2]![1] - wall[0]![1] > 0.5) kit.mass(wall, wallTop(wall, top + 1.3), solid("#98968f"), CONCRETE);
    wallFrom = d + 1.4;
  }
  return { top, back };
}

/** Press box on the west stand's top and lamp masts on each stand's back wall. */
function fixtures(kit: Kit, cd: number, west: { top: number; back: number }, east: { top: number; back: number }): void {
  const box = rect(west.back, west.back + 6, cd - 11, cd + 11);
  kit.mass(box, west.top + 5.8, solid("#9d9a92"), solid("#6c6a66"));
  const front = sideWall(west.back + 6, 1);
  for (let i = -3; i <= 3; i++) kit.window(front, cd + i * 2.9, west.top + 1.9, west.top + 4.6, 2.4, { lit: 0.5, surround: null, frame: "#31384a" });
  kit.box(west.back - 0.6, west.back + 6.6, cd - 11.6, cd + 11.6, west.top + 5.8, west.top + 6.2, METAL);
  for (const [stand, sign] of [[west, -1], [east, 1]] as const) {
    for (const d of [-48, 0, 48]) {
      const s = stand.back + sign * 0.35;
      const base = stand.top + 1.3;
      kit.prism(ngon(s, cd + d, 0.22, 6), base, base + 15, METAL, METAL);
      kit.box(s - 1.6, s + 1.6, cd + d - 0.4, cd + d + 0.4, base + 15, base + 16.3, LAMP);
      kit.box(s - 1.7, s + 1.7, cd + d - 0.45, cd + d + 0.45, base + 16.3, base + 16.5, METAL);
    }
  }
}

export const molson: Landmark = {
  name: "molson-stadium",
  // No generic building stands for it: the stadium is mapped as an area only (way/165265805).
  replaces: [],
  needs: ["relation/15982217"],
  build(kit) {
    if (!kit.world.areas.some((area) => area.id === "way/165265805")) return;
    kit.frame("molson-stadium", MOLSON_AXIS);
    const [cs, cd] = kit.toFrame(MOLSON_CENTRE);
    kit.datum = kit.ground([cs, cd]);
    field(kit, cs, cd);
    const west = stand(kit, cs, cd, {
      side: -1, front: 41, rows: 58, tread: 0.55, d0: -78, d1: 54,
      treads: [solid("#d2cec3"), solid("#8d8a82")], risers: [solid("#8d8a83"), solid("#a5a29a")],
    });
    const east = stand(kit, cs, cd, {
      side: 1, front: 41.5, rows: 45, tread: 0.5, d0: -50, d1: 56, built: true,
      treads: [solid("#3f70c2"), solid("#2f5aa6")], risers: [solid("#2c5399"), solid("#274a89")],
      aisles: { paint: solid("#c2beb4"), at: [-38, -22, -6, 10, 26, 42] },
    });
    fixtures(kit, cd, west, east);
  },
};
