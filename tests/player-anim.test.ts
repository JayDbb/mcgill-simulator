/** FEAT-103.7 / TEST-101.1 movement states: placeholder anim clips. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

describe("FEAT-103.7 movement anim clips", () => {
  it("reports idle, walk and run on the ground", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    expect(state.anim).toBe("idle");

    state = stepPlayer(state, idle, collision, world.bounds, FIXED_DT);
    expect(state.anim).toBe("idle");

    state = stepPlayer(state, { ...idle, forward: 1 }, collision, world.bounds, FIXED_DT);
    expect(state.anim).toBe("walk");

    state = stepPlayer(state, { ...idle, forward: 1, sprint: true }, collision, world.bounds, FIXED_DT);
    expect(state.anim).toBe("run");
  });

  it("reports jump then fall in the air and land on touchdown", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = stepPlayer(state, { ...idle, jump: true }, collision, world.bounds, FIXED_DT);
    expect(state.mode).toBe("air");
    expect(state.anim).toBe("jump");

    let sawFall = false;
    for (let i = 0; i < 180 && state.mode === "air"; i++) {
      state = stepPlayer(state, idle, collision, world.bounds, FIXED_DT);
      if (state.anim === "fall") sawFall = true;
    }
    expect(sawFall).toBe(true);
    expect(state.mode).toBe("ground");
    expect(state.anim).toBe("land");

    state = stepPlayer(state, idle, collision, world.bounds, FIXED_DT);
    expect(state.anim).toBe("idle");
  });
});
