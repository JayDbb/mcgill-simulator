/** FEAT-228: the walking pace, and everything that has to follow it. */
import { describe, expect, it } from "vitest";
import { FOOTSTEP_MIN_INTERVAL } from "../src/audio/ambient.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { BIKE } from "../src/player/bike.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import { checkMovementPlausibility } from "../src/player/plausibility.ts";
import { createAnimator, FULL_SPEED, STRIDE, stepAnimator } from "../src/render/character/pose.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const go: MoveIntent = { forward: 1, right: 0, sprint: false, jump: false, cameraYaw: 0 };

describe("FEAT-228 walking pace", () => {
  it("walks at 4 m/s and sprints at 7 m/s", () => {
    expect(PLAYER.walkSpeed).toBe(4);
    expect(PLAYER.sprintSpeed).toBe(7);
  });

  it("keeps the sprint clearly faster than the walk, and the bike clearly faster than both", () => {
    expect(PLAYER.sprintSpeed / PLAYER.walkSpeed).toBeGreaterThanOrEqual(1.7);
    expect(BIKE.cruiseSpeed).toBeGreaterThanOrEqual(PLAYER.sprintSpeed * 1.1);
    expect(BIKE.maxSpeed).toBeGreaterThanOrEqual(PLAYER.sprintSpeed * 1.5);
  });

  it("covers 60 m at the walking pace", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    let t = 0;
    for (let i = 0; i < 6000 && state.position.z > -60; i++) {
      state = stepPlayer(state, go, collision, world.bounds, FIXED_DT);
      t += FIXED_DT;
    }
    expect(t).toBeCloseTo(60 / PLAYER.walkSpeed, 0);
  });

  it("accepts the top speed with latency margin and still rejects a teleport", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const a = createPlayer(collision, 0, 0);
    const at = (metres: number) => ({ ...a, position: { x: 0, y: 0, z: -metres } });
    const dt = 0.1;
    expect(checkMovementPlausibility({ state: a, time: 0 }, { state: at(PLAYER.sprintSpeed * dt * 1.2), time: dt }).ok).toBe(true);
    expect(checkMovementPlausibility({ state: a, time: 0 }, { state: at(40), time: dt }).ok).toBe(false);
  });

  it("turns the legs once per stride length", () => {
    for (const [sprint, gait] of [[false, "walk"], [true, "run"]] as const) {
      const world = flatWorld();
      const collision = new FootprintCollision(world);
      let state = createPlayer(collision, 0, 0);
      let animator = createAnimator();
      let turned = 0;
      for (let i = 0; i < 120; i++) {
        state = stepPlayer(state, { ...go, sprint }, collision, world.bounds, FIXED_DT);
        const before = animator.phase;
        animator = stepAnimator(animator, state, FIXED_DT);
        turned += (((animator.phase - before) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      }
      expect(turned / (2 * Math.PI)).toBeCloseTo(-state.position.z / STRIDE[gait], 0);
    }
  });

  it("draws a full stride at exactly the walking and sprinting speeds", () => {
    expect(FULL_SPEED.walk).toBe(PLAYER.walkSpeed);
    expect(FULL_SPEED.run).toBe(PLAYER.sprintSpeed);
  });

  it("keeps a comfortable step rate and a footstep sound for every step", () => {
    for (const [gait, speed] of [["walk", PLAYER.walkSpeed], ["run", PLAYER.sprintSpeed]] as const) {
      const cyclesPerSecond = speed / STRIDE[gait];
      expect(cyclesPerSecond).toBeLessThanOrEqual(gait === "walk" ? 2.1 : 2.6);
      expect(1 / (2 * cyclesPerSecond)).toBeGreaterThanOrEqual(FOOTSTEP_MIN_INTERVAL);
    }
  });
});
