/** FEAT-103.4 / TEST-101.1 movement half: walk, strafe, sprint and jump. */
import { describe, expect, it } from "vitest";
import { FIXED_DT, FixedStepper } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

function run(world: ReturnType<typeof flatWorld>, state: PlayerState, intent: MoveIntent, steps: number): PlayerState {
  const collision = new FootprintCollision(world);
  for (let i = 0; i < steps; i++) state = stepPlayer(state, intent, collision, world.bounds, FIXED_DT);
  return state;
}

const spawn = (world: ReturnType<typeof flatWorld>, x = 0, z = 0, facing = 0): PlayerState =>
  createPlayer(new FootprintCollision(world), x, z, facing);

describe("FEAT-103.4 walk, strafe, sprint and jump", () => {
  it("walks forward and backward relative to camera yaw", () => {
    const world = flatWorld();
    const north = run(world, spawn(world), { ...idle, forward: 1 }, 60);
    expect(north.position.z).toBeCloseTo(-PLAYER.walkSpeed, 5);
    expect(north.position.x).toBeCloseTo(0, 5);

    const south = run(world, spawn(world), { ...idle, forward: -1 }, 60);
    expect(south.position.z).toBeCloseTo(PLAYER.walkSpeed, 5);

    const east = run(world, spawn(world), { ...idle, forward: 1, cameraYaw: Math.PI / 2 }, 60);
    expect(east.position.x).toBeCloseTo(PLAYER.walkSpeed, 5);
    expect(east.position.z).toBeCloseTo(0, 5);
  });

  it("strafes left and right without drifting forward", () => {
    const world = flatWorld();
    const right = run(world, spawn(world), { ...idle, right: 1 }, 60);
    expect(right.position.x).toBeCloseTo(PLAYER.walkSpeed, 5);
    expect(right.position.z).toBeCloseTo(0, 5);

    const left = run(world, spawn(world), { ...idle, right: -1 }, 60);
    expect(left.position.x).toBeCloseTo(-PLAYER.walkSpeed, 5);
    expect(left.position.z).toBeCloseTo(0, 5);
  });

  it("sprints faster than walk and still clamps diagonal speed", () => {
    const world = flatWorld();
    const walk = run(world, spawn(world), { ...idle, forward: 1 }, 60);
    const sprint = run(world, spawn(world), { ...idle, forward: 1, sprint: true }, 60);
    expect(Math.abs(sprint.position.z)).toBeGreaterThan(Math.abs(walk.position.z) + 1);
    expect(sprint.position.z).toBeCloseTo(-PLAYER.sprintSpeed, 5);

    const diagonal = run(world, spawn(world), { ...idle, forward: 1, right: 1, sprint: true }, 60);
    expect(Math.hypot(diagonal.position.x, diagonal.position.z)).toBeCloseTo(PLAYER.sprintSpeed, 5);
  });

  it("clamps oversize intent axes before normalizing", () => {
    const world = flatWorld();
    const capped = run(world, spawn(world), { ...idle, forward: 4, right: 0 }, 60);
    expect(capped.position.z).toBeCloseTo(-PLAYER.walkSpeed, 5);
  });

  it("jumps from ground, rejects a second jump in air, and lands grounded", () => {
    const world = flatWorld();
    let state = run(world, spawn(world), { ...idle, jump: true }, 1);
    expect(state.mode).toBe("air");
    // Gravity applies in the same step as the jump impulse.
    expect(state.verticalSpeed).toBeCloseTo(PLAYER.jumpSpeed - PLAYER.gravity * FIXED_DT, 5);
    expect(state.position.y).toBeGreaterThan(0);

    const afterAirJump = run(world, state, { ...idle, jump: true }, 1);
    const afterIdle = run(world, state, idle, 1);
    expect(afterAirJump.verticalSpeed).toBeCloseTo(afterIdle.verticalSpeed, 5);

    state = run(world, state, idle, 120);
    expect(state.mode).toBe("ground");
    expect(state.verticalSpeed).toBe(0);
    expect(state.position.y).toBeCloseTo(0, 5);
  });

  it("keeps jump launch the same while sprinting", () => {
    const world = flatWorld();
    const walkJump = run(world, spawn(world), { ...idle, jump: true }, 1);
    const sprintJump = run(world, spawn(world), { ...idle, jump: true, sprint: true, forward: 1 }, 1);
    expect(sprintJump.verticalSpeed).toBeCloseTo(walkJump.verticalSpeed, 5);
    expect(sprintJump.position.y).toBeCloseTo(walkJump.position.y, 5);
  });

  it("updates facing only while moving horizontally", () => {
    const world = flatWorld();
    const moved = run(world, spawn(world, 0, 0, 0), { ...idle, right: 1 }, 10);
    expect(moved.facing).toBeCloseTo(Math.PI / 2, 5);
    const idleFacing = run(world, moved, idle, 30);
    expect(idleFacing.facing).toBeCloseTo(moved.facing, 5);
  });

  it("matches walk and jump outcomes at 30, 60 and 120 fps", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const results = [30, 60, 120].map((fps) => {
      let state = createPlayer(collision, 0, 0);
      let jumped = false;
      const stepper = new FixedStepper(() => {
        const intent: MoveIntent = {
          forward: 1,
          right: 0.25,
          sprint: true,
          jump: !jumped && state.mode === "ground",
          cameraYaw: 0.2,
        };
        if (intent.jump) jumped = true;
        state = stepPlayer(state, intent, collision, world.bounds, FIXED_DT);
      });
      for (let frame = 0; frame < fps * 4; frame++) stepper.advance(1 / fps);
      return { position: { ...state.position }, mode: state.mode, facing: state.facing };
    });
    expect(results[1]).toEqual(results[0]);
    expect(results[2]).toEqual(results[0]);
  });
});
