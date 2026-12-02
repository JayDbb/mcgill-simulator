/** PERF-101.5: long builds made in small turns give the very result of the one-go call, and work done once is not done again. */
import { describe, expect, it } from "vitest";
import { finish, type Steps } from "../src/core/slice.ts";
import { CLOUD_MAP, cloudMap, cloudMapSteps } from "../src/render/layers/skyClouds.ts";
import { BACKDROP_PALETTES, backdrop, backdropSteps } from "../src/render/layers/skyBackdrop.ts";
import { landmarkOutlines } from "../src/render/layers/ground/build.ts";
import { buildBuildingsSteps } from "../src/world/scene.ts";
import { box, flatWorld } from "./helpers.ts";

/** Runs steps to the end and says how many turns they asked for. */
function turns<T>(steps: Steps<T>): { value: T; turns: number } {
  let count = 0;
  for (;;) {
    const next = steps.next();
    if (next.done) return { value: next.value, turns: count };
    count++;
  }
}

const input = { rect: { minX: -100, minZ: -100, maxX: 100, maxZ: 100 }, edgeHeight: () => 0 };

describe("cloud map in steps", () => {
  it("is the very map of the one-go call, in turns of a few rows", () => {
    const { value, turns: count } = turns(cloudMapSteps());
    expect(Buffer.from(value).equals(Buffer.from(cloudMap()))).toBe(true);
    // 160 rows, each 1,024 texels of four octaves: about 8 rows a turn at most.
    expect(count).toBeGreaterThanOrEqual(CLOUD_MAP.height / 8);
  });
});

describe("backdrop in steps", () => {
  it("is the very backdrop of the one-go call for every season, in many turns", () => {
    for (const palette of Object.values(BACKDROP_PALETTES)) {
      const whole = backdrop(input, palette);
      const { value, turns: count } = turns(backdropSteps(input, palette));
      expect(Buffer.from(value.positions.buffer).equals(Buffer.from(whole.positions.buffer))).toBe(true);
      expect(Buffer.from(value.colors.buffer).equals(Buffer.from(whole.colors.buffer))).toBe(true);
      expect(value.cross).toEqual(whole.cross);
      // Some 80,000 triangles at most; a turn is a few thousand.
      expect(count).toBeGreaterThanOrEqual(whole.positions.length / 9 / 3000);
    }
  });
});

describe("landmark outlines", () => {
  it("are built once for a world, so that the grass does not build the landmarks again when summer comes", () => {
    const world = flatWorld();
    expect(landmarkOutlines(world)).toBe(landmarkOutlines(world));
  });
});

describe("buildings in steps", () => {
  it("make the very mesh of the one-go call, in turns of a few dozen buildings", () => {
    const world = flatWorld(Array.from({ length: 120 }, (_, i) => box(`b${i}`, -90 + (i % 12) * 15, -90 + Math.floor(i / 12) * 15, -80 + (i % 12) * 15, -80 + Math.floor(i / 12) * 15, 8 + (i % 5))));
    const { value: mesh, turns: count } = turns(buildBuildingsSteps(world));
    const whole = finish(buildBuildingsSteps(world));
    expect(Array.from(mesh.geometry.getAttribute("position").array)).toEqual(Array.from(whole.geometry.getAttribute("position").array));
    expect(count).toBeGreaterThanOrEqual(120 / 30);
  });
});
