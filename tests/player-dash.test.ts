/** FEAT-207.1: Campus Dash checkpoints safe, reachable, not in water. */
import { describe, expect, it } from "vitest";
import { toLocal } from "../src/core/coords.ts";
import { DASH_CHECKPOINTS, evaluateDashCheckpoints } from "../src/player/dash.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { loadRealWorld } from "./helpers.ts";

describe("FEAT-207.1 Campus Dash checkpoints", () => {
  it("adopts five SPEC-recommended McGill checkpoints", () => {
    expect(DASH_CHECKPOINTS).toHaveLength(5);
    expect(DASH_CHECKPOINTS.map((c) => c.id)).toEqual([
      "roddick",
      "arts-steps",
      "redpath-museum",
      "y-intersection",
      "three-bares",
    ]);
  });

  it("places Roddick within 40 m of the gate footprint (TEST-502.6)", () => {
    const gate = toLocal({ lat: 45.50337, lon: -73.57468 });
    const roddick = DASH_CHECKPOINTS.find((c) => c.id === "roddick")!;
    const point = toLocal({ lat: roddick.lat, lon: roddick.lon });
    expect(Math.hypot(point.x - gate.x, point.z - gate.z)).toBeLessThan(40);
  });

  it("marks each checkpoint safe, dry and reachable from Lower Field spawn", async () => {
    const world = await loadRealWorld();
    const points = DASH_CHECKPOINTS.map((c) => {
      const { x, z } = toLocal({ lat: c.lat, lon: c.lon });
      return { id: c.id, x, z };
    });
    // Barriers on: no checkpoint stands inside or against a mapped wall or fence, so a player can be put on each.
    const walled = evaluateDashCheckpoints(new FootprintCollision(world), world.bounds, points, 0, 0);
    for (const result of walled) expect(result.safe, `${result.id} safe with barriers: ${result.reasons.join(",")}`).toBe(true);
    // Barriers off, on purpose: this is a straight sprint from the origin, and the Lower Field fence (OSM way
    // 1275026254) lies across the line to Roddick. Routes around barriers, from the spawn, the Lower Field and each
    // other checkpoint, are checked with barriers on in barriers-routes.test.ts.
    const collision = new FootprintCollision(world, undefined, { barriers: false });
    const results = evaluateDashCheckpoints(collision, world.bounds, points, 0, 0);
    for (const result of results) {
      expect(result.safe, `${result.id} safe: ${result.reasons.join(",")}`).toBe(true);
      expect(result.reachable, `${result.id} reachable: ${result.reasons.join(",")}`).toBe(true);
    }
  }, 120_000);
});
