/** The riding camera: follows the bike, yields to the player, and widens with speed. */
import { describe, expect, it } from "vitest";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { createRideCamera, RIDE_CAMERA, rideFovScale, stepRideCamera, type RideCamera } from "../src/camera/rideCamera.ts";
import { BIKE, createBike, rideMotion } from "../src/player/bike.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const bike = createBike(new FootprintCollision(flatWorld()), 0, 0, 0);
const riding = (speed: number, yaw = 1) => ({ motion: rideMotion({ ...bike, speed }), yaw });

function run(
  camera: RideCamera, orbit: OrbitCamera, ride: ReturnType<typeof riding> | null, seconds: number, reduced = false,
): RideCamera {
  for (let i = 0; i < Math.round(seconds * 60); i++) camera = stepRideCamera(camera, orbit, ride, reduced, 1 / 60);
  return camera;
}

describe("riding camera", () => {
  it("swings behind a moving bike, the short way round", () => {
    const orbit = new OrbitCamera(0);
    run(createRideCamera(), orbit, riding(6), 3);
    expect(orbit.yaw).toBeCloseTo(1, 1);
    const wrapped = new OrbitCamera(3);
    run(createRideCamera(), wrapped, riding(6, -3), 0.3);
    expect(wrapped.yaw).toBeGreaterThan(3);
  });

  it("holds still while the bike is stopped, walking back or the player looks about", () => {
    const orbit = new OrbitCamera(0);
    let camera = run(createRideCamera(), orbit, riding(0), 2);
    camera = run(camera, orbit, riding(-1.3), 2);
    expect(orbit.yaw).toBe(0);
    camera = run(camera, orbit, riding(6), 0.5);
    orbit.rotate(300, 0);
    const looked = orbit.yaw;
    camera = run(camera, orbit, riding(6), RIDE_CAMERA.lookHold - 0.2);
    expect(orbit.yaw).toBe(looked);
    run(camera, orbit, riding(6), 3);
    expect(orbit.yaw).toBeCloseTo(1, 1);
  });

  it("widens the view gently with speed and narrows it again off the bike", () => {
    const orbit = new OrbitCamera(1);
    const slow = run(createRideCamera(), orbit, riding(3), 2);
    expect(rideFovScale(slow)).toBe(1);
    const first = run(slow, orbit, riding(BIKE.maxSpeed), 1 / 60);
    expect(rideFovScale(first)).toBeLessThan(1.01);
    const fast = run(first, orbit, riding(BIKE.maxSpeed), 3);
    expect(rideFovScale(fast)).toBeGreaterThan(1.1);
    expect(rideFovScale(fast)).toBeLessThanOrEqual(1 + RIDE_CAMERA.fovGain);
    expect(rideFovScale(run(fast, orbit, null, 3))).toBeCloseTo(1, 3);
  });

  it("never widens with reduced motion or in first person", () => {
    const orbit = new OrbitCamera(0);
    const reduced = run(createRideCamera(), orbit, riding(BIKE.maxSpeed), 1, true);
    expect(rideFovScale(reduced)).toBe(1);
    // It still follows, more gently.
    expect(orbit.yaw).toBeGreaterThan(0.2);
    expect(orbit.yaw).toBeLessThan(0.8);
    const first = new OrbitCamera(1);
    first.toggleFirstPerson();
    expect(rideFovScale(run(createRideCamera(), first, riding(BIKE.maxSpeed), 3))).toBe(1);
  });
});
