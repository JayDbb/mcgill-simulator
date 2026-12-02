/**
 * The Rutherford Park pitch on top of the McTavish reservoir.
 *
 * Verified from OSM: the surface is way/30176623 (artificial turf, `lit=yes`), a 129 m by 77 m
 * rectangle with cut corners; its long axis and corners come from that outline, and the
 * reservoir top is level there (the terrain varies by under 0.1 m). Approximated from the
 * aerial photographs (docs/provenance/landmark-references.json): the soccer markings with a
 * few yellow gridiron cross lines, two goals, four floodlight poles. The turf is drawn green in
 * every season: the reference shows a cleared, lined artificial surface.
 */
import { pointInRings } from "../../core/geometry2d.ts";
import { ccw, type Kit, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { arc, goal, LINE, LINE_YELLOW, lightPole, polyline, stripe, TURF, TURF_LIGHT } from "./sportsfield.ts";

export const RUTHERFORD_PITCH_ID = "way/30176623";

export interface PitchFrame {
  /** World direction of +s, the long axis, as a unit vector. */
  axis: P2;
  /** Extent of the surface in the frame. */
  s: readonly [number, number];
  d: readonly [number, number];
  /** The cut-cornered surface outline in the frame, positively wound. */
  outline: readonly P2[];
}

/** The long axis is that of the outline's longest edge. */
export function longestEdgeAxis(ring: Float32Array): P2 {
  let best = 0;
  let axis: P2 = [1, 0];
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const [x0, z0, x1, z1] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[((i + 1) % n) * 2]!, ring[((i + 1) % n) * 2 + 1]!];
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length > best) {
      best = length;
      axis = [(x1 - x0) / length, (z1 - z0) / length];
    }
  }
  // Keep +s on the side of north-east so that the two goals are always named the same way.
  return axis[1] > 0 ? [-axis[0], -axis[1]] : axis;
}

/** Soccer markings for a field `length` along s and `width` along d, centred on (0, 0). */
export function soccerMarkings(kit: Kit, length: number, width: number, y: number, centre: P2 = [0, 0]): void {
  const [cs, cd] = centre;
  const hl = length / 2, hw = width / 2;
  const w = 0.14;
  polyline(kit, [[cs - hl, cd - hw], [cs + hl, cd - hw], [cs + hl, cd + hw], [cs - hl, cd + hw]], y, w, LINE, true);
  stripe(kit, [cs, cd - hw], [cs, cd + hw], y, w, LINE);
  arc(kit, [cs, cd], 9.15, 0, Math.PI * 2, y, w, LINE, 36);
  stripe(kit, [cs - 0.2, cd], [cs + 0.2, cd], y, 0.4, LINE);
  for (const end of [-1, 1]) {
    const goalLine = cs + end * hl;
    const box = (depth: number, half: number): void =>
      polyline(kit, [[goalLine, cd - half], [goalLine - end * depth, cd - half], [goalLine - end * depth, cd + half],
        [goalLine, cd + half]], y, w, LINE);
    box(16.5, 20.16);
    box(5.5, 9.16);
    const spot = goalLine - end * 11;
    stripe(kit, [spot - 0.2, cd], [spot + 0.2, cd], y, 0.4, LINE);
    // The penalty arc, the part that lies outside the box.
    const reach = Math.acos(5.5 / 9.15);
    const a0 = end > 0 ? Math.PI - reach : -reach;
    arc(kit, [spot, cd], 9.15, a0, a0 + 2 * reach, y, w, LINE, 10);
  }
}

/** Mowing bands across a lined field, every second one a little lighter. */
export function mowingBands(kit: Kit, length: number, width: number, y: number, paint: Paint, centre: P2 = [0, 0]): void {
  const count = Math.round(length / 7.5);
  const band = length / count;
  for (let i = 1; i < count; i += 2) {
    const s0 = centre[0] - length / 2 + i * band;
    kit.quad([[s0, y, centre[1] - width / 2], [s0 + band, y, centre[1] - width / 2], [s0 + band, y, centre[1] + width / 2],
      [s0, y, centre[1] + width / 2]], [0, 1, 0], paint);
  }
}

/** Faint yellow cross lines every five yards, as on a gridiron field painted over the soccer lines. */
export function gridironLines(kit: Kit, length: number, width: number, y: number, centre: P2 = [0, 0]): void {
  const yard5 = 4.572;
  const half = Math.floor(length / 2 / yard5);
  for (let i = -half; i <= half; i++) {
    stripe(kit, [centre[0] + i * yard5, centre[1] - width / 2], [centre[0] + i * yard5, centre[1] + width / 2], y,
      i % 2 === 0 ? 0.1 : 0.06, LINE_YELLOW);
  }
}

export function pitchFrame(kit: Kit, name: string, ring: Float32Array): PitchFrame {
  kit.frame(name, longestEdgeAxis(ring), 0);
  const outline = ccw(Array.from({ length: ring.length / 2 }, (_, i) => kit.toFrame([ring[i * 2]!, ring[i * 2 + 1]!])));
  const ss = outline.map((p) => p[0]);
  const ds = outline.map((p) => p[1]);
  return { axis: kit.toWorld([1, 0]), s: [Math.min(...ss), Math.max(...ss)], d: [Math.min(...ds), Math.max(...ds)], outline };
}

/** The highest ground over an outline, sampled each metre: the surface sits a hand above it. */
export function levelOver(kit: Kit, frame: PitchFrame, inset = 0): number {
  let high = -Infinity;
  const ring = [Float32Array.from(frame.outline.flatMap((p) => kit.toWorld(p)))];
  for (let s = frame.s[0]; s <= frame.s[1]; s += 1) {
    for (let d = frame.d[0]; d <= frame.d[1]; d += 1) {
      const [x, z] = kit.toWorld([s, d]);
      if (!pointInRings(x, z, ring)) continue;
      high = Math.max(high, kit.ground([s, d]));
    }
  }
  return high + inset;
}

export const rutherfordPitch: Landmark = {
  name: "rutherford-pitch",
  replaces: [],
  build(kit) {
    const area = kit.world.areas.find((a) => a.id === RUTHERFORD_PITCH_ID);
    if (!area) return;
    const frame = pitchFrame(kit, "rutherford-pitch", area.rings[0]!);
    const level = levelOver(kit, frame);
    kit.datum = level;
    const turf = 0.08;
    kit.cap(frame.outline, turf, TURF);
    const length = Math.min(105, frame.s[1] - frame.s[0] - 9);
    const width = Math.min(68, frame.d[1] - frame.d[0] - 8);
    const centre: P2 = [(frame.s[0] + frame.s[1]) / 2, (frame.d[0] + frame.d[1]) / 2];
    mowingBands(kit, length, width, turf + 0.012, TURF_LIGHT, centre);
    gridironLines(kit, length, width, turf + 0.025, centre);
    soccerMarkings(kit, length, width, turf + 0.04, centre);
    for (const end of [-1, 1] as const) {
      goal(kit, centre[0] + end * (length / 2), centre[1], (-end) as 1 | -1, turf + 0.04);
    }
    // Floodlight poles outside the long sides, aimed across the field.
    for (const side of [-1, 1]) {
      for (const along of [-0.28, 0.28]) {
        lightPole(kit, centre[0] + along * length, centre[1] + side * (width / 2 + 3.2), turf, 13, [0, -side]);
      }
    }
  },
};
