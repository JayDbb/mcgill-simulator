/** FEAT-103.5: slopes, step-up, climb and ledge-aware movement. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import type { SweepHit, Vec3, WorldCollision } from "../src/world/types.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
const bounds = { minX: -50, minZ: -50, maxX: 50, maxZ: 50 };

/** Axis-aligned ledge: solid wall below `top`, walkable surface on top via surfaceHeight(fromY). */
function ledgeCollision(opts: {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  top: number;
  ceiling?: number | null;
}): WorldCollision {
  const { minX, maxX, minZ, maxZ, top } = opts;
  const ceilingLimit = opts.ceiling ?? null;
  const onLedge = (x: number, z: number): boolean => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  const hitsWall = (x: number, z: number, feet: number): boolean => onLedge(x, z) && feet < top - 1e-4;

  return {
    terrainHeight: () => 0,
    surfaceHeight: (x, z, fromY = 0) => {
      // Highest surface at or below fromY + ground snap (roof-aware stand-in).
      if (onLedge(x, z) && top <= fromY + PLAYER.groundSnap + 1e-4) return top;
      return 0;
    },
    ceiling: (_x, _z, minY, maxY) => {
      if (ceilingLimit === null) return null;
      if (ceilingLimit >= minY && ceilingLimit < maxY) return ceilingLimit;
      return null;
    },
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

function run(collision: WorldCollision, state: PlayerState, intent: MoveIntent, steps: number): PlayerState {
  for (let i = 0; i < steps; i++) state = stepPlayer(state, intent, collision, bounds, FIXED_DT);
  return state;
}

describe("FEAT-103.5 slopes, step-up, climb and ledges", () => {
  it("follows a height-field slope while staying grounded", () => {
    const world = flatWorld([], (x) => x * 0.15);
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = run(collision, state, { ...idle, right: 1 }, 120);
    expect(state.mode).toBe("ground");
    expect(state.position.y).toBeCloseTo(state.position.x * 0.15, 3);
  });

  it("auto steps onto a curb within stepHeight", () => {
    const top = 0.4;
    const collision = ledgeCollision({ minX: 1, maxX: 6, minZ: -2, maxZ: 2, top });
    let state: PlayerState = { position: { x: 0, y: 0, z: 0 }, verticalSpeed: 0, mode: "ground", facing: 0, anim: "idle", rideAvailable: false, mounted: false, airJumps: 0 };
    state = run(collision, state, { ...idle, right: 1 }, 90);
    expect(state.position.x).toBeGreaterThan(1);
    expect(state.position.y).toBeCloseTo(top, 3);
    expect(state.mode === "ground" || state.mode === "climb").toBe(true);
  });

  it("auto climbs a taller ledge within climbHeight and reports climb mode", () => {
    const top = 0.9;
    expect(top).toBeGreaterThan(PLAYER.stepHeight);
    expect(top).toBeLessThanOrEqual(PLAYER.climbHeight);
    const collision = ledgeCollision({ minX: 1, maxX: 8, minZ: -2, maxZ: 2, top });
    let state: PlayerState = { position: { x: 0, y: 0, z: 0 }, verticalSpeed: 0, mode: "ground", facing: 0, anim: "idle", rideAvailable: false, mounted: false, airJumps: 0 };
    let sawClimb = false;
    for (let i = 0; i < 120; i++) {
      state = stepPlayer(state, { ...idle, right: 1 }, collision, bounds, FIXED_DT);
      if (state.mode === "climb") sawClimb = true;
      if (sawClimb && state.mode === "ground" && state.position.y > top - 0.05) break;
    }
    expect(sawClimb).toBe(true);
    expect(state.position.y).toBeCloseTo(top, 3);
    expect(state.position.x).toBeGreaterThan(1);
    expect(state.position.x).toBeLessThan(8);
  });

  it("does not climb a wall taller than climbHeight", () => {
    const top = PLAYER.climbHeight + 0.5;
    const collision = ledgeCollision({ minX: 1, maxX: 6, minZ: -2, maxZ: 2, top });
    let state: PlayerState = { position: { x: 0, y: 0, z: 0 }, verticalSpeed: 0, mode: "ground", facing: 0, anim: "idle", rideAvailable: false, mounted: false, airJumps: 0 };
    state = run(collision, state, { ...idle, right: 1, sprint: true }, 180);
    expect(state.position.x).toBeLessThan(1);
    expect(state.position.y).toBeCloseTo(0, 3);
  });

  it("refuses step-up when the ceiling is too low", () => {
    const top = 0.4;
    const collision = ledgeCollision({
      minX: 1, maxX: 6, minZ: -2, maxZ: 2, top,
      // Headroom above the ground feet is less than player height + rise.
      ceiling: PLAYER.height + 0.2,
    });
    let state: PlayerState = { position: { x: 0, y: 0, z: 0 }, verticalSpeed: 0, mode: "ground", facing: 0, anim: "idle", rideAvailable: false, mounted: false, airJumps: 0 };
    state = run(collision, state, { ...idle, right: 1, sprint: true }, 120);
    expect(state.position.x).toBeLessThan(1);
    expect(state.position.y).toBeCloseTo(0, 3);
  });

  it("falls when walking off a ledge beyond groundSnap", () => {
    const top = 0.4;
    const collision = ledgeCollision({ minX: -2, maxX: 2, minZ: -2, maxZ: 2, top });
    let state: PlayerState = { position: { x: 0, y: top, z: 0 }, verticalSpeed: 0, mode: "ground", facing: 0, anim: "idle", rideAvailable: false, mounted: false, airJumps: 0 };
    state = run(collision, state, { ...idle, right: 1, sprint: true }, 30);
    // Off the ledge in +x; should be falling or already on the ground below.
    expect(state.position.x).toBeGreaterThan(2);
    expect(state.mode === "air" || (state.mode === "ground" && state.position.y < top - 0.1)).toBe(true);
  });
});

describe("FEAT-103.8 uphill slope limit", () => {
  it("still walks a gentle slope under maxWalkSlope", () => {
    const world = flatWorld([], (x) => x * 0.5);
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    state = run(collision, state, { ...idle, right: 1 }, 120);
    expect(state.mode).toBe("ground");
    expect(state.position.x).toBeGreaterThan(2);
    expect(state.position.y).toBeCloseTo(state.position.x * 0.5, 2);
  });

  it("refuses a near-vertical height field (gradient ~4)", () => {
    const world = flatWorld([], (x) => x * 4);
    const collision = new FootprintCollision(world);
    let state = createPlayer(collision, 0, 0);
    const startX = state.position.x;
    const startY = state.position.y;
    state = run(collision, state, { ...idle, right: 1, sprint: true }, 180);
    expect(state.position.x).toBeLessThan(startX + 0.5);
    expect(state.position.y).toBeCloseTo(startY, 2);
    expect(state.mode).toBe("ground");
  });
});
