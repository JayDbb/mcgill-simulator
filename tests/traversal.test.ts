/** Walks the real pack from the Lower Field spawn to the Arts Building. */
import { describe, expect, it } from "vitest";
import { toLocal } from "../src/core/coords.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { closestOnSegment, pointInRings } from "../src/core/geometry2d.ts";
import { createPlayer, PLAYER, stepPlayer } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { Building } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCampus, route } from "./robustness.ts";

function distanceToWalls(x: number, z: number, building: Building): number {
  let best = Infinity;
  for (const ring of building.rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
      best = Math.min(best, Math.hypot(x - c.x, z - c.z));
    }
  }
  return best;
}

describe("gray-box traversal on real data", () => {
  it("places named buildings where their published coordinates say", async () => {
    const world = await loadRealWorld();
    // Approximate footprint centres read from OpenStreetMap.
    const landmarks = [
      { id: "way/21340756", lat: 45.505233, lon: -73.577635 },
      { id: "way/19912994", lat: 45.504483, lon: -73.578037 },
      { id: "way/20168777", lat: 45.504696, lon: -73.574947 },
    ];
    for (const { id, lat, lon } of landmarks) {
      const building = world.buildings.find((b) => b.id === id)!;
      const { x, z } = toLocal({ lat, lon });
      const near = pointInRings(x, z, building.rings) || distanceToWalls(x, z, building) < 15;
      expect(near, `${building.name} near ${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(true);
    }
  });

  it("walks from the spawn to the Arts Building wall without entering any building", async () => {
    const world = await loadRealWorld();
    // Barriers off, on purpose: this is the gray-box view (no mapped walls or fences drawn, so none collided with),
    // on a straight line that a mapped fence crosses. The game's route around barriers is the next test.
    const collision = new FootprintCollision(world, undefined, { barriers: false });
    const arts = world.buildings.find((b) => b.id === "way/21340756")!;
    const solids = world.buildings.filter((b) => b.solid);
    const target = toLocal({ lat: 45.505233, lon: -73.577635 });

    let state = createPlayer(collision, 0, 0);
    expect(solids.some((b) => pointInRings(0, 0, b.rings))).toBe(false);
    let closest = Infinity;
    for (let step = 0; step < 60 * 90; step++) {
      const yaw = Math.atan2(target.x - state.position.x, -(target.z - state.position.z));
      state = stepPlayer(state, { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: yaw }, collision, world.bounds, FIXED_DT);
      const { x, y, z } = state.position;
      if (step % 6 === 0) expect(solids.find((b) => pointInRings(x, z, b.rings))?.id).toBeUndefined();
      expect(y).toBeCloseTo(collision.terrainHeight(x, z), 4);
      closest = Math.min(closest, distanceToWalls(x, z, arts));
    }
    expect(closest).toBeLessThan(PLAYER.radius + 0.1);
  });

  it("walks a route around the mapped walls and fences from the Lower Field to the Arts Building wall", async () => {
    const world = await loadRealWorld();
    const collision = new FootprintCollision(world, gameCampus(world).overrides);
    const arts = world.buildings.find((b) => b.id === "way/21340756")!;
    const solids = world.buildings.filter((b) => b.solid);
    const ring = arts.rings[0]!;
    const corners = Array.from({ length: ring.length / 2 }, (_, i) => ({ x: ring[i * 2]!, z: ring[i * 2 + 1]! }))
      .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    let cells: [number, number][] = [];
    for (const corner of corners) {
      cells = route(collision, world, { x: 0, z: 0 }, corner, 2);
      if (cells.length) break;
    }
    expect(cells.length, "a route exists").toBeGreaterThan(100);
    let state = createPlayer(collision, 0, 0);
    let closest = Infinity;
    for (const [x, z] of cells.slice(1)) {
      for (let step = 0; step < 200 && Math.hypot(x - state.position.x, z - state.position.z) > 0.4; step++) {
        const yaw = Math.atan2(x - state.position.x, -(z - state.position.z));
        state = stepPlayer(state, { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: yaw }, collision, world.bounds, FIXED_DT);
        const p = state.position;
        if (step % 6 === 0) expect(solids.find((b) => pointInRings(p.x, p.z, b.rings))?.id).toBeUndefined();
        closest = Math.min(closest, distanceToWalls(p.x, p.z, arts));
      }
      expect(Math.hypot(x - state.position.x, z - state.position.z), `reached ${x}, ${z}`).toBeLessThan(0.6);
    }
    expect(closest).toBeLessThan(PLAYER.radius + 0.6);
  }, 120_000);
});
