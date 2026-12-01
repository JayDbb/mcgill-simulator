import { beforeAll, describe, expect, it } from "vitest";
import { buildLandmarks, forgetLandmarks, rememberLandmarks } from "../src/render/landmarks/build.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

let world: WorldData;
beforeAll(async () => {
  world = await loadRealWorld();
});

describe("landmark build memo (PERF-101.5)", () => {
  it("builds on every call unless asked to remember", () => {
    const first = buildLandmarks(world);
    const second = buildLandmarks(world);
    expect(second.solids).not.toBe(first.solids);
    first.geometry.dispose();
    second.geometry.dispose();
  }, 60_000);

  it("builds once while remembered and still gives each caller its own geometry", () => {
    rememberLandmarks(world);
    const first = buildLandmarks(world);
    const second = buildLandmarks(world);
    expect(second.solids).toBe(first.solids);
    expect(second.ranges).toBe(first.ranges);
    expect(second.geometry).not.toBe(first.geometry);
    first.geometry.dispose();
    expect(second.geometry.getAttribute("position").count).toBeGreaterThan(0);
    expect(Array.from(second.geometry.getAttribute("position").array.slice(0, 300)))
      .toEqual(Array.from(buildLandmarks(world).geometry.getAttribute("position").array.slice(0, 300)));
    forgetLandmarks(world);
    expect(buildLandmarks(world).solids).not.toBe(first.solids);
  }, 60_000);
});
