/** FEAT-202 bug fixes: the bike never goes through walls or up cliffs, and never traps its rider. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { BIKE, createBike, stepBike, type BikeIntent, type BikeState } from "../src/player/bike.ts";
import { createPlayer, PLAYER } from "../src/player/controller.ts";
import { callBike, dismountBike, mountBike } from "../src/player/ride.ts";
import { createBikeMesh, syncBikeMesh } from "../src/life/bikeMesh.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { box, flatWorld } from "./helpers.ts";

const pedal: BikeIntent = { drive: 1, steer: 0, hop: false };
/** How far the front of the front tyre is from the bike's origin. */
const NOSE = 0.87;

function ride(bike: BikeState, intent: BikeIntent, world: ReturnType<typeof flatWorld>, steps: number): BikeState {
  const collision = new FootprintCollision(world);
  for (let i = 0; i < steps; i++) bike = stepBike(bike, intent, collision, world.bounds, FIXED_DT);
  return bike;
}

describe("FEAT-202 bike safety", () => {
  it("keeps the front wheel out of a wall", () => {
    const world = flatWorld([box("wall", -20, -30, 20, -8)]);
    const bike = ride(createBike(new FootprintCollision(world), 0, 0, 0), pedal, world, 400);
    expect(bike.position.z - NOSE).toBeGreaterThanOrEqual(-8.02);
  });

  it("turns on the spot against a wall while W is still held", () => {
    const world = flatWorld([box("wall", -20, -30, 20, -8)]);
    const collision = new FootprintCollision(world);
    let bike = ride(createBike(collision, 0, 0, 0), pedal, world, 400);
    const stuck = bike.yaw;
    bike = ride(bike, { drive: 1, steer: 1, hop: false }, world, 90);
    expect(Math.abs(bike.yaw - stuck)).toBeGreaterThan(1);
    // Turned away, W then carries it off the wall.
    bike = ride(bike, pedal, world, 120);
    expect(Math.hypot(bike.position.x, bike.position.z + 8)).toBeGreaterThan(2.5);
  });

  it("does not ride up ground steeper than the walk limit", () => {
    // Flat, then a face rising 3 m per metre east of x = 5.
    const world = flatWorld([], (x) => Math.max(0, x - 5) * 3);
    const bike = ride(createBike(new FootprintCollision(world), 0, 0, Math.PI / 2), pedal, world, 400);
    expect(bike.position.y).toBeLessThan(1.5);
  });

  it("does not dismount the rider into a wall", () => {
    // The wall runs along the side the rider normally steps off to.
    const world = flatWorld([box("wall", 0.5, -20, 6, 20)]);
    const collision = new FootprintCollision(world);
    const player = { ...createPlayer(collision, 0, 0), mounted: true };
    const off = dismountBike(player, createBike(collision, 0, 0, 0), collision)!;
    expect(off.player.position.x).toBeLessThanOrEqual(0.5 - PLAYER.radius + 0.01);
    const feet = off.player.position;
    expect(collision.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height)).toHaveLength(0);
  });

  it("does not call the bike into or through a wall", () => {
    // The player faces north with a wall right behind.
    const world = flatWorld([box("wall", -20, 0.6, 20, 8)]);
    const collision = new FootprintCollision(world);
    const player = createPlayer(collision, 0, 0, 0);
    const bike = callBike(player, createBike(collision, -30, -30, 0), collision);
    expect(bike.position.z).toBeLessThan(0.6 - BIKE.radius + 0.01);
    expect(Math.hypot(bike.position.x, bike.position.z)).toBeLessThan(2);
  });

  it("does not mount a bike on the far side of a thin wall", () => {
    const world = flatWorld([box("wall", -20, -1, 20, -0.9)]);
    const collision = new FootprintCollision(world);
    const player = createPlayer(collision, 0, 0, 0);
    expect(mountBike(player, createBike(collision, 0, -1.8, 0), collision)).toBeNull();
  });

  it("can always back away from a wall it rode into", () => {
    const world = flatWorld([box("wall", -20, -30, 20, -8)]);
    const stuck = ride(createBike(new FootprintCollision(world), 0, 0, 0), pedal, world, 400);
    const back = ride(stuck, { drive: -1, steer: 0, hop: false }, world, 180);
    expect(back.position.z).toBeGreaterThan(stuck.position.z + 1);
  });

  it("pitches the drawn bike about its own axle at any heading", () => {
    const world = flatWorld([], (x) => x * 0.2);
    const bike = createBike(new FootprintCollision(world), 0, 0, Math.PI / 2);
    const mesh = createBikeMesh();
    syncBikeMesh(mesh, bike);
    mesh.updateMatrixWorld(true);
    // The front of the bike, which faces +x uphill, must be higher than its back, and not tipped sideways.
    const front = new THREE.Vector3(0, 0, -0.55).applyMatrix4(mesh.matrixWorld);
    const back = new THREE.Vector3(0, 0, 0.55).applyMatrix4(mesh.matrixWorld);
    expect(front.y - back.y).toBeGreaterThan(0.15);
    const top = new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion);
    expect(Math.abs(top.z)).toBeLessThan(0.02);
  });
});
