/** FEAT-203.1 / FEAT-203.2: view presets, shoulder swap, first person. */
import { describe, expect, it } from "vitest";
import {
  EXPLORE,
  OrbitCamera,
  VIEW_PRESETS,
  presetFovVertical,
} from "../src/camera/orbit.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const feet = { x: 0, y: 0, z: 0 };
const collision = new FootprintCollision(flatWorld());

describe("FEAT-203 camera presets", () => {
  it("lists Explore, Cinematic, Poster and Ultrawide with SPEC distances", () => {
    expect(VIEW_PRESETS.map((p) => p.id)).toEqual(["explore", "cinematic", "poster", "ultrawide"]);
    expect(VIEW_PRESETS.map((p) => p.distance)).toEqual([4.6, 9, 21, 5.2]);
    expect(EXPLORE.distance).toBe(4.6);
  });

  it("cycles F through all presets and restores Explore distance", () => {
    const orbit = new OrbitCamera();
    expect(orbit.preset().id).toBe("explore");
    expect(orbit.cyclePreset().id).toBe("cinematic");
    const cinematic = orbit.place(feet, collision);
    expect(Math.hypot(
      cinematic.eye.x - cinematic.target.x,
      cinematic.eye.y - cinematic.target.y,
      cinematic.eye.z - cinematic.target.z,
    )).toBeCloseTo(9, 0);
    expect(orbit.cyclePreset().id).toBe("poster");
    expect(orbit.cyclePreset().id).toBe("ultrawide");
    expect(orbit.cyclePreset().id).toBe("explore");
  });

  it("derives Ultrawide vertical FOV from 100° horizontal", () => {
    const ultra = VIEW_PRESETS.find((p) => p.id === "ultrawide")!;
    const fov = presetFovVertical(ultra, 16 / 9);
    expect(fov).toBeGreaterThan(50);
    expect(fov).toBeLessThan(70);
  });

  it("swaps shoulder and toggles first person", () => {
    const orbit = new OrbitCamera();
    const center = orbit.place(feet, collision);
    orbit.swapShoulder();
    const right = orbit.place(feet, collision);
    expect(right.target).toEqual(center.target);
    expect(right.eye.x).not.toBeCloseTo(center.eye.x, 2);
    orbit.swapShoulder();
    const left = orbit.place(feet, collision);
    expect(left.eye.x).not.toBeCloseTo(right.eye.x, 2);
    orbit.toggleFirstPerson();
    const fp = orbit.place(feet, collision);
    expect(orbit.firstPerson).toBe(true);
    expect(Math.hypot(fp.eye.x - feet.x, fp.eye.z - feet.z)).toBeLessThan(0.5);
  });

  it("one toggle goes into first person and the next returns to the same third-person view", () => {
    const orbit = new OrbitCamera();
    orbit.cyclePreset();
    orbit.swapShoulder();
    const { presetIndex, shoulder } = orbit;
    orbit.toggleFirstPerson();
    expect(orbit.firstPerson).toBe(true);
    orbit.toggleFirstPerson();
    expect(orbit.firstPerson).toBe(false);
    expect([orbit.presetIndex, orbit.shoulder]).toEqual([presetIndex, shoulder]);
  });
});
