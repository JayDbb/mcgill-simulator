/** FEAT-103.1: stepPlayer consumes only the WorldCollision contract. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import type { WorldCollision } from "../src/world/types.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
const bounds = { minX: -20, minZ: -20, maxX: 20, maxZ: 20 };

/** Flat open stand-in with no FootprintCollision or spatial index. */
function contractWorld(): WorldCollision {
  return {
    terrainHeight: () => 0,
    surfaceHeight: () => 0,
    ceiling: () => null,
    sweepCapsule: () => [],
    raycast: () => null,
    waterAt: () => null,
  };
}

describe("FEAT-103.1 WorldCollision consumer", () => {
  it("creates and steps a player using only the WorldCollision interface", () => {
    const collision = contractWorld();
    let state = createPlayer(collision, 2, -3);
    expect(state.position).toEqual({ x: 2, y: 0, z: -3 });

    state = stepPlayer(state, { ...idle, forward: 1 }, collision, bounds, FIXED_DT);
    expect(state.position.z).toBeCloseTo(-3 - PLAYER.walkSpeed * FIXED_DT, 5);
    expect(state.anim).toBe("walk");

    state = stepPlayer(state, { ...idle, jump: true }, collision, bounds, FIXED_DT);
    expect(state.mode).toBe("air");
    expect(state.anim).toBe("jump");
  });
});
