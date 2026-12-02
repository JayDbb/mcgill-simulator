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
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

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
/** Mid grey slate — too-dark slate reads as a floating black chevron under the pixel look. */
const SLATE: Paint = { surface: "smooth", color: "#6a727a", kind: KIND.bare };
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
  if (length > 4) dentils(kit, wall, 0.3, length - 0.3, BIRKS_HEIGHT.eave - 0.8, TRIM, 0.5, 0.32, 0.28);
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
  kit.prism(porchPlan, 0.1, BIRKS_HEIGHT.porch, WALL, TRIM, SHADE);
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
    const [ax, az] = FRONT.along;
    const half = 14;
    const r0 = [cx - ax * half, ridge, cz - az * half] as const;
    const r1 = [cx + ax * half, ridge, cz + az * half] as const;
    const ring = ccw(roofPlan);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      const mid: [number, number, number] = [(a[0] + b[0]) / 2, eave + (ridge - eave) * 0.5, (a[1] + b[1]) / 2];
      const toward = [mid[0] - cx, 1, mid[2] - cz] as const;
      kit.quad(
        [[a[0], eave, a[1]], [b[0], eave, b[1]], [r1[0], r1[1], r1[2]], [r0[0], r0[1], r0[2]]],
        toward,
        SLATE,
      );
    }
    porch(kit);
  },
};
