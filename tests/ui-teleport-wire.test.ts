/** FEAT-105.5: shell wires teleportPlayer for map teleports. */
import { describe, expect, it } from "vitest";
import { createPlayer, teleportPlayer } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

describe("FEAT-105.5 map teleport", () => {
  it("snaps to a walkable point and clears vertical speed", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const start = createPlayer(collision, 0, 0);
    start.verticalSpeed = 4;
    start.mode = "air";
    const next = teleportPlayer(start, 12, -8, collision, world.bounds);
    expect(next).not.toBe(start);
    expect(next.position.x).toBeCloseTo(12);
    expect(next.position.z).toBeCloseTo(-8);
    expect(next.verticalSpeed).toBe(0);
    expect(next.mode).toBe("ground");
  });
});
