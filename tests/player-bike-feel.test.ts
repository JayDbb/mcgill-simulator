/** How riding feels: pedalling, braking, coasting, hills, steering and the state poses read. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { BIKE, createBike, bikeMotion, stepBike, type BikeIntent, type BikeState } from "../src/player/bike.ts";
import { createPlayer, teleportPlayer } from "../src/player/controller.ts";
import { dismountBike } from "../src/player/ride.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const idle: BikeIntent = { drive: 0, steer: 0, hop: false };
const pedal: BikeIntent = { ...idle, drive: 1 };
const brake: BikeIntent = { ...idle, drive: -1 };

function setup(height: (x: number, z: number) => number = () => 0) {
  const world = flatWorld([], height);
  const collision = new FootprintCollision(world);
  const run = (bike: BikeState, intent: BikeIntent, seconds: number): BikeState => {
    for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) bike = stepBike(bike, intent, collision, world.bounds, FIXED_DT);
    return bike;
  };
  return { world, collision, run };
}

describe("bike riding feel", () => {
  it("gets going quickly, settles at a cruise and goes faster out of the saddle", () => {
    const { collision, run } = setup();
    const start = createBike(collision, 0, 0, 0);
    expect(run(start, pedal, 1).speed).toBeGreaterThan(3);
    const cruise = run(start, pedal, 8).speed;
    expect(cruise).toBeGreaterThan(6);
    expect(cruise).toBeLessThan(8);
    const sprint = run(start, { ...pedal, sprint: true }, 8).speed;
    expect(sprint).toBeGreaterThan(cruise + 1.5);
    expect(sprint).toBeLessThanOrEqual(BIKE.maxSpeed);
  });

  it("rolls a long way when the pedals stop", () => {
    const { collision, run } = setup();
    const fast = run(createBike(collision, 0, 50, 0), pedal, 5);
    const later = run(fast, idle, 6);
    expect(later.speed).toBeGreaterThan(1.5);
    expect(fast.position.z - later.position.z).toBeGreaterThan(20);
    expect(run(later, idle, 30).speed).toBe(0);
  });

  it("brakes to a stop before it ever goes backwards, then walks back slowly", () => {
    const { collision, run } = setup();
    let bike = run(createBike(collision, 0, 50, 0), pedal, 5);
    let seconds = 0;
    while (bike.speed > 0) {
      bike = run(bike, brake, FIXED_DT);
      seconds += FIXED_DT;
      expect(bike.braking || bike.speed === 0).toBe(true);
    }
    expect(seconds).toBeLessThan(1.2);
    expect(bike.speed).toBe(0);
    expect(run(bike, brake, 0.2).speed).toBe(0);
    const back = run(bike, brake, 2).speed;
    expect(back).toBeLessThan(-0.8);
    expect(back).toBeGreaterThanOrEqual(-BIKE.walkBackSpeed);
  });

  it("feels the hill: slower up, faster down, and holds still when stopped on it", () => {
    // Rises 12 m per 100 m toward +x.
    const hill = setup((x) => x * 0.12);
    const flat = setup();
    const east = Math.PI / 2;
    const up = hill.run(createBike(hill.collision, -90, 0, east), pedal, 5).speed;
    const level = flat.run(createBike(flat.collision, -90, 0, east), pedal, 5).speed;
    expect(up).toBeLessThan(level - 0.6);
    expect(up).toBeGreaterThan(3);

    const down = createBike(hill.collision, 90, 0, -east);
    const rolling = hill.run({ ...down, speed: 3 }, idle, 6);
    expect(rolling.speed).toBeGreaterThan(4);
    expect(rolling.speed).toBeLessThanOrEqual(BIKE.maxSpeed);

    const parked = createBike(hill.collision, 0, 0, -east);
    expect(hill.run(parked, idle, 3).position).toEqual(parked.position);
    // Coasting up the hill ends in a stop, not a roll back down.
    const climbing = hill.run({ ...createBike(hill.collision, 0, 0, east), speed: 4 }, idle, 8);
    expect(climbing.speed).toBe(0);
  });

  it("turns tightly when slow and in a wide arc when fast", () => {
    const { collision, run } = setup();
    const turnRate = (speed: number): number => {
      const bike = run({ ...createBike(collision, 0, 0, 0), speed, steer: 1 }, { ...pedal, steer: 1 }, 0.1);
      return (bike.yaw / 0.1);
    };
    const radius = (speed: number): number => speed / turnRate(speed);
    expect(radius(2)).toBeLessThan(2);
    expect(radius(7)).toBeGreaterThan(5);
    expect(turnRate(7)).toBeLessThan(1.4);
    expect(turnRate(7)).toBeGreaterThan(0.8);
  });

  it("eases into a lean that grows with speed and stands up again", () => {
    const { collision, run } = setup();
    const turn = { ...pedal, steer: 1 };
    const slow = run({ ...createBike(collision, 0, 0, 0), speed: 1.5 }, { ...idle, steer: 1 }, 0.5);
    const fast = run({ ...createBike(collision, 0, 0, 0), speed: 7 }, turn, 0.5);
    expect(fast.roll).toBeLessThan(slow.roll - 0.15);
    expect(run({ ...createBike(collision, 0, 0, 0), speed: 7 }, turn, FIXED_DT).roll).toBeGreaterThan(-0.05);
    expect(Math.abs(run(fast, pedal, 1.5).roll)).toBeLessThan(0.02);
  });

  it("lets a stopped rider turn the bike round", () => {
    const { collision, run } = setup();
    const turned = run(createBike(collision, 0, 0, 0), { ...idle, steer: 1 }, 1);
    expect(turned.yaw).toBeGreaterThan(0.8);
    expect(turned.position.x).toBeCloseTo(0, 5);
  });

  it("turns the wheels with the ground covered and the cranks only while pedalling", () => {
    const { collision, run } = setup();
    const going = run(createBike(collision, 0, 50, 0), pedal, 3);
    const travelled = 50 - going.position.z;
    expect(going.wheelAngle * BIKE.wheelRadius).toBeCloseTo(travelled, 0);
    expect(going.pedalPhase).toBeGreaterThan(1);
    const coasting = run(going, idle, 2);
    expect(coasting.pedalPhase).toBe(going.pedalPhase);
    expect(coasting.wheelAngle).toBeGreaterThan(going.wheelAngle + 5);
  });

  it("exposes speed, pedal phase and lean for the rider's pose, and clears them off the bike", () => {
    const { world, collision, run } = setup();
    const bike = run(createBike(collision, 0, 50, 0), { ...pedal, steer: 0.5 }, 3);
    const motion = bikeMotion(bike);
    expect(motion.speed).toBe(bike.speed);
    expect(motion.lean).toBe(bike.roll);
    expect(motion.pedaling).toBe(true);
    expect(motion.pedalPhase).toBeGreaterThanOrEqual(0);
    expect(motion.pedalPhase).toBeLessThan(Math.PI * 2);
    const rider = { ...createPlayer(collision, 0, 0), mounted: true, ride: motion };
    const off = dismountBike(rider, bike, collision)!;
    expect(off.player.ride).toBeUndefined();
    expect(off.bike.speed).toBe(0);
    expect(off.bike.roll).toBe(0);
    expect(off.bike.pedaling).toBe(false);
    expect(teleportPlayer(rider, 10, 10, collision, world.bounds).ride).toBeUndefined();
  });
});
