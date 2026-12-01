/** FEAT-103.2: overhead pieces stop the head, and a building's roof holds whoever comes down on it. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { pointInRings } from "../src/core/geometry2d.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { FootprintCollision, type Solid } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
const slab = (base: number, top: number): Solid => ({
  rings: [Float32Array.of(-3, -3, 3, -3, 3, 3, -3, 3)], base, top, landable: true,
});
const under = (solid: Solid) => new PropCollision(new FootprintCollision(flatWorld(), { replaced: new Set(), solids: [solid] }));

describe("ceiling over the walk surface", () => {
  it("reports the underside of an overhead piece only where the span reaches it", () => {
    const collision = under(slab(2, 3));
    expect(collision.ceiling(0, 0, 0, 2.5)).toBe(2);
    expect(collision.ceiling(0, 0, 0, 1.9)).toBeNull();
    expect(collision.ceiling(10, 0, 0, 2.5)).toBeNull();
    // Feet on or above the lid: nothing is overhead.
    expect(collision.ceiling(0, 0, 3, 5)).toBeNull();
  });

  it("stops a jump at the underside", () => {
    const collision = under(slab(2, 3));
    let state = createPlayer(collision, 0, 0);
    let head = 0;
    for (let i = 0; i < 90; i++) {
      state = stepPlayer(state, { ...idle, jump: i === 0 }, collision, flatWorld().bounds, FIXED_DT);
      head = Math.max(head, state.position.y + PLAYER.height);
    }
    expect(head).toBeLessThanOrEqual(2 + 1e-6);
    expect(state).toMatchObject({ mode: "ground" });
    expect(state.position.y).toBe(0);
  });

  it("holds under every low overhead piece of the campus landmarks", async () => {
    const world = await loadRealWorld();
    const landmarks = buildLandmarks(world);
    const collision = new FootprintCollision(world, landmarks);
    let tested = 0;
    for (const solid of landmarks.solids) {
      const ring = solid.rings[0]!;
      const n = ring.length / 2;
      let x = 0;
      let z = 0;
      for (let i = 0; i < n; i++) [x, z] = [x + ring[i * 2]! / n, z + ring[i * 2 + 1]! / n];
      let state: PlayerState = createPlayer(collision, x, z);
      const clearance = solid.base - state.position.y;
      // A standing player fits under it, and a plain jump would reach into it.
      if (!pointInRings(x, z, solid.rings) || clearance < PLAYER.height || clearance > 2.4) continue;
      tested++;
      for (let i = 0; i < 90; i++) {
        state = stepPlayer(state, { ...idle, jump: i === 0 }, collision, world.bounds, FIXED_DT);
        if (pointInRings(state.position.x, state.position.z, solid.rings)) {
          expect(state.position.y + PLAYER.height).toBeLessThanOrEqual(solid.base + 1e-6);
        }
      }
    }
    expect(tested).toBeGreaterThanOrEqual(4);
  });
});

describe("building roofs", () => {
  it("holds a player who comes down on one instead of letting them fall inside", () => {
    const world = flatWorld([box("way/1", -5, -5, 5, 5, 3)]);
    const collision = new FootprintCollision(world);
    let state: PlayerState = { ...createPlayer(collision, 20, 0), position: { x: 0, y: 6, z: 0 }, mode: "air", verticalSpeed: 0 };
    for (let i = 0; i < 120; i++) state = stepPlayer(state, idle, collision, world.bounds, FIXED_DT);
    expect(state.mode).toBe("ground");
    expect(state.position.y).toBeCloseTo(3, 6);
  });

  it("never leaves a charge jump inside the campus's lowest buildings", async () => {
    const world = await loadRealWorld();
    const collision = new FootprintCollision(world, buildLandmarks(world));
    for (const id of ["way/350799353", "way/350800833", "way/343724592"]) {
      const building = world.buildings.find((b) => b.id === id)!;
      const ring = building.rings[0]!;
      const n = ring.length / 2;
      let landed = 0;
      // Charge, then leap at the middle of each wall from 5 m out.
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const [ax, az, bx, bz] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!];
        const length = Math.hypot(bx - ax, bz - az);
        let [nx, nz] = [(bz - az) / length, -(bx - ax) / length];
        const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
        if (pointInRings(mx + nx * 0.05, mz + nz * 0.05, building.rings)) [nx, nz] = [-nx, -nz];
        for (let away = 1; away <= 8; away += 0.5) {
          const [x, z] = [mx + nx * away, mz + nz * away];
          if (collision.solidAt(x, collision.terrainHeight(x, z) + 1, z)) continue;
          const yaw = Math.atan2(-nx, nz);
          let state = createPlayer(collision, x, z, yaw);
          for (let step = 0; step < 180; step++) {
            state = stepPlayer(state, { forward: step > 52 ? 1 : 0, right: 0, sprint: true, jump: step === 70, chargeJump: step < 52, cameraYaw: yaw },
              collision, world.bounds, FIXED_DT, { chargeJump: true, doubleJump: true });
            const p = state.position;
            if (!pointInRings(p.x, p.z, building.rings)) continue;
            // Over the footprint, the feet are never below the roof by more than the lid catch.
            expect(collision.solidAt(p.x, p.y + 0.25, p.z), `${id} from ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(false);
            if (state.mode === "ground") landed++;
          }
        }
      }
      expect(landed, id).toBeGreaterThan(0);
    }
  });
});
