/** FEAT-401.8: Fun Mode dodge roll and ability anim stand-ins. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

describe("FEAT-401.8 roll", () => {
  it("starts a timed roll on the ground and moves faster than a sprint", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = stepPlayer(state, { ...idle, roll: true, forward: 1 }, collision, world.bounds, FIXED_DT, {
      roll: true,
    });
    expect(state.mode).toBe("roll");
    expect(state.anim).toBe("land");
    expect(state.rollTime).toBeGreaterThan(0);
    const rolled = state.position.z;

    let sprint = createPlayer(collision, 0, 0);
    sprint = stepPlayer(sprint, { ...idle, sprint: true, forward: 1 }, collision, world.bounds, FIXED_DT);
    expect(Math.abs(rolled)).toBeGreaterThan(Math.abs(sprint.position.z));
    expect(Math.abs(rolled)).toBeCloseTo(PLAYER.rollSpeed * FIXED_DT, 5);
  });

  it("ignores roll when the ability is off", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = stepPlayer(state, { ...idle, roll: true, forward: 1 }, collision, world.bounds, FIXED_DT);
    expect(state.mode).toBe("ground");
    expect(state.anim).toBe("walk");
  });

  it("enters roll on landing when roll is held", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = {
      ...state,
      position: { x: 0, y: 2, z: 0 },
      mode: "air",
      verticalSpeed: -1,
    };
    for (let i = 0; i < 90; i++) {
      state = stepPlayer(state, { ...idle, roll: true }, collision, world.bounds, FIXED_DT, { roll: true });
      if (state.mode === "roll") break;
    }
    expect(state.mode).toBe("roll");
    expect(state.position.y).toBeCloseTo(0, 5);
  });
});
