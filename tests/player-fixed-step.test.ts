/** FEAT-103.3: fixed 60 Hz simulation; render alpha comes from FixedStepper. */
import { describe, expect, it } from "vitest";
import { FIXED_DT, FixedStepper } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

describe("FEAT-103.3 fixed step", () => {
  it("keeps FIXED_DT at 1/60 and returns a render interpolation factor", () => {
    expect(FIXED_DT).toBeCloseTo(1 / 60, 10);
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    let steps = 0;
    const stepper = new FixedStepper(() => {
      steps += 1;
      state = stepPlayer(state, { ...idle, forward: 1 }, collision, world.bounds, FIXED_DT);
    });
    // Half a step of frame time: no sim step yet, alpha in (0,1).
    const alphaHalf = stepper.advance(FIXED_DT * 0.5);
    expect(steps).toBe(0);
    expect(alphaHalf).toBeGreaterThan(0);
    expect(alphaHalf).toBeLessThan(1);
    // Finish the step plus a little: one sim step, leftover alpha.
    const alphaNext = stepper.advance(FIXED_DT * 0.75);
    expect(steps).toBe(1);
    expect(alphaNext).toBeGreaterThan(0);
    expect(state.position.z).toBeCloseTo(-PLAYER.walkSpeed * FIXED_DT, 5);
  });
});
