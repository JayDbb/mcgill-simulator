/** Codex contract: teleportPlayer for FEAT-105.5. */
import { describe, expect, it } from "vitest";
import { createPlayer, PLAYER, stepPlayer, teleportPlayer, type MoveIntent } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { box, flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

describe("teleportPlayer", () => {
  it("snaps to the surface, clears vertical speed, and grounds the player", () => {
    const world = flatWorld([], (x) => x * 0.05);
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = stepPlayer(state, { ...idle, jump: true }, collision, world.bounds, 1 / 60);
    expect(state.mode).toBe("air");

    const next = teleportPlayer(state, 10, -4, collision, world.bounds);
    expect(next.mode).toBe("ground");
    expect(next.verticalSpeed).toBe(0);
    expect(next.position.x).toBe(10);
    expect(next.position.z).toBe(-4);
    expect(next.position.y).toBeCloseTo(10 * 0.05, 4);
    expect(next.facing).toBe(state.facing);
  });

  it("rejects destinations outside bounds or inside a solid footprint", () => {
    const world = flatWorld([box("b", -5, -15, 5, -5)]);
    const collision = new FootprintCollision(world);
    const state = createPlayer(collision, 0, 0);

    expect(teleportPlayer(state, 500, 0, collision, world.bounds)).toBe(state);
    expect(teleportPlayer(state, 0, -10, collision, world.bounds)).toBe(state);

    const ok = teleportPlayer(state, 0, 5, collision, world.bounds);
    expect(ok).not.toBe(state);
    expect(ok.position.z).toBe(5);
    expect(ok.position.y).toBeCloseTo(0, 5);
  });

  it("keeps the capsule radius clear of the destination walls", () => {
    const world = flatWorld([box("b", -5, -15, 5, -5)]);
    const collision = new FootprintCollision(world);
    const state = createPlayer(collision, 0, 0);
    // Just inside the northern face should fail overlap rejection.
    const inside = teleportPlayer(state, 0, -5 + PLAYER.radius * 0.5, collision, world.bounds);
    expect(inside).toBe(state);
  });
});
