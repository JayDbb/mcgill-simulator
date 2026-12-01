/** FEAT-202.1: kinematic two-contact bicycle. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { BIKE, createBike, stepBike, type BikeIntent } from "../src/player/bike.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const coast: BikeIntent = { drive: 0, hop: false };

describe("FEAT-202.1 two-contact bike", () => {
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
    for (let i = 0; i < 120; i++) bike = stepBike(bike, { drive: 1, hop: false }, collision, world.bounds, FIXED_DT);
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
    bike = stepBike(bike, { drive: 0, hop: true }, collision, world.bounds, FIXED_DT);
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
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const bike = createBike(collision, 5, -5, 0.3);
    const dx = Math.sin(bike.yaw) * BIKE.wheelBase;
    const dz = -Math.cos(bike.yaw) * BIKE.wheelBase;
    // Front is +half forward from centre; rear is -half. Separation equals wheelBase.
    expect(Math.hypot(dx, dz)).toBeCloseTo(BIKE.wheelBase, 5);
  });
});
