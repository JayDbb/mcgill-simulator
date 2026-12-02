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

/** One number for a set of triangles that does not depend on their order: a sum of a hash of each. */
function triangleSum(geometry: THREE.BufferGeometry): { triangles: number; sum: number[] } {
  const names = Object.keys(geometry.attributes).sort();
  const attributes = names.map((name) => geometry.getAttribute(name) as THREE.BufferAttribute);
  const count = geometry.getAttribute("position").count;
  const view = new Float32Array(1);
  const bits = new Uint32Array(view.buffer);
  const sum = [0, 0];
  for (let t = 0; t + 2 < count; t += 3) {
    let a = 0x811c9dc5;
    let b = 0x9747b28c;
    for (const attribute of attributes) {
      const { array, itemSize } = attribute;
      for (let i = t * itemSize; i < (t + 3) * itemSize; i++) {
        view[0] = array[i]!;
        a = Math.imul(a ^ bits[0]!, 0x01000193);
        b = Math.imul(b ^ (bits[0]! + i - t * itemSize), 0x85ebca6b) ^ (b >>> 15);
      }
    }
    sum[0] = (sum[0]! + (a >>> 0)) % 4294967291;
    sum[1] = (sum[1]! + (b >>> 0)) % 4294967291;
  }
  return { triangles: count / 3, sum };
}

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

    const together = { triangles: 0, sum: [0, 0] };
    for (const part of parts) {
      const one = triangleSum(part);
      together.triangles += one.triangles;
      together.sum = together.sum.map((value, i) => (value + one.sum[i]!) % 4294967291);
    }
    rememberLandmarks(world);
    const whole = triangleSum(finish(campusBuildingsSteps(world)));
    forgetLandmarks(world);
    expect(together.triangles).toBe(whole.triangles);
    expect(together.sum).toEqual(whole.sum);
  }, 120_000);
});
