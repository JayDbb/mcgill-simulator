import { describe, expect, it } from "vitest";
import { EXPLORE, OrbitCamera } from "../src/camera/orbit.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const feet = { x: 0, y: 0, z: 0 };
const collision = new FootprintCollision(flatWorld());

describe("Explore camera", () => {
  it("starts at the Explore field of view and distance", () => {
    const orbit = new OrbitCamera();
    const { eye, target } = orbit.place(feet, collision);

    expect(EXPLORE.fov).toBe(55);
    expect(Math.hypot(eye.x - target.x, eye.y - target.y, eye.z - target.z)).toBeCloseTo(4.6);
  });

  it("orbits the player in yaw and pitch", () => {
    const orbit = new OrbitCamera();
    const before = orbit.place(feet, collision);
    orbit.rotate(200, 100);
    const after = orbit.place(feet, collision);

    expect(after.target).toEqual(before.target);
    expect(after.eye.x).toBeLessThan(before.eye.x);
    expect(after.eye.y).toBeGreaterThan(before.eye.y);
    expect(Math.hypot(after.eye.x, after.eye.y - after.target.y, after.eye.z)).toBeCloseTo(4.6);
  });

  it("zooms in and out within the Explore limits", () => {
    const orbit = new OrbitCamera();
    orbit.scroll(-300);
    expect(orbit.zoom).toBeLessThan(1);
    orbit.scroll(300);
    expect(orbit.zoom).toBeCloseTo(1);
    orbit.scroll(-10_000);
    expect(orbit.zoom).toBe(0.55);
    orbit.scroll(10_000);
    expect(orbit.zoom).toBe(4);
  });
});
