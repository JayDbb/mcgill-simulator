/** PERF-506: the ground made ring by ring has the same triangles as the ground made in one go. */
import { describe, expect, it } from "vitest";
import { inRing, RING_COUNT, WorldBuild } from "../src/core/progressive.ts";
import { finish } from "../src/core/slice.ts";
import { adoptLandmarks, buildLandmarkTransfer, forgetLandmarks } from "../src/render/landmarks/build.ts";
import { detailSteps, edgeContext, SNOWBANK_CELL, snowbankSteps, surfaceSteps } from "../src/render/layers/ground/build.ts";
import type { MeshBuilder } from "../src/render/layers/ground/mesh.ts";
import { planGround } from "../src/render/progressive/plan.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { loadRealWorld } from "./helpers.ts";
import { together, triangleSum } from "./triangle-sum.ts";

/** The sum of a mesh builder's triangles, nothing for an empty one. */
const sumOf = (builders: MeshBuilder[]): { triangles: number; sum: [number, number] } =>
  together(builders.filter((builder) => builder.triangles).map((builder) => builder.geometry()));

describe("ground by ring", () => {
  it("lays the same surfaces, details and snowbanks as the whole, and ring 0 is a small part", async () => {
    const world = await loadRealWorld();
    adoptLandmarks(world, structuredClone(buildLandmarkTransfer(await loadRealWorld())));
    const context = edgeContext(world);
    const centre = PLAY_SPAWN;
    const ringOf = planGround(world, new WorldBuild(centre)).ribbonRing;
    const rings = [...Array(RING_COUNT).keys()];

    // Surfaces: one mesh per material.
    const whole = finish(surfaceSteps(world, context));
    const byRing = rings.map((ring) => finish(surfaceSteps(world, context, (x, z) => inRing(ring, x, z, centre))));
    let total = 0;
    let first = 0;
    for (const [key, { mesh }] of whole) {
      const parts = byRing.map((each) => each.get(key)!.mesh);
      expect(sumOf(parts), key).toEqual(sumOf([mesh]));
      total += mesh.triangles;
      first += parts[0]!.triangles;
    }
    expect(total).toBeGreaterThan(50_000);
    expect(first).toBeLessThan(total * 0.25);

    // Details: paint, curbs, stairs and the stone faces (made once, with ring 0).
    const details = finish(detailSteps(world, context));
    const detailRings = rings.map((ring) => finish(detailSteps(world, context, { ribbon: (each) => ringOf.get(each) === ring, walls: ring === 0 })));
    for (const name of ["white", "yellow", "curbs", "stairs", "walls", "coping"] as const) {
      expect(sumOf(detailRings.map((each) => each[name])), name).toEqual(sumOf([details[name]]));
    }
    expect(details.walls.triangles).toBeGreaterThan(0);

    // Snowbanks: meshes by 480 m cell, so compared as one soup.
    const banks = finish(snowbankSteps(world, SNOWBANK_CELL, context));
    const bankRings = rings.flatMap((ring) => finish(snowbankSteps(world, SNOWBANK_CELL, context, (each) => ringOf.get(each) === ring)));
    expect(sumOf(bankRings)).toEqual(sumOf(banks));
    expect(triangleSum(banks[0]!.geometry()).triangles).toBeGreaterThan(0);
    forgetLandmarks(world);
  }, 180_000);
});
