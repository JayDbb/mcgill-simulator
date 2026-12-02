/** PERF-506: the landmarks built in the decode worker are the landmarks the main thread would have built. */
import { describe, expect, it } from "vitest";
import {
  adoptLandmarks, buildLandmarks, buildLandmarkTransfer, forgetLandmarks, landmarkPaved, landmarkSolids, landmarkSteps,
  rememberLandmarks,
} from "../src/render/landmarks/build.ts";
import { finish } from "../src/core/slice.ts";
import { loadRealWorld } from "./helpers.ts";

describe("landmarks from a worker", () => {
  it("adopts a transferred build as the world's default landmarks, identical to building them here", async () => {
    const direct = await loadRealWorld();
    const built = buildLandmarks(direct);
    // What a message does to it: a structured copy (the arrays are moved in the browser, copied here).
    const transfer = structuredClone(buildLandmarkTransfer(await loadRealWorld()));

    const adopted = await loadRealWorld();
    adoptLandmarks(adopted, transfer);
    const again = finish(landmarkSteps(adopted));
    forgetLandmarks(adopted);

    expect(again.ranges).toEqual(built.ranges);
    expect([...again.replaced].sort()).toEqual([...built.replaced].sort());
    expect(again.solids).toEqual(built.solids);
    for (const name of Object.keys(built.geometry.attributes)) {
      const a = again.geometry.getAttribute(name);
      const b = built.geometry.getAttribute(name);
      expect(a.itemSize).toBe(b.itemSize);
      expect(a.array.length).toBe(b.array.length);
      // Compared as numbers, one by one: a million-element toEqual is slow, and equality is exact here.
      let differ = -1;
      for (let i = 0; i < a.array.length; i++) {
        if (a.array[i] !== b.array[i]) {
          differ = i;
          break;
        }
      }
      expect(differ, `${name} differs`).toBe(-1);
    }
    expect(again.geometry.getAttribute("position").count).toBeGreaterThan(100_000);
  }, 60_000);

  it("gives the ground the same outlines and forecourts, and without building anything again", async () => {
    const world = await loadRealWorld();
    const reference = await loadRealWorld();
    rememberLandmarks(reference);
    const solids = landmarkSolids(reference);
    const paved = landmarkPaved(reference);
    forgetLandmarks(reference);

    adoptLandmarks(world, structuredClone(buildLandmarkTransfer(await loadRealWorld())));
    const started = performance.now();
    expect(landmarkSolids(world)).toEqual(solids);
    expect(landmarkPaved(world)).toEqual(paved);
    expect(performance.now() - started).toBeLessThan(200);
    forgetLandmarks(world);
  }, 60_000);
});
