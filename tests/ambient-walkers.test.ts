/** ART-111.1: ambient walkers along mapped paths. */
import { describe, expect, it } from "vitest";
import {
  collectAmbientPaths,
  createAmbientState,
  densityForQuality,
  sampleAmbientPathForTests,
  stepAmbient,
} from "../src/life/ambientWalkers.ts";
import { box, flatWorld } from "./helpers.ts";

describe("ART-111.1 ambient walkers", () => {
  it("maps density to quality and reduced motion", () => {
    expect(densityForQuality("high", false)).toBe("high");
    expect(densityForQuality("low", false)).toBe("low");
    expect(densityForQuality("high", true)).toBe("off");
  });

  it("walks along a path without leaving the polyline corridor", () => {
    const points = new Float32Array([0, 0, 0, -40, 0, -80]);
    const world = flatWorld([box("b", -50, -50, -40, -40)]);
    world.ways = [{ id: "path/1", kind: "path", points }];
    const paths = collectAmbientPaths(world, 10);
    expect(paths.length).toBe(1);
    const mid = sampleAmbientPathForTests(world.ways[0]!, 20);
    expect(mid.x).toBeCloseTo(0, 5);
    expect(mid.z).toBeCloseTo(-20, 5);

    let state = createAmbientState(paths, "low", () => 0, 3);
    expect(state.walkers.length).toBeGreaterThan(0);
    const first = state.walkers[0]!;
    state = stepAmbient(state, paths, 1, () => 0);
    const moved = state.walkers[0]!;
    expect(Math.hypot(moved.x - first.x, moved.z - first.z)).toBeGreaterThan(0.5);
    expect(Math.abs(moved.x)).toBeLessThan(0.2);
  });

  it("creates no walkers when density is off", () => {
    const world = flatWorld();
    world.ways = [{ id: "path/1", kind: "path", points: new Float32Array([0, 0, 0, -50]) }];
    const paths = collectAmbientPaths(world, 10);
    const state = createAmbientState(paths, "off", () => 0);
    expect(state.walkers).toHaveLength(0);
  });
});
