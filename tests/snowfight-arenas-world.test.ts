/** FEAT-307.2: the arena pads and mounds stand on open, walkable Lower Field ground in the real collision world. */
import { describe, expect, it } from "vitest";
import { ARENAS } from "../src/snowfight/arenas.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCollision, mainWalk, unsafeReason } from "./spawnSafety.ts";

describe("arenas on the real Lower Field", () => {
  it("every pad, centre and mound is on safe ground, reachable on foot, and the ground is nearly flat", async () => {
    const world = await loadRealWorld();
    const collision = gameCollision(world);
    const walk = mainWalk(world);
    for (const a of ARENAS) {
      const spots = [{ x: a.x, z: a.z, yaw: 0 }, ...Object.values(a.pads), ...a.mounds.map((m) => ({ x: m.x, z: m.z, yaw: 0 }))];
      for (const spot of spots) expect(unsafeReason(collision, walk, spot), `${a.id} ${spot.x},${spot.z}`).toBeNull();
      const heights = [...spots].map((p) => collision.terrainHeight(p.x, p.z));
      expect(Math.max(...heights) - Math.min(...heights), `${a.id} slope`).toBeLessThan(2.5);
    }
  }, 120_000);
});
