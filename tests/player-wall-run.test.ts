/** FEAT-401.3: Fun Mode wall run and kick-off. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { box, flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
/** Face west (-x) into the east face of the wall box. */
const faceWall = -Math.PI / 2;

describe("FEAT-401.3 wall run", () => {
  it("attaches to a vertical wall while sprinting in air and kicks off on jump", () => {
    const world = flatWorld([box("wall", -2, -5, 2, 5, 8)]);
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 3, 0);
    state = {
      ...state,
      position: { x: 2.55, y: 1.5, z: 0 },
      mode: "air",
      verticalSpeed: 0,
    };
    state = stepPlayer(
      state,
      { ...idle, forward: 1, sprint: true, cameraYaw: faceWall },
      collision,
      world.bounds,
      FIXED_DT,
      { wallRun: true },
    );
    expect(state.mode).toBe("wallrun");
    expect(state.wallNormalX).toBeGreaterThan(0.5);
    const beforeY = state.position.y;
    state = stepPlayer(
      state,
      { ...idle, forward: 1, sprint: true, jump: true, cameraYaw: faceWall },
      collision,
      world.bounds,
      FIXED_DT,
      { wallRun: true },
    );
    expect(state.mode).toBe("air");
    expect(state.verticalSpeed).toBeGreaterThan(0);
    expect(state.position.x).toBeGreaterThan(2.55);
    expect(state.position.y).toBeGreaterThanOrEqual(beforeY - 0.1);
  });

  it("does not wall-run when the ability is off", () => {
    const world = flatWorld([box("wall", -2, -5, 2, 5, 8)]);
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 3, 0);
    state = {
      ...state,
      position: { x: 2.55, y: 1.5, z: 0 },
      mode: "air",
      verticalSpeed: 0,
    };
    state = stepPlayer(
      state,
      { ...idle, forward: 1, sprint: true, cameraYaw: faceWall },
      collision,
      world.bounds,
      FIXED_DT,
    );
    expect(state.mode).toBe("air");
  });
});
