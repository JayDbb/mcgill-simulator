/** FEAT-401.4: Fun Mode double jump. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

describe("FEAT-401.4 double jump", () => {
  it("allows one extra air jump when the ability is enabled", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = stepPlayer(state, { ...idle, jump: true }, collision, world.bounds, FIXED_DT, { doubleJump: true });
    expect(state.mode).toBe("air");
    expect(state.airJumps).toBe(PLAYER.doubleJumpCount);

    // Coast briefly then double jump.
    state = stepPlayer(state, idle, collision, world.bounds, FIXED_DT, { doubleJump: true });
    const before = state.verticalSpeed;
    state = stepPlayer(state, { ...idle, jump: true }, collision, world.bounds, FIXED_DT, { doubleJump: true });
    expect(state.verticalSpeed).toBeGreaterThan(before);
    expect(state.airJumps).toBe(0);

    // Third jump does nothing.
    const mid = state.verticalSpeed;
    state = stepPlayer(state, { ...idle, jump: true }, collision, world.bounds, FIXED_DT, { doubleJump: true });
    expect(state.verticalSpeed).toBeLessThan(mid);
  });

  it("does not double jump when the ability is off", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = stepPlayer(state, { ...idle, jump: true }, collision, world.bounds, FIXED_DT);
    expect(state.airJumps).toBe(0);
    const before = state.verticalSpeed;
    state = stepPlayer(state, { ...idle, jump: true }, collision, world.bounds, FIXED_DT);
    expect(state.verticalSpeed).toBeLessThan(before);
  });
});
