/** FEAT-402.2: Fun tag movement validation envelopes. */
import { describe, expect, it } from "vitest";
import { createPlayer, PLAYER } from "../src/player/controller.ts";
import {
  checkFunMovementPlausibility,
  checkMovementPlausibility,
} from "../src/player/plausibility.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

describe("FEAT-402.2 fun movement plausibility", () => {
  it("rejects Fun-speed bursts under regular rules but accepts them in Fun Mode", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const a = createPlayer(collision, 0, 0);
    const burst = 3;
    const far = { ...a, position: { x: 0, y: 0, z: -burst }, mode: "roll" as const };
    const regular = checkMovementPlausibility({ state: a, time: 0 }, { state: far, time: 0.1 });
    const fun = checkFunMovementPlausibility({ state: a, time: 0 }, { state: far, time: 0.1 });
    expect(regular.ok).toBe(false);
    expect(regular.reasons).toContain("horizontal-speed");
    expect(fun.ok).toBe(true);
  });

  it("allows charged jump ascent only under Fun rules", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const a = createPlayer(collision, 0, 0);
    const high = {
      ...a,
      position: { ...a.position, y: 2.5 },
      mode: "air" as const,
      verticalSpeed: PLAYER.jumpSpeed * (1 + PLAYER.chargeJumpBoost),
    };
    const regular = checkMovementPlausibility({ state: a, time: 0 }, { state: high, time: 0.2 });
    const fun = checkFunMovementPlausibility({ state: a, time: 0 }, { state: high, time: 0.2 });
    expect(regular.ok).toBe(false);
    expect(regular.reasons).toContain("vertical-ascent");
    expect(fun.ok).toBe(true);
  });
});
