/** Walks the real pack from the Lower Field spawn to the Arts Building. */
import { describe, expect, it } from "vitest";
import { toLocal } from "../src/core/coords.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { closestOnSegment, pointInRings } from "../src/core/geometry2d.ts";
import { createPlayer, PLAYER, stepPlayer } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { Building } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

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
    // The gray-box view draws no mapped walls, so it collides with none.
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
});
