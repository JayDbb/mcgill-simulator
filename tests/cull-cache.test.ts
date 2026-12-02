import { beforeAll, describe, expect, it } from "vitest";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { cullKey, cullStats, recordCulls, useCullCache, type CullCache } from "../src/render/landmarks/cullCache.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

let world: WorldData;
beforeAll(async () => {
  world = await loadRealWorld();
});

const sig = (built: ReturnType<typeof buildLandmarks>): { count: number; tris: number[]; sum: number[] } => {
  const names = ["position", "normal", "color", "aUv", "aBay", "aInfo", "aExtra"];
  const sum = names.map((name) => {
    const a = built.geometry.getAttribute(name);
    if (!a) return 0;
    let s = 0;
    for (let i = 0; i < a.array.length; i++) s += a.array[i]! * ((i % 977) + 1);
    return s;
  });
  return { count: built.geometry.getAttribute("position").count, tris: built.ranges.map((r) => r.count), sum };
};

describe("build-time face culling cache (PERF-505)", () => {
  it("the same landmarks come out of the cache as out of the runtime culling, triangle for triangle", () => {
    const reference = buildLandmarks(world);
    const cache: CullCache = {};
    recordCulls(cache);
    const recorded = buildLandmarks(world);
    recordCulls(null);
    expect(Object.keys(cache).length).toBeGreaterThan(20);

    useCullCache(cache);
    const cached = buildLandmarks(world);
    const stats = cullStats();
    useCullCache(null);

    expect(stats.misses).toBe(0);
    expect(stats.hits).toBe(Object.keys(cache).length);
    expect(sig(recorded)).toEqual(sig(reference));
    expect(sig(cached)).toEqual(sig(reference));
    expect(Array.from(cached.geometry.getAttribute("position").array)).toEqual(Array.from(reference.geometry.getAttribute("position").array));
    expect(cached.solids.length).toBe(reference.solids.length);
  }, 120_000);

  it("a landmark whose output changed misses the cache and is culled at runtime", () => {
    const cache: CullCache = {};
    recordCulls(cache);
    const reference = buildLandmarks(world);
    recordCulls(null);
    // Make every entry stale: it names another key.
    const stale: CullCache = Object.fromEntries(Object.entries(cache).map(([key, runs]) => [`x${key}`, runs]));
    useCullCache(stale);
    const rebuilt = buildLandmarks(world);
    const stats = cullStats();
    useCullCache(null);
    expect(stats.hits).toBe(0);
    expect(stats.misses).toBe(Object.keys(cache).length);
    expect(sig(rebuilt)).toEqual(sig(reference));
  }, 120_000);

  it("the key follows every input of the culling", () => {
    const p = [0, 0, 0, 1, 0, 0, 0, 1, 0, 5, 5, 5, 6, 5, 5, 5, 6, 5];
    const candidates: [number, number][] = [[0, 3]];
    const solid: [number, number][] = [[3, 6]];
    const volumes = [{ ring: [0, 0, 1, 0, 1, 1], y0: 0, y1: 2 }];
    const base = cullKey(p, 0, 6, candidates, solid, volumes);
    expect(cullKey([...p], 0, 6, candidates, solid, volumes)).toBe(base);
    expect(cullKey(p.map((v, i) => (i === 17 ? v + 1e-9 : v)), 0, 6, candidates, solid, volumes)).not.toBe(base);
    expect(cullKey(p, 0, 6, [[3, 6]], solid, volumes)).not.toBe(base);
    expect(cullKey(p, 0, 6, candidates, [[0, 3]], volumes)).not.toBe(base);
    expect(cullKey(p, 0, 6, candidates, solid, [{ ring: [0, 0, 1, 0, 1, 1], y0: 0, y1: 3 }])).not.toBe(base);
    // Where the landmark starts in the shared buffer does not matter, only what it holds.
    const shifted = [9, 9, 9, 9, 9, 9, 9, 9, 9, ...p];
    expect(cullKey(shifted, 3, 9, [[3, 6]], [[6, 9]], volumes)).toBe(base);
  });
});
