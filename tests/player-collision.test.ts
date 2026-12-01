/** FEAT-103.6: ceilings, capsule sweep and wall resolution. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { SweepHit, Vec3, WorldCollision } from "../src/world/types.ts";
import { box, flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
const bounds = { minX: -50, minZ: -50, maxX: 50, maxZ: 50 };

function roomCollision(ceilingHeight: number): WorldCollision {
  return {
    terrainHeight: () => 0,
    surfaceHeight: () => 0,
    ceiling: (_x, _z, minY, maxY) =>
      ceilingHeight >= minY && ceilingHeight < maxY ? ceilingHeight : null,
    sweepCapsule: () => [],
    raycast: () => null,
    waterAt: () => null,
  };
}

function run(collision: WorldCollision, state: PlayerState, intent: MoveIntent, steps: number): PlayerState {
  for (let i = 0; i < steps; i++) state = stepPlayer(state, intent, collision, bounds, FIXED_DT);
  return state;
}

describe("FEAT-103.6 ceilings, sweep and walls", () => {
  it("stops a jump against a low ceiling and keeps the capsule below it", () => {
    const headroom = PLAYER.height + 0.5;
    const collision = roomCollision(headroom);
    let state: PlayerState = { position: { x: 0, y: 0, z: 0 }, verticalSpeed: 0, mode: "ground", facing: 0, anim: "idle", rideAvailable: false, mounted: false, airJumps: 0 };
    state = run(collision, state, { ...idle, jump: true }, 1);
    expect(state.mode).toBe("air");
    for (let i = 0; i < 60; i++) {
      state = stepPlayer(state, idle, collision, bounds, FIXED_DT);
      expect(state.position.y + PLAYER.height).toBeLessThanOrEqual(headroom + 1e-4);
    }
    expect(state.verticalSpeed).toBeLessThanOrEqual(0);
  });

  it("resolves a wall hit by sliding without entering the solid", () => {
    const world = flatWorld([box("north", -30, -20, 30, -10), box("east", 8, -10, 12, 10)]);
    const collision = new FootprintCollision(world);
    // Same corner case as tests/physics.test.ts: slide along north, then stay out of the corner.
    let state = createPlayer(collision, 0, -9);
    state = run(collision, state, { ...idle, forward: 1, cameraYaw: Math.PI / 4 }, 90);
    expect(state.position.x).toBeGreaterThan(2);
    state = run(collision, state, { ...idle, forward: 1, sprint: true, cameraYaw: Math.PI / 4 }, 600);
    expect(state.position.x).toBeLessThanOrEqual(8 - PLAYER.radius + 0.01);
    expect(state.position.z).toBeGreaterThanOrEqual(-10 + PLAYER.radius - 0.01);
  });

  it("uses capsule sweep so a long step cannot tunnel through a thin wall", () => {
    const world = flatWorld([box("thin", -10, -5.05, 10, -5)]);
    const collision = new FootprintCollision(world);
    const from: Vec3 = { x: 0, y: 0, z: 0 };
    const to: Vec3 = { x: 0, y: 0, z: -40 };
    const hits: SweepHit[] = collision.sweepCapsule(from, to, PLAYER.radius, PLAYER.height);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]!.position.z).toBeGreaterThan(-5);
    const state = run(collision, createPlayer(collision, 0, 0), { ...idle, forward: 1, sprint: true }, 1);
    // One sprint step is short; many steps still stop in front of the wall.
    const end = run(collision, state, { ...idle, forward: 1, sprint: true }, 300);
    expect(end.position.z).toBeGreaterThanOrEqual(-5 + PLAYER.radius - 0.02);
  });
});
