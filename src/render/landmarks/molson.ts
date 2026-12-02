/**
 * Percival Molson Memorial Stadium field (FEAT-201.8 / FEAT-215.5): the playing surface,
 * red running track, side bleachers, yellow goal posts, scoreboard and light towers.
 *
 * Plan: OSM pitch way/166433461 for the turf outline; the stadium bowl is way/165265805.
 * Openly licensed photographs (docs/provenance/landmark-references.json) show a red track
 * around green turf with white yard lines, steep metal bleachers on the mountain side, a
 * lower stand opposite, H-shaped yellow posts and a dark scoreboard at one end. No McGill
 * logos, crests, lettering or sponsor marks are drawn.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, rect, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { PALETTE } from "../tokens.ts";

/** OSM pitch corners (way/166433461), world metres, CCW. */
const PITCH: readonly P2[] = [
  [-447.09, -658.73],
  [-430.54, -757.74],
  [-367.09, -747.06],
  [-383.08, -648.41],
];

const TURF: Paint = { surface: "flat", color: "#3f7a3a", kind: KIND.bare };
const TRACK: Paint = { surface: "flat", color: "#a24a36", kind: KIND.bare };
const LANE: Paint = { surface: "smooth", color: "#ece6d8", kind: KIND.bare };
const SEAT: Paint = { surface: "smooth", color: "#c8c4bc", kind: KIND.bare };
const RAIL: Paint = { surface: "smooth", color: "#9a968c", kind: KIND.bare };
const CONCRETE: Paint = { surface: "smooth", color: "#8f8b82", kind: KIND.bare };
const POST: Paint = { surface: "smooth", color: "#e6c43a", kind: KIND.bare };
const BOARD: Paint = { surface: "smooth", color: "#1a1c22", kind: KIND.bare };
const POLE: Paint = { surface: "smooth", color: "#6e6a62", kind: KIND.bare };
const LAMP: Paint = { surface: "smooth", color: "#d8d2c4", kind: KIND.bare, lit: 0.35 };

const TRACK_WIDTH = 12;
/** Canadian football length in yards, including end zones. */
const FIELD_YARDS = 150;

function offsetRing(poly: readonly P2[], out: number): P2[] {
  const n = poly.length;
  const result: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = poly[(i + n - 1) % n]!;
    const b = poly[i]!;
    const c = poly[(i + 1) % n]!;
    const ax = b[0] - a[0], az = b[1] - a[1];
    const bx = c[0] - b[0], bz = c[1] - b[1];
    const al = Math.hypot(ax, az) || 1;
    const bl = Math.hypot(bx, bz) || 1;
    // Right-hand normals of a CCW ring point outward.
    const n1x = az / al, n1z = -ax / al;
    const n2x = bz / bl, n2z = -bx / bl;
    let nx = n1x + n2x, nz = n1z + n2z;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl;
    nz /= nl;
    const miter = Math.min(2.5, 1 / Math.max(0.25, n1x * nx + n1z * nz));
    result.push([b[0] + nx * out * miter, b[1] + nz * out * miter]);
  }
  return ccw(result);
}

function lerp(a: P2, b: P2, t: number): P2 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** A thin painted strip across the pitch; no collision. */
function stripe(kit: Kit, a: P2, b: P2, width: number, y: number, paint: Paint): void {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  const nx = dz / len, nz = -dx / len;
  const h = width / 2;
  const poly = ccw([
    [a[0] - nx * h, a[1] - nz * h],
    [a[0] + nx * h, a[1] + nz * h],
    [b[0] + nx * h, b[1] + nz * h],
    [b[0] - nx * h, b[1] - nz * h],
  ]);
  kit.cap(poly, y, paint);
}

function trackLanes(kit: Kit, outer: readonly P2[], inner: readonly P2[], y: number): void {
  const lanes = 6;
  for (let i = 1; i < lanes; i++) {
    const t = i / lanes;
    const ring = outer.map((o, k) => {
      const inn = inner[k]!;
      return [o[0] + (inn[0] - o[0]) * t, o[1] + (inn[1] - o[1]) * t] as P2;
    });
    for (let k = 0; k < ring.length; k++) {
      stripe(kit, ring[k]!, ring[(k + 1) % ring.length]!, 0.12, y + 0.01, LANE);
    }
  }
}

function yardLines(kit: Kit, pitch: readonly P2[], y: number): void {
  const [nw, sw, se, ne] = pitch;
  // Long sides run roughly north→south on the west and south→north on the east.
  for (let yard = 0; yard <= FIELD_YARDS; yard += 5) {
    const t = yard / FIELD_YARDS;
    const a = lerp(nw!, sw!, t);
    const b = lerp(ne!, se!, t);
    const thick = yard === 0 || yard === FIELD_YARDS || yard === 20 || yard === 130 || yard === 75 ? 0.35 : 0.18;
    stripe(kit, a, b, thick, y, LANE);
  }
  stripe(kit, nw!, sw!, 0.22, y, LANE);
  stripe(kit, ne!, se!, 0.22, y, LANE);
  stripe(kit, nw!, ne!, 0.22, y, LANE);
  stripe(kit, sw!, se!, 0.22, y, LANE);
}

function goalAt(kit: Kit, left: P2, right: P2, outward: P2, y0: number): void {
  const mid = lerp(left, right, 0.5);
  const base: P2 = [mid[0] + outward[0] * 1.5, mid[1] + outward[1] * 1.5];
  const acrossX = right[0] - left[0], acrossZ = right[1] - left[1];
  const acrossLen = Math.hypot(acrossX, acrossZ) || 1;
  const across: P2 = [acrossX / acrossLen, acrossZ / acrossLen];
  for (const side of [-2.8, 2.8]) {
    const p: P2 = [base[0] + across[0] * side, base[1] + across[1] * side];
    kit.prism(rect(p[0] - 0.08, p[0] + 0.08, p[1] - 0.08, p[1] + 0.08), y0, y0 + 9.5, POST, POST, POST);
  }
  const L: P2 = [base[0] - across[0] * 2.8, base[1] - across[1] * 2.8];
  const R: P2 = [base[0] + across[0] * 2.8, base[1] + across[1] * 2.8];
  kit.prism(ccw([
    [L[0] - across[0] * 0.08, L[1] - across[1] * 0.08],
    [L[0] + across[0] * 0.08, L[1] + across[1] * 0.08],
    [R[0] + across[0] * 0.08, R[1] + across[1] * 0.08],
    [R[0] - across[0] * 0.08, R[1] - across[1] * 0.08],
  ]), y0 + 9.2, y0 + 9.5, POST, POST, POST);
  const stem: P2 = [base[0] + outward[0] * 1.1, base[1] + outward[1] * 1.1];
  kit.prism(rect(stem[0] - 0.1, stem[0] + 0.1, stem[1] - 0.1, stem[1] + 0.1), y0, y0 + 4.2, POST, POST, POST);
}

function goalPosts(kit: Kit, pitch: readonly P2[], y0: number): void {
  const [nw, sw, se, ne] = pitch;
  const northOut = edgeWall(ne!, nw!).out;
  const southOut = edgeWall(sw!, se!).out;
  goalAt(kit, nw!, ne!, northOut, y0);
  goalAt(kit, sw!, se!, southOut, y0);
}

/** Tiered metal bleachers along one side of the pitch. */
function stand(kit: Kit, a: P2, b: P2, rows: number, rise: number, run: number, y0: number): void {
  const wall = edgeWall(a, b);
  const face: Wall = { origin: onWall(wall, 0, 0), along: wall.along, out: wall.out };
  for (let row = 0; row < rows; row++) {
    const d0 = 1.4 + row * run;
    const d1 = d0 + run * 0.92;
    const y1 = y0 + 1.1 + row * rise;
    const poly = ccw([
      onWall(face, 2, d0),
      onWall(face, wall.length - 2, d0),
      onWall(face, wall.length - 2, d1),
      onWall(face, 2, d1),
    ]);
    kit.prism(poly, y0, y1, CONCRETE, SEAT, CONCRETE);
    kit.solid(poly, y0, y1);
    if (row % 4 === 3) {
      kit.slab(face, 2, wall.length - 2, y1, y1 + 0.85, 0.08, RAIL, -d1);
    }
  }
}

function scoreboard(kit: Kit, pitch: readonly P2[], y0: number): void {
  const [nw, , , ne] = pitch;
  const wall = edgeWall(ne!, nw!);
  const half = 9;
  const deep = 1.1;
  const poly = ccw([
    onWall(wall, wall.length / 2 - half, 16 - deep),
    onWall(wall, wall.length / 2 + half, 16 - deep),
    onWall(wall, wall.length / 2 + half, 16 + deep),
    onWall(wall, wall.length / 2 - half, 16 + deep),
  ]);
  kit.prism(poly, y0 + 6, y0 + 14.5, BOARD, BOARD, BOARD);
  kit.solid(poly, y0 + 6, y0 + 14.5);
  for (const side of [-half + 1.2, half - 1.2]) {
    const p = onWall(wall, wall.length / 2 + side, 16);
    kit.prism(rect(p[0] - 0.25, p[0] + 0.25, p[1] - 0.25, p[1] + 0.25), y0, y0 + 6.2, POLE, POLE, POLE);
    kit.solid(rect(p[0] - 0.25, p[0] + 0.25, p[1] - 0.25, p[1] + 0.25), y0, y0 + 6.2);
  }
}

function lights(kit: Kit, pitch: readonly P2[], y0: number): void {
  const [nw, sw, se, ne] = pitch;
  const spots: readonly (readonly [P2, P2, number])[] = [
    [nw!, sw!, 0.22],
    [nw!, sw!, 0.78],
    [se!, ne!, 0.22],
    [se!, ne!, 0.78],
  ];
  for (const [a, b, t] of spots) {
    const wall = edgeWall(a, b);
    const p = onWall(wall, wall.length * t, 22);
    kit.prism(rect(p[0] - 0.28, p[0] + 0.28, p[1] - 0.28, p[1] + 0.28), y0, y0 + 28, POLE, POLE, POLE);
    kit.solid(rect(p[0] - 0.28, p[0] + 0.28, p[1] - 0.28, p[1] + 0.28), y0, y0 + 28);
    kit.prism(rect(p[0] - 1.6, p[0] + 1.6, p[1] - 0.7, p[1] + 0.7), y0 + 27.2, y0 + 28.6, LAMP, LAMP, LAMP);
  }
}

export const molson: Landmark = {
  name: "molson-stadium",
  replaces: [],
  build(kit) {
    kit.frame("molson-stadium");
    const pitch = ccw([...PITCH]);
    const centre: P2 = [
      pitch.reduce((s, p) => s + p[0], 0) / pitch.length,
      pitch.reduce((s, p) => s + p[1], 0) / pitch.length,
    ];
    kit.datum = kit.ground(centre);
    const y0 = 0.12;
    const outer = offsetRing(pitch, TRACK_WIDTH);
    // Raised decks so the red track and turf read above the terrain snow.
    kit.prism(outer, y0, y0 + 0.08, TRACK, TRACK, TRACK);
    kit.prism(pitch, y0 + 0.02, y0 + 0.1, TURF, TURF, TURF);
    trackLanes(kit, outer, pitch, y0 + 0.09);
    yardLines(kit, pitch, y0 + 0.11);
    // Mountain / west long side is the tall stand; east side is lower; a short bank at the south end.
    stand(kit, pitch[0]!, pitch[1]!, 14, 0.42, 0.78, y0);
    stand(kit, pitch[2]!, pitch[3]!, 8, 0.38, 0.72, y0);
    stand(kit, pitch[1]!, pitch[2]!, 5, 0.36, 0.7, y0);
    goalPosts(kit, pitch, y0);
    scoreboard(kit, pitch, y0);
    lights(kit, pitch, y0);
    for (let i = 0; i < pitch.length; i++) {
      stripe(kit, pitch[i]!, pitch[(i + 1) % pitch.length]!, 0.28, y0 + 0.05, {
        surface: "smooth", color: PALETTE.snowLight, kind: KIND.bare,
      });
    }
  },
};
