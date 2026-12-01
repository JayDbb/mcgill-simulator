/** FEAT-401.7: Fun Mode charge jump. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

describe("FEAT-401.7 charge jump", () => {
  it("charges on hold and launches harder on release when enabled", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    for (let i = 0; i < 60; i++) {
      state = stepPlayer(state, { ...idle, chargeJump: true }, collision, world.bounds, FIXED_DT, {
        chargeJump: true,
      });
    }
    expect(state.mode).toBe("ground");
    expect(state.charge).toBeGreaterThan(0.9);
    state = stepPlayer(state, idle, collision, world.bounds, FIXED_DT, { chargeJump: true });
    expect(state.mode).toBe("air");
    expect(state.verticalSpeed).toBeGreaterThan(PLAYER.jumpSpeed);
    expect(state.charge).toBe(0);
  });

  it("ignores charge when the ability is off", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = stepPlayer(state, { ...idle, chargeJump: true }, collision, world.bounds, FIXED_DT);
    expect(state.charge).toBe(0);
    state = stepPlayer(state, idle, collision, world.bounds, FIXED_DT);
    expect(state.mode).toBe("ground");
  });
});
