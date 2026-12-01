/** FEAT-401.2: Fun Mode web swing and zip. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent } from "../src/player/controller.ts";
import { findWebAnchor, scoreWebHit } from "../src/player/webSwing.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { RayHit, Vec3, WorldCollision } from "../src/world/types.ts";
import { box, flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };

function withRay(base: WorldCollision, hit: RayHit | null): WorldCollision {
  return {
    terrainHeight: base.terrainHeight.bind(base),
    surfaceHeight: base.surfaceHeight.bind(base),
    ceiling: base.ceiling.bind(base),
    steepUphill: base.steepUphill?.bind(base),
    sweepCapsule: base.sweepCapsule.bind(base),
    raycast: () => hit,
    waterAt: base.waterAt.bind(base),
  };
}

describe("FEAT-401.2 web swing", () => {
  it("scores mid-range elevated hits and rejects low or far ones", () => {
    const feet: Vec3 = { x: 0, y: 0, z: 0 };
    expect(scoreWebHit(feet, { distance: 10, point: { x: 0, y: 4, z: -10 } }, 18)).toBeGreaterThan(0);
    expect(scoreWebHit(feet, { distance: 1, point: { x: 0, y: 4, z: -1 } }, 18)).toBeNull();
    expect(scoreWebHit(feet, { distance: 8, point: { x: 0, y: 0.2, z: -8 } }, 18)).toBeNull();
  });

  it("attaches on hold, swings under gravity, and zips toward the anchor while sprinting", () => {
    const world = flatWorld([box("wall", -4, -20, 4, -8, 12)]);
    const dry = new FootprintCollision(world);
    const anchorPoint = { x: 0, y: 8, z: -12 };
    const collision = withRay(dry, {
      distance: Math.hypot(anchorPoint.z),
      point: anchorPoint,
    });
    let state = createPlayer(collision, 0, 0);
    state = {
      ...state,
      position: { x: 0, y: 1, z: 0 },
      mode: "air",
      verticalSpeed: 0,
    };
    const found = findWebAnchor(collision, state.position, 0);
    expect(found).not.toBeNull();
    expect(found!.y).toBeGreaterThan(state.position.y);

    state = stepPlayer(
      state,
      { ...idle, webSwing: true, cameraYaw: 0 },
      collision,
      world.bounds,
      FIXED_DT,
      { webSwing: true },
    );
    expect(state.swingAnchor).toBeTruthy();
    expect(state.mode).toBe("air");
    const attachedY = state.position.y;

    state = stepPlayer(
      state,
      { ...idle, webSwing: true, cameraYaw: 0 },
      collision,
      world.bounds,
      FIXED_DT * 4,
      { webSwing: true },
    );
    expect(state.swingAnchor).toBeTruthy();
    expect(state.position.y).toBeLessThan(attachedY + 0.05);

    const before = Math.hypot(
      state.swingAnchor!.x - state.position.x,
      state.swingAnchor!.y - state.position.y,
      state.swingAnchor!.z - state.position.z,
    );
    state = stepPlayer(
      state,
      { ...idle, webSwing: true, sprint: true, cameraYaw: 0 },
      collision,
      world.bounds,
      FIXED_DT,
      { webSwing: true },
    );
    const after = Math.hypot(
      state.swingAnchor!.x - state.position.x,
      state.swingAnchor!.y - state.position.y,
      state.swingAnchor!.z - state.position.z,
    );
    expect(after).toBeLessThan(before);
    expect(after).toBeGreaterThanOrEqual(PLAYER.webSwingMinRange - 0.05);
  });

  it("does not attach when the ability is off", () => {
    const world = flatWorld();
    const dry = new FootprintCollision(world);
    const collision = withRay(dry, { distance: 10, point: { x: 0, y: 6, z: -10 } });
    let state = createPlayer(collision, 0, 0);
    state = stepPlayer(state, { ...idle, webSwing: true }, collision, world.bounds, FIXED_DT);
    expect(state.swingAnchor).toBeUndefined();
    expect(state.mode).toBe("ground");
  });
});
