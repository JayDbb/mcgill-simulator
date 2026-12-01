/** FEAT-205.1 Cursor half: expose locomotion clips for Codex's skinned avatar. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createBike } from "../src/player/bike.ts";
import { createPlayer, PLAYER, stepPlayer, type AnimClip, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { mountBike } from "../src/player/ride.ts";
import type { SweepHit, Vec3, WorldCollision } from "../src/world/types.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
const bounds = { minX: -50, minZ: -50, maxX: 50, maxZ: 50 };

function climbLedge(): WorldCollision {
  const minX = 1, maxX = 8, minZ = -2, maxZ = 2, top = 0.9;
  const onLedge = (x: number, z: number) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  return {
    terrainHeight: () => 0,
    surfaceHeight: (x, z, fromY = 0) =>
      onLedge(x, z) && top <= fromY + PLAYER.groundSnap + 1e-4 ? top : 0,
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
        if (onLedge(x, z) && y < top - 1e-4) {
          return [{ t, position: { x: previous.x, y, z: previous.z }, normal: { x: -1, y: 0, z: 0 } }];
        }
        previous = { x, z };
      }
      return [];
    },
    raycast: () => null,
    waterAt: () => null,
  };
}

describe("FEAT-205.1 anim clip exposure", () => {
  it("exposes walk, run, jump, climb and bike clips for the avatar", () => {
    const seen = new Set<AnimClip>();
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);

    state = stepPlayer(state, { ...idle, forward: 1 }, collision, world.bounds, FIXED_DT);
    seen.add(state.anim);
    state = stepPlayer(state, { ...idle, forward: 1, sprint: true }, collision, world.bounds, FIXED_DT);
    seen.add(state.anim);
    state = stepPlayer(state, { ...idle, jump: true }, collision, world.bounds, FIXED_DT);
    seen.add(state.anim);

    const ledge = climbLedge();
    let climber: PlayerState = createPlayer(ledge, 0, 0);
    for (let i = 0; i < 120; i++) {
      climber = stepPlayer(climber, { ...idle, right: 1 }, ledge, bounds, FIXED_DT);
      seen.add(climber.anim);
      if (climber.anim === "climb") break;
    }

    const mounted = mountBike(createPlayer(collision, 0, 0), createBike(collision, 0, -1, 0))!;
    seen.add(mounted.player.anim);

    for (const clip of ["walk", "run", "jump", "climb", "bike"] as AnimClip[]) {
      expect(seen.has(clip), `missing clip ${clip}`).toBe(true);
    }
  });
});
