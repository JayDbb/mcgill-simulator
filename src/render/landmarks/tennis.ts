/**
 * The McGill tennis courts on the north-west corner of the athletics zone, beside Forbes Field.
 *
 * Verified from OSM: the block is way/30176609 (`sport=tennis`, `courts=4`), a rectangle of
 * about 34 m by 58 m whose long side runs along Forbes Field's north-west edge, and ways
 * 1275806390 and 1275806391 map a fence round it (drawn and blocking already, 1.5 m high).
 * Most of the block lies north of the pack's terrain (z below -838, the playable bounds): only
 * a strip at its south-east end has walkable ground. So the courts stand on a level terrace
 * at the height of the ground that is there, with a concrete skirt that hides the coarse outer
 * terrain beneath (raise `CAMPUS_BBOX.north` to about 45.5122 and rebuild the pack to bring the
 * whole block into the playable area). Approximated from the aerial photograph
 * (docs/provenance/landmark-references.json): two courts by two, a red apron with red strips
 * between the courts, green courts. The taller chain-link fence and the nets are ours.
 *
 * `tennisLayout` is the one description of the courts for a future tennis game
 * (SPEC.md 5.7): it gives each court as a rectangle in world coordinates, so a game can
 * reuse it without the drawing.
 */
import { pointInRings } from "../../core/geometry2d.ts";
import { KIND } from "../facades/geometry.ts";
import { sampleTerrain } from "../../world/terrain.ts";
import type { WorldData } from "../../world/types.ts";
import type { Kit, P2, Paint } from "./kit.ts";
import { longestEdgeAxis } from "./rutherford.ts";
import { LINE, outlineRect, post, stripe } from "./sportsfield.ts";

export const TENNIS_BLOCK_ID = "way/30176609";
/** ITF court: 23.77 m between baselines, 10.97 m between doubles sidelines (singles 8.23 m). */
export const TENNIS_COURT_SIZE = { length: 23.77, width: 10.97, singles: 8.23, service: 6.4 } as const;

export interface TennisCourt {
  id: number;
  /** Centre in world metres (x east, z south). */
  centre: P2;
  /** Unit vector in world metres from one baseline to the other. */
  along: P2;
  /** Unit vector in world metres along a baseline. */
  across: P2;
  length: number;
  width: number;
  /** The same rectangle in the block's frame: [s0, s1] along `along`, [d0, d1] along `across`. */
  s: readonly [number, number];
  d: readonly [number, number];
}

export interface TennisLayout {
  /** World direction of +s in the block frame. */
  axis: P2;
  /** The mapped block, in the frame. */
  block: { s: readonly [number, number]; d: readonly [number, number] };
  courts: TennisCourt[];
}

const toWorld = (axis: P2, [s, d]: P2): P2 => [s * axis[0] - d * axis[1], s * axis[1] + d * axis[0]];

/** The four courts, two along the long side by two across it, from the OSM block outline. */
export function tennisLayout(world: Pick<WorldData, "areas">): TennisLayout | null {
  const area = world.areas.find((a) => a.id === TENNIS_BLOCK_ID);
  if (!area) return null;
  const ring = area.rings[0]!;
  const axis = longestEdgeAxis(ring);
  const points = Array.from({ length: ring.length / 2 }, (_, i): P2 => {
    const [x, z] = [ring[i * 2]!, ring[i * 2 + 1]!];
    return [x * axis[0] + z * axis[1], -x * axis[1] + z * axis[0]];
  });
  const block = {
    s: [Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0]))] as const,
    d: [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))] as const,
  };
  // Inside the fence line: a metre of run-off, then two cells each way.
  const margin = 1.4;
  const cellS = (block.s[1] - block.s[0] - margin * 2) / 2;
  const cellD = (block.d[1] - block.d[0] - margin * 2) / 2;
  const courts: TennisCourt[] = [];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const cs = block.s[0] + margin + cellS * (i + 0.5);
      const cd = block.d[0] + margin + cellD * (j + 0.5);
      const { length, width } = TENNIS_COURT_SIZE;
      courts.push({
        id: i * 2 + j, centre: toWorld(axis, [cs, cd]), along: axis, across: toWorld(axis, [0, 1]), length, width,
        s: [cs - length / 2, cs + length / 2], d: [cd - width / 2, cd + width / 2],
      });
    }
  }
  return { axis, block, courts };
}

const APRON: Paint = { surface: "smooth", color: "#b4513f", kind: KIND.bare };
const COURT: Paint = { surface: "smooth", color: "#4d8a62", kind: KIND.bare };
const NET: Paint = { surface: "smooth", color: "#2a2e36", kind: KIND.bare };
const TAPE: Paint = { surface: "smooth", color: "#f1f3f6", kind: KIND.bare };
const FENCE: Paint = { surface: "smooth", color: "#2f4a3a", kind: KIND.bare };
const SKIRT: Paint = { surface: "concrete", color: "#b9bcc4", kind: KIND.bare };

const FENCE_HEIGHT = 3.4;
const FENCE_INSET = 0.7;
/** The terrace stands this far above the terrain's level there, and its skirt reaches this far below it. */
const TERRACE_RISE = 0.2;
const TERRACE_DEPTH = 3.5;

/** The median ground height inside the block, over the part that has real terrain. */
export function blockLevel(world: WorldData, layout: TennisLayout): number {
  const ring = world.areas.find((a) => a.id === TENNIS_BLOCK_ID)!.rings;
  const { bounds, terrain } = world;
  const heights: number[] = [];
  const [a, b] = [layout.block.s, layout.block.d];
  for (let s = a[0]; s <= a[1]; s += 1.5) {
    for (let d = b[0]; d <= b[1]; d += 1.5) {
      const [x, z] = toWorld(layout.axis, [s, d]);
      if (z > bounds.minZ + 4 && pointInRings(x, z, ring)) heights.push(sampleTerrain(terrain, x, z));
    }
  }
  heights.sort((p, q) => p - q);
  return heights.length ? heights[Math.floor(heights.length / 2)]! : 41.3;
}

function courtLines(kit: Kit, court: TennisCourt, y: number): void {
  const { s, d } = court;
  const { singles, service } = TENNIS_COURT_SIZE;
  const mid = (s[0] + s[1]) / 2, dm = (d[0] + d[1]) / 2;
  const line = (a: P2, b: P2): void => stripe(kit, a, b, y, 0.1, LINE);
  line([s[0], d[0]], [s[1], d[0]]);
  line([s[0], d[1]], [s[1], d[1]]);
  line([s[0], dm - singles / 2], [s[1], dm - singles / 2]);
  line([s[0], dm + singles / 2], [s[1], dm + singles / 2]);
  line([s[0], d[0]], [s[0], d[1]]);
  line([s[1], d[0]], [s[1], d[1]]);
  for (const side of [-1, 1]) line([mid + side * service, dm - singles / 2], [mid + side * service, dm + singles / 2]);
  line([mid - service, dm], [mid + service, dm]);
}

/** A net across the court's middle, with a white tape on top and a post at each end. */
function net(kit: Kit, court: TennisCourt, y: number): void {
  const mid = (court.s[0] + court.s[1]) / 2;
  const [d0, d1] = [court.d[0] - 0.9, court.d[1] + 0.9];
  for (const side of [-1, 1]) {
    const at = (d: number, h: number): [number, number, number] => [mid + side * 0.015, y + h, d];
    kit.quad([at(d0, 0.05), at(d1, 0.05), at(d1, 0.92), at(d0, 0.92)], [side, 0, 0], NET);
    kit.quad([at(d0, 0.92), at(d1, 0.92), at(d1, 1.0), at(d0, 1.0)], [side, 0, 0], TAPE);
  }
  for (const d of [d0, d1]) post(kit, mid, d, 0.05, y, y + 1.07, TAPE);
}

/** A double-sided vertical panel from `p` to `q`, between two heights. */
function panel(kit: Kit, p: P2, q: P2, y0: number, y1: number, paint: Paint): void {
  const normal: [number, number, number] = [q[1] - p[1], 0, -(q[0] - p[0])];
  const corners: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]] =
    [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]];
  kit.quad(corners, normal, paint);
  kit.quad(corners, [-normal[0], 0, -normal[2]], paint);
}

/**
 * A fence on the block's four sides: posts, a dark windscreen to 1.6 m, a top rail, and thin
 * blocking prisms as tall as the posts.
 */
function fence(kit: Kit, s0: number, s1: number, d0: number, d1: number, y: number): void {
  const corners: P2[] = [[s0, d0], [s1, d0], [s1, d1], [s0, d1]];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4]!;
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6);
    const at = (k: number): P2 => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    // Where the collision's ground (beyond the terrain's edge: its edge row) climbs the bank to Molson Hall within
    // a fence height of the posts, a run would be shorter than a fence over it: that stretch is left out.
    const low = (p: P2): boolean => kit.ground(p) < y + FENCE_HEIGHT - 1.5;
    for (let k = 0; k <= n; k++) {
      const [s, d] = at(k);
      if (low([s, d])) kit.prism(outlineRect(s - 0.07, s + 0.07, d - 0.07, d + 0.07), y, y + FENCE_HEIGHT + 0.1, FENCE, null);
    }
    for (let k = 0; k < n; k++) {
      const [p, q] = [at(k), at(k + 1)];
      if (!low(p) || !low(q)) continue;
      panel(kit, p, q, y + 0.1, y + 1.6, FENCE);
      const thin = 0.07;
      const horizontal = Math.abs(p[1] - q[1]) < 1e-6;
      kit.solid(horizontal
        ? outlineRect(Math.min(p[0], q[0]), Math.max(p[0], q[0]), p[1] - thin, p[1] + thin)
        : outlineRect(p[0] - thin, p[0] + thin, Math.min(p[1], q[1]), Math.max(p[1], q[1])), y - 0.1, y + FENCE_HEIGHT);
    }
  });
}

/** Terrace, courts, nets and fence; built inside the athletics landmark's range (athletics.ts), last. */
export function buildTennisCourts(kit: Kit): void {
  const layout = tennisLayout(kit.world);
  if (!layout) return;
  const level = blockLevel(kit.world, layout);
  kit.frame("tennis-courts", layout.axis, level);
  const { block, courts } = layout;
  const terrace = outlineRect(block.s[0], block.s[1], block.d[0], block.d[1]);
  const top = TERRACE_RISE;
  kit.prism(terrace, -TERRACE_DEPTH, top, SKIRT, APRON);
  kit.floor(terrace, top);
  for (const court of courts) {
    kit.cap(outlineRect(court.s[0] - 0.5, court.s[1] + 0.5, court.d[0] - 0.5, court.d[1] + 0.5), top + 0.02, COURT);
    courtLines(kit, court, top + 0.04);
    net(kit, court, top + 0.02);
  }
  fence(kit, block.s[0] + FENCE_INSET, block.s[1] - FENCE_INSET, block.d[0] + FENCE_INSET, block.d[1] - FENCE_INSET, top);
}

