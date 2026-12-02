import { beforeAll, describe, expect, it } from "vitest";
import { blockLayout, COURT, courtPlaces, FENCE_INSET, GATE_WIDTH } from "../src/activities/tennis/court.ts";
import { PHYSICS } from "../src/activities/tennis/ball.ts";
import { createPlayer, stepPlayer } from "../src/player/controller.ts";
import { buildLandmarks, type BuiltLandmarks } from "../src/render/landmarks/build.ts";
import { tennisCourts } from "../src/render/landmarks/tennisCourts.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

let world: WorldData;
let built: BuiltLandmarks;
let collision: FootprintCollision;
const layout = blockLayout();

/** A world point `s` along the courts' length and `d` across, from the block centre. */
const at = (s: number, d: number) => ({
  x: layout.centre.x + layout.along.x * s + layout.across.x * d,
  z: layout.centre.z + layout.along.z * s + layout.across.z * d,
});

/** Whether a walker can go from a to b: walks it with the real controller and checks it arrives. */
function walkable(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  let player = createPlayer(collision, a.x, a.z);
  for (let i = 0; i < 1500; i++) {
    const dx = b.x - player.position.x, dz = b.z - player.position.z;
    if (Math.hypot(dx, dz) < 0.4) return true;
    player = stepPlayer(player, { forward: 1, right: 0, sprint: false, jump: false, cameraYaw: Math.atan2(dx, -dz) }, collision, world.bounds, 1 / 60);
  }
  return false;
}

beforeAll(async () => {
  world = await loadRealWorld();
  built = buildLandmarks(world, [tennisCourts]);
  collision = new FootprintCollision(world, built);
});

describe("tennis courts landmark", () => {
  it("lies inside the playable area", () => {
    for (const [x, z] of [[-639.1, -854.99], [-598.05, -895.15]] as const) {
      expect(x).toBeGreaterThan(world.bounds.minX);
      expect(z).toBeGreaterThan(world.bounds.minZ + 20);
    }
  });

  it("is the mapped 2 x 2 block with room for four full courts", () => {
    expect(layout.halfAlong * 2).toBeGreaterThan(2 * COURT.length);
    expect(layout.halfAcross * 2).toBeGreaterThan(2 * COURT.width);
    expect(courtPlaces(layout)).toHaveLength(4);
  });

  it("draws geometry and blocking pieces from the same outlines", () => {
    expect(built.geometry.getAttribute("position").count).toBeGreaterThan(1000);
    expect(built.solids.length).toBeGreaterThan(10);
    expect(built.solids.some((s) => s.floor)).toBe(true);
    expect(built.solids.filter((s) => s.barrier).length).toBeGreaterThan(8);
  });

  it("walks in through the gate over the mapped fence opening, and between all four courts", () => {
    // OSM's fence (ways 1275806390 and 1275806391) is open at s -28.7 to -23.3 on the +d side.
    expect(walkable(at(-26, layout.halfAcross + 3), at(-26, layout.halfAcross - 6))).toBe(true);
    // The rest of that side is closed.
    expect(walkable(at(0, layout.halfAcross + 3), at(0, layout.halfAcross - 6))).toBe(false);
    expect(walkable(at(0, -layout.halfAcross - 3), at(0, -layout.halfAcross + 6))).toBe(false);
    // Between the courts: a divider stops a walker, and its open corners let them round.
    expect(walkable(at(-8, -3), at(-8, 3))).toBe(false);
    const end = layout.halfAlong - FENCE_INSET - GATE_WIDTH / 2;
    expect(walkable(at(end, -6), at(end, 6))).toBe(true);
    expect(walkable(at(-end, 6), at(-end, -6))).toBe(true);
    const side = layout.halfAcross - FENCE_INSET - GATE_WIDTH / 2;
    expect(walkable(at(-6, side), at(6, side))).toBe(true);
    expect(walkable(at(-6, -side), at(6, -side))).toBe(true);
  });

  it("stops a walker at the net", () => {
    const p = courtPlaces(layout)[2]!;
    const from = { x: p.x - layout.along.x * 3, z: p.z - layout.along.z * 3 };
    const to = { x: p.x + layout.along.x * 3, z: p.z + layout.along.z * 3 };
    expect(walkable(from, to)).toBe(false);
    // And a walker on either side stands on the court slab.
    expect(collision.surfaceHeight(from.x, from.z, 100)).toBeCloseTo(collision.surfaceHeight(to.x, to.z, 100), 1);
  });

  it("puts the ball's fence where the fence is drawn", () => {
    expect(PHYSICS.fenceHalfLength).toBeCloseTo(layout.pitchAlong / 2 - FENCE_INSET, 6);
    expect(PHYSICS.fenceHalfWidth).toBeCloseTo(layout.pitchAcross / 2 - FENCE_INSET, 6);
  });
});
