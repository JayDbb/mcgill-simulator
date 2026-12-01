/** Sled physics: speed from slope, steering, stopping, walls, cliffs and the edge of the world. */
import { describe, expect, it } from "vitest";
import { createSled, SLED, stepSled, type SledIntent, type SledState } from "../src/activities/sled.ts";
import { SLED_SPOTS } from "../src/activities/spots.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { WorldData } from "../src/world/types.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

const coast: SledIntent = { steer: 0, push: false, brake: false };
const push: SledIntent = { ...coast, push: true };
/** Heading +x. */
const EAST = Math.PI / 2;
/** Falls toward +x. */
const hill = (grade: number) => (x: number): number => -x * grade;

function run(
  world: WorldData, from: SledState, seconds: number, intent: (t: number) => SledIntent,
  collision = new FootprintCollision(world), each: (s: SledState) => void = () => {},
): SledState {
  let sled = from;
  for (let i = 0; i < seconds / FIXED_DT; i++) {
    sled = stepSled(sled, intent(i * FIXED_DT), collision, world.bounds, FIXED_DT);
    each(sled);
  }
  return sled;
}

const start = (world: WorldData, x = -80, z = 0, yaw = EAST): SledState =>
  createSled(new FootprintCollision(world), x, z, yaw);

describe("sled", () => {
  it("holds still on a slope until pushed off", () => {
    const world = flatWorld([], hill(0.2));
    const still = run(world, start(world), 3, () => coast);
    expect(still.distance).toBe(0);
    expect(still.speed).toBe(0);
    const gone = run(world, still, 3, (t) => (t < 0.2 ? push : coast));
    expect(gone.distance).toBeGreaterThan(5);
  });

  it("goes faster on a steeper slope and never past the limit", () => {
    const speedOn = (grade: number): number => {
      const world = flatWorld([], hill(grade));
      return run(world, start(world), 4, (t) => (t < 0.5 ? push : coast)).speed;
    };
    expect(speedOn(0.2)).toBeGreaterThan(speedOn(0.1) + 2);
    expect(speedOn(0.8)).toBeLessThanOrEqual(SLED.maxSpeed);
  });

  it("runs out and stays stopped on the flat", () => {
    const world = flatWorld([], (x) => (x < -40 ? -(x + 40) * 0.2 : 0));
    const sled = run(world, start(world), 40, (t) => (t < 0.5 ? push : coast));
    expect(sled.speed).toBe(0);
    expect(sled.held).toBe(true);
    expect(sled.position.x).toBeGreaterThan(-40);
  });

  it("brakes to a stop on the slope and does not creep afterwards", () => {
    const world = flatWorld([], hill(0.2));
    const fast = run(world, start(world), 3, (t) => (t < 0.5 ? push : coast));
    expect(fast.speed).toBeGreaterThan(3);
    const stopped = run(world, fast, 3, () => ({ ...coast, brake: true }));
    expect(stopped.speed).toBe(0);
    const later = run(world, stopped, 3, () => coast);
    expect(later.position).toEqual(stopped.position);
  });

  it("steers right with a positive input", () => {
    const world = flatWorld([], hill(0.2));
    const sled = run(world, start(world), 2, (t) => ({ steer: 0.5, push: t < 0.5, brake: false }));
    expect(sled.yaw).toBeGreaterThan(EAST + 0.3);
    // Heading east, right is south: +z.
    expect(sled.position.z).toBeGreaterThan(0.5);
  });

  it("stops at a wall without entering it, however it is driven", () => {
    const world = flatWorld([box("wall", 0, -20, 4, 20)], hill(0.25));
    const collision = new FootprintCollision(world);
    for (const steer of [0, 0.15, -0.3, 1]) {
      run(world, start(world, -40, 0), 15, (t) => ({ steer: t < 1 ? 0 : steer * Math.sin(t * 3), push: true, brake: false }),
        collision, (s) => expect(collision.solidAt(s.position.x, s.position.y + 0.5, s.position.z)).toBe(false));
    }
    const sled = run(world, start(world, -40, 0), 8, (t) => (t < 0.5 ? push : coast), collision);
    expect(sled.position.x).toBeLessThan(0);
    expect(sled.position.x).toBeGreaterThan(-3);
    expect(sled.speed).toBe(0);
  });

  it("stops against a prop", () => {
    const world = flatWorld([], hill(0.2));
    const collision = new PropCollision(new FootprintCollision(world));
    collision.setPosts([{ x: -60, z: 0, radius: 0.4, base: -100, top: 100 }]);
    let sled = createSled(collision, -80, 0, EAST);
    const bumps: string[] = [];
    for (let i = 0; i < 600; i++) {
      sled = stepSled(sled, i < 30 ? push : coast, collision, world.bounds, FIXED_DT);
      if (sled.bump) bumps.push(sled.bump);
      expect(Math.hypot(sled.position.x + 60, sled.position.z)).toBeGreaterThan(0.85);
    }
    expect(bumps).toContain("wall");
  });

  it("cannot leave the world", () => {
    const world = flatWorld([], hill(0.2));
    const bumps: string[] = [];
    const sled = run(world, start(world, 60, 0), 20, () => push, undefined, (s) => {
      expect(s.position.x).toBeLessThanOrEqual(world.bounds.maxX - SLED.margin);
      if (s.bump) bumps.push(s.bump);
    });
    expect(bumps).toContain("edge");
    expect(sled.position.x).toBeGreaterThan(90);
  });

  it("never gets into a building or off the map, steered at random across the campus", async () => {
    const campus = await loadRealWorld();
    const collision = new FootprintCollision(campus, buildLandmarks(campus));
    let seed = 12345;
    const random = (): number => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let travelled = 0;
    for (const spot of SLED_SPOTS) {
      for (let attempt = 0; attempt < 12; attempt++) {
        let sled = createSled(collision, spot.x, spot.z, spot.yaw + (random() - 0.5) * 6);
        let steer = 0;
        for (let i = 0; i < 40 / FIXED_DT; i++) {
          if (i % 45 === 0) steer = (random() - 0.5) * 2;
          sled = stepSled(sled, { steer, push: true, brake: false }, collision, campus.bounds, FIXED_DT);
          const { x, y, z } = sled.position;
          expect(collision.solidAt(x, y + 0.6, z), `${spot.id} #${attempt} at ${x},${z}`).toBe(false);
          expect(x > campus.bounds.minX && x < campus.bounds.maxX && z > campus.bounds.minZ && z < campus.bounds.maxZ).toBe(true);
        }
        travelled += sled.distance;
      }
    }
    expect(travelled).toBeGreaterThan(1000);
  }, 60_000);

  it("stops short of ground too steep to walk on", () => {
    const world = flatWorld([], (x) => (x < 0 ? -x * 0.15 : -x * 1.8));
    const collision = new FootprintCollision(world);
    const sled = run(world, start(world, -40, 0), 10, (t) => (t < 0.5 ? push : coast), collision);
    expect(collision.steepUphill(sled.position.x, sled.position.z)).toBeNull();
    expect(sled.speed).toBe(0);
  });
});
