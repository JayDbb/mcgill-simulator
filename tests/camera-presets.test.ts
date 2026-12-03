/** FEAT-203.1 / FEAT-203.2: view presets, first person. */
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

describe("FEAT-203 camera", () => {
  it("has the Explore view only, at the SPEC distance", () => {
    expect(VIEW_PRESETS.map((p) => p.id)).toEqual(["explore"]);
    expect(EXPLORE.distance).toBe(4.6);
    const orbit = new OrbitCamera();
    const { eye, target } = orbit.place(feet, collision);
    expect(Math.hypot(eye.x - target.x, eye.y - target.y, eye.z - target.z)).toBeCloseTo(4.6, 0);
    expect(presetFovVertical(orbit.preset())).toBe(55);
  });

  it("toggles first person", () => {
    const orbit = new OrbitCamera();
    orbit.toggleFirstPerson();
    const fp = orbit.place(feet, collision);
    expect(orbit.firstPerson).toBe(true);
    expect(Math.hypot(fp.eye.x - feet.x, fp.eye.z - feet.z)).toBeLessThan(0.5);
  });

  it("one toggle goes into first person and the next returns to the third-person view", () => {
    const orbit = new OrbitCamera();
    orbit.toggleFirstPerson();
    expect(orbit.firstPerson).toBe(true);
    orbit.toggleFirstPerson();
    expect(orbit.firstPerson).toBe(false);
    expect(orbit.preset().id).toBe("explore");
  });
});
