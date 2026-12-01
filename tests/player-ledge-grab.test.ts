/** FEAT-401.6: Fun Mode automatic ledge grab and release. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import type { SweepHit, Vec3, WorldCollision } from "../src/world/types.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
const bounds = { minX: -50, minZ: -50, maxX: 50, maxZ: 50 };

/** Axis-aligned ledge matching the FEAT-103.5 traversal fixture. */
function ledgeCollision(opts: {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  top: number;
}): WorldCollision {
  const { minX, maxX, minZ, maxZ, top } = opts;
  const onLedge = (x: number, z: number): boolean => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  const hitsWall = (x: number, z: number, feet: number): boolean => onLedge(x, z) && feet < top - 1e-4;

  return {
    terrainHeight: () => 0,
    surfaceHeight: (x, z, fromY = 0) => {
      if (onLedge(x, z) && top <= fromY + PLAYER.groundSnap + 1e-4) return top;
      return 0;
    },
    ceiling: () => null,
    sweepCapsule: (from: Vec3, to: Vec3, radius: number): SweepHit[] => {
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      const steps = Math.max(1, Math.ceil(length / Math.max(radius * 0.5, 1e-3)));
      let previous = { x: from.x, z: from.z };
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const x = from.x + (to.x - from.x) * t;
        const z = from.z + (to.z - from.z) * t;
        const y = from.y + (to.y - from.y) * t;
        if (hitsWall(x, z, y)) {
          const nx = previous.x < minX ? -1 : previous.x > maxX ? 1 : 0;
          const nz = previous.z < minZ ? -1 : previous.z > maxZ ? 1 : 0;
          const normal = Math.hypot(nx, nz) > 0 ? { x: nx, y: 0, z: nz } : { x: 0, y: 0, z: 1 };
          return [{ t, position: { x: previous.x, y, z: previous.z }, normal }];
        }
        previous = { x, z };
      }
      return [];
    },
    raycast: () => null,
    waterAt: () => null,
  };
}

describe("FEAT-401.6 ledge grab", () => {
  it("grabs a lip while falling, mounts on jump, and drops on release", () => {
    const top = 4;
    const collision = ledgeCollision({ minX: -4, maxX: 4, minZ: -8, maxZ: -2, top });
    // Feet just below hands-at-lip; facing north (-z) into the +z face of the block.
    let state: PlayerState = {
      ...createPlayer(collision, 0, 0),
      position: { x: 0, y: top - PLAYER.height * 0.85 - 0.1, z: -2 + PLAYER.radius + 0.12 },
      mode: "air",
      verticalSpeed: -1,
      facing: 0,
      anim: "fall",
    };
    state = stepPlayer(
      state,
      { ...idle, forward: 1, cameraYaw: 0 },
      collision,
      bounds,
      FIXED_DT,
      { ledgeGrab: true },
    );
    expect(state.mode).toBe("hang");

    const mounted = stepPlayer(
      state,
      { ...idle, jump: true, cameraYaw: 0 },
      collision,
      bounds,
      FIXED_DT,
      { ledgeGrab: true },
    );
    expect(mounted.mode).toBe("ground");
    expect(mounted.position.y).toBeCloseTo(top, 3);

    const dropped = stepPlayer(
      state,
      { ...idle, releaseLedge: true, cameraYaw: 0 },
      collision,
      bounds,
      FIXED_DT,
      { ledgeGrab: true },
    );
    expect(dropped.mode).toBe("air");
    expect(dropped.anim).toBe("fall");
  });

  it("does not grab when the ability is off", () => {
    const top = 4;
    const collision = ledgeCollision({ minX: -4, maxX: 4, minZ: -8, maxZ: -2, top });
    let state: PlayerState = {
      ...createPlayer(collision, 0, 0),
      position: { x: 0, y: top - PLAYER.height * 0.85 - 0.1, z: -2 + PLAYER.radius + 0.12 },
      mode: "air",
      verticalSpeed: -1,
      facing: 0,
      anim: "fall",
    };
    state = stepPlayer(state, { ...idle, forward: 1, cameraYaw: 0 }, collision, bounds, FIXED_DT);
    expect(state.mode).toBe("air");
  });
});
