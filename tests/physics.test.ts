import { describe, expect, it } from "vitest";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { FIXED_DT, FixedStepper } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import { box, flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

function run(world: ReturnType<typeof flatWorld>, state: PlayerState, intent: MoveIntent, steps: number): PlayerState {
  const collision = new FootprintCollision(world);
  for (let i = 0; i < steps; i++) state = stepPlayer(state, intent, collision, world.bounds, FIXED_DT);
  return state;
}

const spawn = (world: ReturnType<typeof flatWorld>, x = 0, z = 0): PlayerState =>
  createPlayer(new FootprintCollision(world), x, z);

describe("terrain", () => {
  it("interpolates bilinearly and clamps outside the grid", () => {
    const { terrain } = flatWorld([], (x, z) => x * 0.1 + z * 0.2);
    expect(sampleTerrain(terrain, 2.5, 7.5)).toBeCloseTo(1.75, 4);
    expect(sampleTerrain(terrain, 500, 0)).toBeCloseTo(10, 4);
    expect(sampleTerrain(terrain, -500, -500)).toBeCloseTo(-30, 4);
  });
});

describe("controller", () => {
  it("moves relative to the camera at walk and sprint speed", () => {
    const world = flatWorld();
    expect(run(world, spawn(world), { ...idle, forward: 1 }, 60).position.z).toBeCloseTo(-PLAYER.walkSpeed, 5);
    const east = run(world, spawn(world), { ...idle, forward: 1, sprint: true, cameraYaw: Math.PI / 2 }, 60);
    expect(east.position.x).toBeCloseTo(PLAYER.sprintSpeed, 5);
    const diagonal = run(world, spawn(world), { ...idle, forward: 1, right: 1 }, 60);
    expect(Math.hypot(diagonal.position.x, diagonal.position.z)).toBeCloseTo(PLAYER.walkSpeed, 5);
  });

  it("stops at a wall without entering it, even head-on at sprint speed", () => {
    const world = flatWorld([box("b", -10, -20, 10, -10)]);
    const end = run(world, spawn(world), { ...idle, forward: 1, sprint: true }, 600);
    expect(end.position.z).toBeGreaterThanOrEqual(-10 + PLAYER.radius - 0.01);
    expect(end.position.z).toBeLessThan(-10 + PLAYER.radius + 0.05);
  });

  it("does not tunnel through a thin wall in one large step", () => {
    const world = flatWorld([box("thin", -10, -5.05, 10, -5)]);
    const collision = new FootprintCollision(world);
    const [hit] = collision.sweepCapsule({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -30 }, PLAYER.radius, PLAYER.height);
    expect(hit!.position.z).toBeGreaterThan(-5);
    expect(hit!.normal.z).toBeCloseTo(1, 3);
  });

  it("slides along a wall and stays out of an inside corner", () => {
    const world = flatWorld([box("north", -30, -20, 30, -10), box("east", 8, -10, 12, 10)]);
    const slid = run(world, spawn(world, 0, -9), { ...idle, forward: 1, cameraYaw: Math.PI / 4 }, 90);
    expect(slid.position.x).toBeGreaterThan(2);
    const cornered = run(world, slid, { ...idle, forward: 1, sprint: true, cameraYaw: Math.PI / 4 }, 600);
    expect(cornered.position.x).toBeLessThanOrEqual(8 - PLAYER.radius + 0.01);
    expect(cornered.position.z).toBeGreaterThanOrEqual(-10 + PLAYER.radius - 0.01);
  });

  it("jumps, lands and follows a slope", () => {
    const world = flatWorld([], (x) => x * 0.1);
    let state = run(world, spawn(world), { ...idle, jump: true }, 1);
    expect(state.mode).toBe("air");
    state = run(world, state, idle, 90);
    expect(state.mode).toBe("ground");
    const uphill = run(world, state, { ...idle, right: 1 }, 120);
    expect(uphill.position.y).toBeCloseTo(uphill.position.x * 0.1, 3);
    const downhill = run(world, uphill, { ...idle, right: -1, sprint: true }, 60);
    expect(downhill.mode).toBe("ground");
  });

  it("stays inside the world bounds", () => {
    const world = flatWorld();
    expect(run(world, spawn(world), { ...idle, right: 1, sprint: true }, 2000).position.x).toBe(100);
  });

  it("gives identical results at 30, 60 and 120 fps", () => {
    const world = flatWorld([box("b", -3, -12, 8, -8)]);
    const collision = new FootprintCollision(world);
    const results = [30, 60, 120].map((fps) => {
      let state = createPlayer(collision, 0, 0);
      const stepper = new FixedStepper(() => {
        state = stepPlayer(state, { ...idle, forward: 1, right: 0.3 }, collision, world.bounds, FIXED_DT);
      });
      for (let frame = 0; frame < fps * 5; frame++) stepper.advance(1 / fps);
      return state.position;
    });
    expect(results[1]).toEqual(results[0]);
    expect(results[2]).toEqual(results[0]);
  });
});

describe("raycast and camera", () => {
  const world = flatWorld([box("behind", -10, 2, 10, 8)]);
  const collision = new FootprintCollision(world);

  it("hits walls, roofs and the ground", () => {
    expect(collision.raycast({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, 20)!.distance).toBeCloseTo(2, 5);
    expect(collision.raycast({ x: 0, y: 30, z: 5 }, { x: 0, y: -1, z: 0 }, 50)!.point.y).toBeCloseTo(10, 5);
    expect(collision.raycast({ x: 0, y: 3, z: -20 }, { x: 0, y: -1, z: 0 }, 10)!.distance).toBeCloseTo(3, 2);
    expect(collision.raycast({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, 20)).toBeNull();
  });

  it("pulls the camera in front of a wall at every pitch and zoom", () => {
    const orbit = new OrbitCamera(0);
    for (const pitch of [-0.3, 0, 0.5, 1.3]) {
      for (const zoom of [0.55, 1, 4]) {
        orbit.pitch = pitch;
        orbit.zoom = zoom;
        const { eye } = orbit.place({ x: 0, y: 0, z: 1.6 }, collision);
        expect(collision.solidAt(eye.x, eye.y, eye.z)).toBe(false);
        expect(eye.y).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the near plane out of walls and above ground when beside a wall", () => {
    const corners: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let step = 0; step < 144; step++) {
      for (const pitch of [-0.35, 0, 0.25, 0.8]) {
        const orbit = new OrbitCamera((step / 144) * Math.PI * 2);
        orbit.pitch = pitch;
        const { eye, target } = orbit.place({ x: 0, y: 0, z: 2 - PLAYER.radius }, collision);
        const length = Math.hypot(target.x - eye.x, target.y - eye.y, target.z - eye.z);
        const forward = { x: (target.x - eye.x) / length, y: (target.y - eye.y) / length, z: (target.z - eye.z) / length };
        const flat = Math.hypot(forward.x, forward.z);
        const right = { x: -forward.z / flat, z: forward.x / flat };
        for (const [sx, sy] of corners) {
          const x = eye.x + forward.x * 0.1 + right.x * 0.093 * sx;
          const y = eye.y + forward.y * 0.1 + 0.053 * sy;
          const z = eye.z + forward.z * 0.1 + right.z * 0.093 * sx;
          expect(collision.solidAt(x, y, z), `yaw step ${step}, pitch ${pitch}`).toBe(false);
          expect(y).toBeGreaterThan(0);
        }
      }
    }
  });

  it("clamps zoom", () => {
    const orbit = new OrbitCamera();
    orbit.scroll(1e6);
    expect(orbit.zoom).toBe(4);
    orbit.scroll(-1e6);
    expect(orbit.zoom).toBe(0.55);
  });
});
