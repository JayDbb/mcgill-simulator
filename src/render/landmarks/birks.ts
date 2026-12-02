/**
 * Birks Building (FEAT-215.6), modelled by hand: grey limestone mass with tall chapel-like
 * arched windows, a deep projecting porch under a pediment, and a steep slate gable roof
 * that reads as the former Divinity Hall.
 *
 * Plan: the OSM outline of way/21341787. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the University Street face; other sides
 * and heights are guesses. Lettering and crests are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Kit, type Paint, type P2, type Wall } from "./kit.ts";
import { footed } from "./footings.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";
import { frontGable } from "./houseRoofs.ts";

/** Pull a CCW ring inward so a roof sits on the mass instead of an axis-aligned AABB. */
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

export const BIRKS_HEIGHT = { porch: 6.5, eave: 13, ridge: 24 } as const;

/**
 * University Street face, walked so out-normal points toward the street (NE). Earlier
 * east→west order aimed the porch into the building and hid it from the review camera.
 */
const FRONT = edgeWall([-126.22, -317.71], [-144.61, -290.46]);

const WALL: Paint = stone("greystone", "#d2ccc0");
const TRIM: Paint = stone("smooth", "#b8b2a4");
/** Mid grey slate (the slate atlas surface, so the roof is textured); too dark reads as a floating black chevron. */
const SLATE: Paint = { surface: "slate", color: "#8a929c", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#2a2a30", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#4a5048";

function facade(kit: Kit, wall: Wall, length: number): void {
  const count = Math.max(1, Math.floor(length / 3.8));
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * length) / count;
    opening(kit, wall, u, 1.1, 3.5, 1.4, { lit: 0.4, frame: FRAME, surround: "#c9c4b4", hood: "flat" });
    roundArch(kit, wall, u, 5.0, 11.0, 1.7, TRIM, { lit: 0.55, frame: FRAME });
  }
  kit.slab(wall, 0, length, BIRKS_HEIGHT.eave - 0.35, BIRKS_HEIGHT.eave + 0.2, 0.3, TRIM);
  if (length > 4) dentils(kit, wall, 0.3, length - 0.3, BIRKS_HEIGHT.eave - 0.8, TRIM, 0.7, 0.32, 0.28);
}

/** Deep projecting chapel porch aimed at University Street. */
function porch(kit: Kit): void {
  const wall = FRONT;
  const mid = wall.length / 2;
  const depth = 6.5;
  const porchPlan = ccw([
    onWall(wall, mid - 4.5, -0.15),
    onWall(wall, mid + 4.5, -0.15),
    onWall(wall, mid + 3.8, depth),
    onWall(wall, mid - 3.8, depth),
  ]);
  kit.prism(porchPlan, footed(kit, porchPlan, 0.1), BIRKS_HEIGHT.porch, WALL, TRIM, SHADE);
  kit.solid(porchPlan, 0.1, BIRKS_HEIGHT.porch);
  const face: Wall = { ...wall, origin: onWall(wall, 0, depth - 0.05) };
  roundArch(kit, face, mid, 0.4, 4.8, 2.6, SHADE, { lit: 0.95, opening: "portal" });
  for (const side of [-1, 1] as const) {
    kit.slab(face, mid + side * 3.0 - 0.4, mid + side * 3.0 + 0.4, 0.15, BIRKS_HEIGHT.porch - 0.1, 0.5, TRIM);
  }
  kit.pediment(face, mid - 4.4, mid + 4.4, BIRKS_HEIGHT.porch, 2.8, 0.2, WALL, TRIM, 0.4);
  kit.prism(porchPlan, BIRKS_HEIGHT.porch, BIRKS_HEIGHT.porch + 0.5, SLATE, SLATE, SLATE);
}

export const birks: Landmark = {
  name: "birks",
  replaces: ["way/21341787"],
  build(kit) {
    kit.frame("birks");
    const building = kit.world.buildings.find((b) => b.id === "way/21341787");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-145, -310]);
    const { eave, ridge } = BIRKS_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      // Skip the street front — porch draws the chapel entry.
      const onFront = wall.out[0] > 0.5 && wall.out[1] > 0.3 && wall.length > 20;
      if (!onFront) facade(kit, wall, wall.length);
    });
    outlineQuoins(kit, outline, 1, eave - 1, TRIM, 5);
    // Oriented chapel roof: AABB hip/gable stretched a giant triangle on this diagonal plan.
    const roofPlan = inset(outline, 1.2);
    const cx = roofPlan.reduce((s, p) => s + p[0], 0) / roofPlan.length;
    const cz = roofPlan.reduce((s, p) => s + p[1], 0) / roofPlan.length;
    // Hip roof in the frame of the street face: the ridge runs along the face and is shortened by the
    // half-width at each end, so every slope has one pitch. (The old ridge was a fixed +/-14 m segment,
    // so the end quads were twisted into a spike that pierced the roof.)
    const [ax, az] = FRONT.along;
    const along = (p: P2): number => (p[0] - cx) * ax + (p[1] - cz) * az;
    const across = (p: P2): number => -(p[0] - cx) * az + (p[1] - cz) * ax;
    const lo = Math.min(...roofPlan.map(along));
    const hi = Math.max(...roofPlan.map(along));
    const mid = (Math.min(...roofPlan.map(across)) + Math.max(...roofPlan.map(across))) / 2;
    const half = (Math.max(...roofPlan.map(across)) - Math.min(...roofPlan.map(across))) / 2;
    const r0 = Math.min(lo + half, (lo + hi) / 2);
    const r1 = Math.max(hi - half, (lo + hi) / 2);
    const onRidge = (p: P2): readonly [number, number, number] => {
      const t = Math.min(r1, Math.max(r0, along(p)));
      return [cx + t * ax - mid * az, ridge, cz + t * az + mid * ax];
    };
    const ring = ccw(roofPlan);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      const [ra, rb] = [onRidge(a), onRidge(b)];
      const toward = [(a[0] + b[0]) / 2 - cx, 1, (a[1] + b[1]) / 2 - cz] as const;
      const eaveA = [a[0], eave, a[1]] as const;
      const eaveB = [b[0], eave, b[1]] as const;
      if (Math.hypot(ra[0] - rb[0], ra[2] - rb[2]) < 0.05) kit.triangle([eaveA, eaveB, ra], toward, SLATE);
      else kit.quad([eaveA, eaveB, rb, ra], toward, SLATE);
    }
    // The steep front gable of Divinity Hall over the porch, with its big arched window and two lancets: the hip
    // roof above keeps its pitch (the ridge is unchanged), the gable crosses it and ends where it meets the slope.
    const gableRise = 9.5;
    const slopeRun = 1.2 + (half * gableRise) / (ridge - eave);
    const fm = FRONT.length / 2;
    frontGable(kit, FRONT, fm - 6.6, fm + 6.6, eave + 0.2, gableRise, slopeRun, WALL, SLATE);
    roundArch(kit, FRONT, fm, eave + 0.9, eave + 5.3, 3.4, TRIM, { lit: 0.55, frame: FRAME });
    for (const side of [-1, 1] as const) {
      roundArch(kit, FRONT, fm + side * 5.4, 7.6, 11.0, 1.3, TRIM, { lit: 0.4, frame: FRAME });
    }
    porch(kit);
  },
};
