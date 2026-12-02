/**
 * The McGill tennis courts beside Forbes Field and Molson Hall (FEAT-221): four courts in a 2 x 2
 * block on a terracotta apron, with green playing surfaces, white lines, nets and an open chain-link
 * fence (windscreen on the back sides only) with dividers and gates.
 *
 * Placement: OSM pitch way 30176609 (`courts=4`, sport tennis) gives the block's outline, 34 x 57
 * m, and its orientation: its long edge runs south-west to north-east. That the courts' length
 * runs along the long edge, with two courts end to end and two side by side, is our reading of
 * the dimensions (two 23.77 m courts and run-off fit 57 m; two 10.97 m courts fit 34 m); the
 * owner's aerial reference is consistent with it but cannot settle the orientation of each net.
 * Court colours follow that aerial (green surface in a red apron). No lettering or logos.
 *
 * The geometry and the ball's fence come from `src/activities/tennis/court.ts`, so the drawn
 * fence, the blocking fence and the game's walls are one set of numbers.
 */
import { blockLayout, courtPlaces, COURT, FENCE_INSET, FENCE_HEIGHT, GATE_WIDTH } from "../../activities/tennis/court.ts";
import { KIND } from "../facades/geometry.ts";
import { ccw, rect, type Kit, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const APRON: Paint = { surface: "smooth", color: "#b4553c", kind: KIND.bare };
const SURFACE: Paint = { surface: "smooth", color: "#3d9a58", kind: KIND.bare };
const LINE: Paint = { surface: "smooth", color: "#f4f1e6", kind: KIND.bare };
const POST: Paint = { surface: "smooth", color: "#3a3d40", kind: KIND.bare };
const NET: Paint = { surface: "smooth", color: "#1f2428", kind: KIND.bare };
const TAPE: Paint = { surface: "smooth", color: "#e6e2d6", kind: KIND.bare };
/** Posts and rails of the chain-link fence: thin galvanised steel, so the courts show through it. */
const FENCE: Paint = { surface: "smooth", color: "#aeb4b8", kind: KIND.bare };
/** The windscreen on the back sides only: a low-contrast green-grey band above eye height. */
const SCREEN: Paint = { surface: "smooth", color: "#7f9a88", kind: KIND.bare };

/** Thickness of a fence line, in metres, and the spacing of its posts. */
const FENCE_THICK = 0.12;
const POST_SPACING = 3;
const LEVEL_UP = 0.025;

/** Span along a line that is open: [from, to] in metres along it. */
type Gap = readonly [number, number];

export const tennisCourts: Landmark = {
  name: "tennis-courts",
  replaces: [],
  needs: ["way/28994377"],
  build(kit: Kit) {
    const layout = blockLayout();
    kit.frame("tennis-courts", [layout.along.x, layout.along.z], 0);
    const [cs, cd] = kit.toFrame([layout.centre.x, layout.centre.z]);

    // A level slab a little above the mean ground; the pitch is flat in reality.
    // Level with the highest ground under it, so no terrain pokes through the playing surface.
    let high = -Infinity;
    for (let a = -layout.halfAlong; a <= layout.halfAlong; a += 3) {
      for (let c = -layout.halfAcross; c <= layout.halfAcross; c += 3) high = Math.max(high, kit.ground([cs + a, cd + c]));
    }
    kit.datum = high + 0.05;

    const s0 = cs - layout.halfAlong, s1 = cs + layout.halfAlong;
    const d0 = cd - layout.halfAcross, d1 = cd + layout.halfAcross;
    const slab = ccw(rect(s0, s1, d0, d1));
    kit.prism(slab, "ground", 0, APRON, APRON);
    kit.floor(slab, 0);

    const places = courtPlaces(layout).map((p) => kit.toFrame([p.x, p.z]));
    for (const [ns, nd] of places) drawCourt(kit, ns, nd);

    const e = FENCE_INSET;
    const spanS = s1 - s0 - 2 * e;
    const spanD = d1 - d0 - 2 * e;
    // Perimeter. OSM already maps a low fence on this outline (ways 1275806390 and 1275806391,
    // 1.5 m by default, drawn and collided by the barrier layer) with one opening, 5.4 m wide at
    // the south-west end of the long side that faces Forbes Field. Ours is the tall fence of the
    // real courts, a little inside it, with its gate over the same opening.
    const gate: Gap = [0, 5.4];
    fenceLine(kit, [s0 + e, d1 - e], [s1 - e, d1 - e], [gate]);
    approach(kit, s0 + e + gate[1] / 2, d1, gate[1]);
    fenceLine(kit, [s0 + e, d0 + e], [s1 - e, d0 + e], [], true);
    fenceLine(kit, [s0 + e, d0 + e], [s0 + e, d1 - e], []);
    fenceLine(kit, [s1 - e, d0 + e], [s1 - e, d1 - e], [], true);

    // Dividers between the courts, each open at its far corners so every court can be reached.
    fenceLine(kit, [s0 + e, cd], [s1 - e, cd], [[0.1, GATE_WIDTH], [spanS - GATE_WIDTH, spanS - 0.1]]);
    fenceLine(kit, [cs, d0 + e], [cs, d1 - e], [[0.1, GATE_WIDTH], [spanD - GATE_WIDTH, spanD - 0.1]]);
  },
};

/**
 * Low steps from the ground up to the slab in front of a gate: a walker steps up about 0.45 m at
 * a time, and the pitch is flat while the ground beside it falls away.
 */
function approach(kit: Kit, s: number, edge: number, width: number): void {
  const rise = -kit.ground([s, edge + 1]);
  const n = Math.ceil(rise / 0.4);
  for (let k = 1; k < n; k++) {
    const top = -(rise * k) / n;
    const poly = ccw(rect(s - width / 2, s + width / 2, edge + (n - k - 1) * 0.7, edge + (n - k) * 0.7));
    kit.prism(poly, "ground", top, APRON, APRON);
    kit.floor(poly, top);
  }
}

function stripe(kit: Kit, s0: number, s1: number, d0: number, d1: number, y: number, paint: Paint): void {
  kit.cap(ccw(rect(s0, s1, d0, d1)), y, paint);
}

/** One court centred on its net at (ns, nd): green surface, lines, net and posts. */
function drawCourt(kit: Kit, ns: number, nd: number): void {
  const hl = COURT.halfLength, hw = COURT.halfWidth, sw = COURT.singlesHalfWidth, lw = COURT.lineWidth / 2;
  const surface = ccw(rect(ns - hl - 1.8, ns + hl + 1.8, nd - hw - 1.4, nd + hw + 1.4));
  kit.cap(surface, LEVEL_UP, SURFACE);
  const y = LEVEL_UP * 2;
  // Baselines and sidelines (along s, the court's length).
  for (const sign of [-1, 1]) {
    stripe(kit, ns + sign * hl - lw, ns + sign * hl + lw, nd - hw, nd + hw, y, LINE);
    stripe(kit, ns - hl, ns + hl, nd + sign * hw - lw, nd + sign * hw + lw, y, LINE);
    stripe(kit, ns - hl, ns + hl, nd + sign * sw - lw, nd + sign * sw + lw, y, LINE);
    stripe(kit, ns + sign * COURT.serviceLine - lw, ns + sign * COURT.serviceLine + lw, nd - sw, nd + sw, y, LINE);
  }
  stripe(kit, ns - COURT.serviceLine, ns + COURT.serviceLine, nd - lw, nd + lw, y, LINE);

  // Net and posts. The net stands across the court (along d) at s = ns.
  const post = COURT.halfWidth + COURT.postOffset;
  const ne = 0.03;
  for (const sign of [-1, 1]) {
    kit.box(ns - 0.07, ns + 0.07, nd + sign * post - 0.07, nd + sign * post + 0.07, 0, COURT.netPostHeight + 0.05, POST);
  }
  const mid = COURT.netCentreHeight;
  for (const side of [-1, 1]) {
    for (const faceOut of [-1, 1]) {
      const a = nd + side * post, b = nd;
      kit.quad(
        [[ns, 0, a], [ns, 0, b], [ns, mid, b], [ns, COURT.netPostHeight, a]],
        [ns + faceOut, 0.5, (a + b) / 2],
        NET,
      );
    }
  }
  // White tape along the top, drawn as two thin slats.
  for (const side of [-1, 1]) {
    const a = nd + side * post, b = nd;
    const low = Math.min(a, b), high = Math.max(a, b);
    stripe(kit, ns - 0.04, ns + 0.04, low, high, (mid + COURT.netPostHeight) / 2 + 0.02, TAPE);
  }
  // The net blocks walking and the ball but not the camera.
  const poly = ccw(rect(ns - ne, ns + ne, nd - post, nd + post));
  kit.solid(poly, 0, COURT.netPostHeight);
  const solid = kit.solids.at(-1)!;
  solid.landable = false;
  solid.barrier = true;
  solid.passRays = true;
}

/**
 * A fence along a line from a to b (frame coordinates, y up to the fence height): posts, rails
 * and thin blocking prisms, with `gaps` (distances along the line) left open and framed by taller
 * gateposts.
 */
function fenceLine(kit: Kit, a: P2, b: P2, gaps: readonly Gap[], screen = false): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length;
  const at = (t: number): P2 => [a[0] + ux * t, a[1] + uz * t];
  const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
  // Solid spans between the gaps.
  const spans: Gap[] = [];
  let from = 0;
  for (const [g0, g1] of sorted) {
    if (g0 > from) spans.push([from, g0]);
    from = g1;
  }
  if (from < length) spans.push([from, length]);

  const h = FENCE_THICK / 2;
  const strip = (t0: number, t1: number, y0: number, y1: number, paint: Paint, w = h): void => {
    const p = at(t0), q = at(t1);
    const nx = -uz * w, nz = ux * w;
    const poly = ccw([[p[0] - nx, p[1] - nz], [q[0] - nx, q[1] - nz], [q[0] + nx, q[1] + nz], [p[0] + nx, p[1] + nz]]);
    kit.prism(poly, y0, y1, paint, paint, paint);
  };
  for (const [t0, t1] of spans) {
    const posts = Math.max(1, Math.round((t1 - t0) / POST_SPACING));
    for (let i = 0; i <= posts; i++) {
      const t = t0 + ((t1 - t0) * i) / posts;
      strip(t - 0.07, t + 0.07, 0, FENCE_HEIGHT, FENCE, 0.07);
    }
    for (const y of [0.1, FENCE_HEIGHT / 3, (FENCE_HEIGHT * 2) / 3, FENCE_HEIGHT - 0.05]) strip(t0, t1, y, y + 0.06, FENCE, 0.04);
    // Back sides only: a windscreen over the top third; the rest stays open chain link.
    if (screen) strip(t0, t1, FENCE_HEIGHT * 0.55, FENCE_HEIGHT - 0.1, SCREEN, 0.015);
    // Collision: a thin prism that stops the player but not the camera.
    const p = at(t0), q = at(t1);
    const nx = -uz * h, nz = ux * h;
    kit.solid(ccw([[p[0] - nx, p[1] - nz], [q[0] - nx, q[1] - nz], [q[0] + nx, q[1] + nz], [p[0] + nx, p[1] + nz]]), 0, FENCE_HEIGHT);
    const solid = kit.solids.at(-1)!;
    solid.landable = false;
    solid.barrier = true;
    solid.passRays = true;
  }
  // Gateposts, a little taller than the fence.
  for (const [g0, g1] of sorted) {
    for (const t of [g0, g1]) strip(t - 0.09, t + 0.09, 0, FENCE_HEIGHT + 0.3, POST, 0.09);
    strip(g0, g1, FENCE_HEIGHT + 0.2, FENCE_HEIGHT + 0.3, POST, 0.05);
  }
}
