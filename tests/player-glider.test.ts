/** FEAT-401.5: Fun Mode glider physics. */
import { describe, expect, it } from "vitest";
import { createPlayer, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
const dt = 0.25;

function airborne(state: PlayerState): PlayerState {
  return {
    ...state,
    position: { ...state.position, y: 10 },
    mode: "air",
    verticalSpeed: -2,
    facing: 0,
  };
}

describe("FEAT-401.5 glider", () => {
  it("reduces descent and glides forward while enabled and held in air", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const start = airborne(createPlayer(collision, 0, 0));

    const falling = stepPlayer(start, idle, collision, world.bounds, dt);
    const gliding = stepPlayer(
      start,
      { ...idle, glider: true },
      collision,
      world.bounds,
      dt,
      { glider: true },
    );

    expect(gliding.mode).toBe("air");
    expect(gliding.verticalSpeed).toBeGreaterThan(falling.verticalSpeed);
    expect(gliding.position.y).toBeGreaterThan(falling.position.y);
    expect(gliding.position.z).toBeLessThan(falling.position.z);
    expect(gliding.anim).toBe("fall");
  });

  it("does nothing when the ability is off", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const start = airborne(createPlayer(collision, 0, 0));

    const expected = stepPlayer(start, idle, collision, world.bounds, dt);
    const actual = stepPlayer(start, { ...idle, glider: true }, collision, world.bounds, dt);

    expect(actual).toEqual(expected);
  });

  it("does nothing on the ground", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const start = createPlayer(collision, 0, 0);

    const expected = stepPlayer(start, idle, collision, world.bounds, dt, { glider: true });
    const actual = stepPlayer(
      start,
      { ...idle, glider: true },
      collision,
      world.bounds,
      dt,
      { glider: true },
    );

    expect(actual).toEqual(expected);
    expect(actual.mode).toBe("ground");
  });
});
