/** FEAT-202.1 / FEAT-202.2: kinematic two-contact bicycle. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { BIKE, createBike, stepBike, type BikeIntent } from "../src/player/bike.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { box, flatWorld } from "./helpers.ts";

const coast: BikeIntent = { drive: 0, steer: 0, hop: false };

describe("FEAT-202 bicycle physics", () => {
  it("samples separate front and rear contact heights on a slope", () => {
    const world = flatWorld([], (x) => x * 0.2);
    const collision = new FootprintCollision(world);
    const bike = createBike(collision, 0, 0, Math.PI / 2); // face +x uphill
    expect(bike.frontY).toBeGreaterThan(bike.rearY);
    expect(bike.pitch).toBeGreaterThan(0.05);
  });

  it("accelerates forward and coasts with drag", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let bike = createBike(collision, 0, 0, 0);
    for (let i = 0; i < 120; i++) {
      bike = stepBike(bike, { drive: 1, steer: 0, hop: false }, collision, world.bounds, FIXED_DT);
    }
    expect(bike.speed).toBeGreaterThan(3);
    expect(bike.position.z).toBeLessThan(-2);

    const sped = bike.speed;
    for (let i = 0; i < 180; i++) bike = stepBike(bike, coast, collision, world.bounds, FIXED_DT);
    expect(bike.speed).toBeLessThan(sped);
  });

  it("hops into the air and lands on both contacts", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let bike = createBike(collision, 0, 0, 0);
    bike = stepBike(bike, { drive: 0, steer: 0, hop: true }, collision, world.bounds, FIXED_DT);
    expect(bike.mode).toBe("air");
    for (let i = 0; i < 180 && bike.mode === "air"; i++) {
      bike = stepBike(bike, coast, collision, world.bounds, FIXED_DT);
    }
    expect(bike.mode).toBe("ground");
    expect(bike.position.y).toBeCloseTo(0, 3);
    expect(Math.abs(bike.frontY - bike.rearY)).toBeLessThan(0.05);
  });

  it("keeps wheelBase spacing between contact samples", () => {
    expect(BIKE.wheelBase).toBeCloseTo(1.1, 5);
    const dx = Math.sin(0.3) * BIKE.wheelBase;
    const dz = -Math.cos(0.3) * BIKE.wheelBase;
    expect(Math.hypot(dx, dz)).toBeCloseTo(BIKE.wheelBase, 5);
  });

  it("steers yaw and leans with roll", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let bike = createBike(collision, 0, 0, 0);
    for (let i = 0; i < 90; i++) {
      bike = stepBike(bike, { drive: 1, steer: 1, hop: false }, collision, world.bounds, FIXED_DT);
    }
    expect(bike.yaw).toBeGreaterThan(0.2);
    expect(bike.roll).toBeLessThan(-0.05);
  });

  it("stops against a wall without tunneling", () => {
    const world = flatWorld([box("wall", -20, -30, 20, -8)]);
    const collision = new FootprintCollision(world);
    let bike = createBike(collision, 0, 0, 0);
    for (let i = 0; i < 400; i++) {
      bike = stepBike(bike, { drive: 1, steer: 0, hop: false }, collision, world.bounds, FIXED_DT);
    }
    expect(bike.position.z).toBeGreaterThanOrEqual(-8 + BIKE.radius - 0.05);
  });

  it("flags water contact and bleeds speed (FEAT-202.3)", () => {
    const world = flatWorld();
    const dry = new FootprintCollision(world);
    const wet = {
      terrainHeight: (x: number, z: number) => dry.terrainHeight(x, z),
      surfaceHeight: (x: number, z: number) => dry.surfaceHeight(x, z),
      ceiling: () => null as number | null,
      sweepCapsule: dry.sweepCapsule.bind(dry),
      raycast: dry.raycast.bind(dry),
      waterAt: () => ({ surfaceHeight: 0 }),
    };
    let bike = createBike(wet, 0, 0, 0);
    expect(bike.inWater).toBe(true);
    for (let i = 0; i < 60; i++) {
      bike = stepBike(bike, { drive: 1, steer: 0, hop: false }, wet, world.bounds, FIXED_DT);
    }
    expect(bike.inWater).toBe(true);
    expect(bike.speed).toBeLessThan(2);
  });
});
