/** ART-111.1: ambient walkers along mapped paths. */
import { describe, expect, it } from "vitest";
import {
  collectAmbientPaths,
  createAmbientState,
  densityForQuality,
  resolveAmbientDensity,
  sampleAmbientPathForTests,
  stepAmbient,
} from "../src/life/ambientWalkers.ts";
import { box, flatWorld } from "./helpers.ts";

describe("ART-111 ambient walkers", () => {
  it("maps density to quality, settings, and reduced motion", () => {
    expect(densityForQuality("high", false)).toBe("high");
    expect(densityForQuality("low", false)).toBe("low");
    expect(densityForQuality("high", true)).toBe("off");
    expect(resolveAmbientDensity("off", "high", false)).toBe("off");
    // UX-204: auto / low / high all stay at medium; quality does not change the crowd.
    expect(resolveAmbientDensity("auto", "low", false)).toBe("medium");
    expect(resolveAmbientDensity("high", "low", false)).toBe("medium");
    expect(resolveAmbientDensity("low", "high", false)).toBe("medium");
    expect(resolveAmbientDensity("high", "low", true)).toBe("off");
  });

  it("UX-204: medium density includes cars on roads", () => {
    const world = flatWorld();
    world.ways = [
      { id: "path/1", kind: "path", points: new Float32Array([0, 0, 0, -50]) },
      { id: "road/1", kind: "road", points: new Float32Array([10, 0, 10, -80]) },
    ];
    const paths = collectAmbientPaths(world, 10);
    const state = createAmbientState(paths, "medium", () => 0, 4);
    expect(state.walkers.some((w) => w.kind === "car")).toBe(true);
    expect(state.walkers.filter((w) => w.kind === "student").length).toBeGreaterThan(0);
    const off = createAmbientState(paths, "off", () => 0);
    expect(off.walkers).toHaveLength(0);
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

  it("flees squirrels away from the player along the path", () => {
    const points = new Float32Array([0, 0, 0, -40, 0, -80]);
    const world = flatWorld();
    world.ways = [{ id: "path/1", kind: "path", points }];
    const paths = collectAmbientPaths(world, 10);
    const state = createAmbientState(paths, "medium", () => 0, 2);
    const squirrel = state.walkers.find((w) => w.kind === "squirrel");
    expect(squirrel).toBeTruthy();
    // Player approaches from the side so flee radius triggers without coinciding.
    const player = { x: squirrel!.x + 2, z: squirrel!.z };
    const calm = stepAmbient(state, paths, 0.5, () => 0);
    const calmSq = calm.walkers.find((w) => w.kind === "squirrel")!;
    const calmDist = Math.hypot(calmSq.x - squirrel!.x, calmSq.z - squirrel!.z);
    const fled = stepAmbient(state, paths, 0.5, () => 0, player);
    const fledSq = fled.walkers.find((w) => w.kind === "squirrel")!;
    const fledDist = Math.hypot(fledSq.x - squirrel!.x, fledSq.z - squirrel!.z);
    expect(fledDist).toBeGreaterThan(calmDist);
    expect(Math.hypot(fledSq.x - player.x, fledSq.z - player.z)).toBeGreaterThan(
      Math.hypot(squirrel!.x - player.x, squirrel!.z - player.z) - 0.05,
    );
  });
});
