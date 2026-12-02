/** PERF-506: the buildings made ring by ring are the same buildings as the one-go build, in the same triangles. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { RING_COUNT, WorldBuild } from "../src/core/progressive.ts";
import { finish } from "../src/core/slice.ts";
import { campusBuildingsSteps } from "../src/render/layers/facades.ts";
import { forgetLandmarks, landmarkSteps, rememberLandmarks } from "../src/render/landmarks/build.ts";
import { facadeRingSteps } from "../src/render/progressive/buildings.ts";
import { planBuildings } from "../src/render/progressive/plan.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { loadRealWorld } from "./helpers.ts";
import { together, triangleSum } from "./triangle-sum.ts";

describe("buildings by ring", () => {
  it("make the same triangles as the whole campus in one go, and the first ring is small", async () => {
    const world = await loadRealWorld();
    rememberLandmarks(world);
    const built = finish(landmarkSteps(world));
    const build = new WorldBuild(PLAY_SPAWN);
    const plan = planBuildings(world, built, build);

    // Every solid building has one gray prism, and every unreplaced one one facade, in one ring.
    const solid = world.buildings.filter((building) => building.solid);
    expect(plan.grayRing.size).toBe(solid.length);
    const facades = plan.facades.flatMap((ring) => [...ring]);
    expect(new Set(facades).size).toBe(facades.length);
    expect(facades.length).toBe(solid.filter((building) => !built.replaced.has(building.id)).length);
    expect(plan.landmarkRing).toHaveLength(built.ranges.length);
    // A replaced building leaves with its landmark.
    for (const [i, range] of built.ranges.entries()) expect(range.count === 0 || plan.landmarkRing[i]! >= 0).toBe(true);
    // What a first Play needs is a small part of the work.
    expect(plan.facades[0]!.size).toBeLessThan(solid.length * 0.1);
    expect(plan.landmarkRing.filter((ring) => ring === 0).length).toBeGreaterThan(3);
    expect(plan.landmarkRing.filter((ring) => ring === 0).length).toBeLessThan(built.ranges.length / 3);

    const parts: THREE.BufferGeometry[] = [];
    for (let ring = 0; ring < RING_COUNT; ring++) {
      const geometry = finish(facadeRingSteps(world, built, plan, ring));
      if (geometry) parts.push(geometry);
    }
    forgetLandmarks(world);

    const joined = together(parts);
    rememberLandmarks(world);
    const whole = triangleSum(finish(campusBuildingsSteps(world)));
    forgetLandmarks(world);
    expect(joined.triangles).toBe(whole.triangles);
    expect(joined.sum).toEqual(whole.sum);
  }, 120_000);
});
