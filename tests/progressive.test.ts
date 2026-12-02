/** PERF-506: the order the world is built in, when Play is allowed, and how far the player may go meanwhile. */
import { afterEach, describe, expect, it } from "vitest";
import {
  boxOf, chebyshev, extentOf, featureAllowed, nearestFirst, NEEDS_FULL_WORLD, RING_COUNT, RING_EDGES, ringOfDistance,
  SAFE_MARGIN, WorldBuild,
} from "../src/core/progressive.ts";
import { pacing, paceByTurn, sliced, SLICE_MS } from "../src/core/slice.ts";
import { FeatureRegistry, type Feature, type FeatureContext } from "../src/features/registry.ts";

const centre = { x: 100, z: -50 };

describe("rings", () => {
  it("puts a distance in the first ring whose edge it does not pass", () => {
    expect(ringOfDistance(0)).toBe(0);
    expect(ringOfDistance(RING_EDGES[0])).toBe(0);
    expect(ringOfDistance(RING_EDGES[0] + 0.1)).toBe(1);
    expect(ringOfDistance(RING_EDGES[3])).toBe(3);
    expect(ringOfDistance(10_000)).toBe(RING_COUNT - 1);
  });

  it("measures by the larger of the two offsets, so that a built ring is a square", () => {
    expect(chebyshev(160, 10, centre)).toBe(60);
    expect(chebyshev(100, -200, centre)).toBe(150);
  });

  it("gives an item its ring by its middle and its nearest point by its box", () => {
    // A long building: its middle is 200 m away, but one end is 40 m from the spawn.
    const box = boxOf([Float32Array.of(140, -50, 140, -40, 340, -40, 340, -50)]);
    const extent = extentOf(box, centre);
    expect(extent.rep).toBe(140);
    expect(extent.near).toBe(40);
    expect(extentOf(boxOf([Float32Array.of(90, -60, 110, -40)]), centre).near).toBe(0);
    expect(extentOf(boxOf([]), centre)).toEqual({ rep: 0, near: Infinity });
  });
});

describe("the order things are built in", () => {
  it("builds ring by ring and the nearest first inside a ring", () => {
    const at = (distance: number): { distance: number } => ({ distance });
    const items = [at(700), at(20), at(310), at(140), at(5), at(900), at(160), at(305)];
    const rings = nearestFirst(items, (item) => ({ rep: item.distance, near: item.distance }));
    expect(rings).toHaveLength(RING_COUNT);
    expect(rings.map((ring) => ring.map((item) => item.distance))).toEqual([
      [5, 20, 140], [160], [305, 310], [700], [900],
    ]);
  });

  it("builds every item once", () => {
    const items = Array.from({ length: 200 }, (_, i) => i * 6);
    const rings = nearestFirst(items, (d) => ({ rep: d, near: d }));
    expect(rings.flat().sort((a, b) => a - b)).toEqual(items);
  });
});

describe("the safe radius", () => {
  const world = { minX: -700, maxX: 350, minZ: -900, maxZ: 350 };

  it("keeps the player in what is built, short of any unbuilt item that reaches closer", () => {
    const build = new WorldBuild(centre);
    // A big building of ring 2 whose near wall is 120 m out, and a path of ring 1 whose near end is 160 m out.
    build.expect(2, 120);
    build.expect(1, 160);
    build.expect(3, 520);
    expect(build.builtRadius()).toBe(0);
    build.markBuilt(0);
    // Ring 0 is done: the ground is exact to its edge (150) but the building of ring 2 starts at 120.
    expect(build.builtRadius()).toBe(120);
    expect(build.safeRadius()).toBe(120 - SAFE_MARGIN);
    build.markBuilt(1);
    expect(build.builtRadius()).toBe(120);
    build.markBuilt(2);
    expect(build.builtRadius()).toBe(RING_EDGES[2]);
    build.markBuilt(3);
    expect(build.builtRadius()).toBe(RING_EDGES[3]);
    build.markBuilt(RING_COUNT - 1);
    expect(build.isDone()).toBe(true);
    expect(build.safeRadius()).toBe(Infinity);
  });

  it("never lets the radius shrink as rings finish", () => {
    const build = new WorldBuild(centre);
    for (let ring = 1; ring < RING_COUNT; ring++) build.expect(ring, RING_EDGES[ring - 1]! - 30);
    let previous = 0;
    for (let ring = 0; ring < RING_COUNT; ring++) {
      build.markBuilt(ring);
      expect(build.builtRadius()).toBeGreaterThanOrEqual(previous);
      previous = build.builtRadius();
    }
  });

  it("moves the bounds that the walker, the bike and the glider read, in place", () => {
    const build = new WorldBuild(centre);
    build.expect(1, 140);
    const bounds = { ...world };
    const held = bounds;
    build.markBuilt(0);
    build.applyTo(bounds, world);
    expect(held).toBe(bounds);
    expect(bounds).toEqual({ minX: 100 - 128, maxX: 100 + 128, minZ: -50 - 128, maxZ: -50 + 128 });
    build.markBuilt(RING_COUNT - 1);
    build.applyTo(bounds, world);
    expect(bounds).toEqual(world);
  });

  it("clamps to the world where the square would pass its edge", () => {
    const build = new WorldBuild({ x: 340, z: 340 });
    build.markBuilt(0);
    const bounds = { ...world };
    build.applyTo(bounds, world);
    expect(bounds.maxX).toBe(350);
    expect(bounds.maxZ).toBe(350);
    expect(bounds.minX).toBe(340 - (RING_EDGES[0] - SAFE_MARGIN));
  });

  it("calls for a hurry only when the player nears the edge of what is built", () => {
    const build = new WorldBuild(centre);
    build.markBuilt(0);
    expect(build.needsHurry({ x: 110, z: -40 })).toBe(false);
    expect(build.needsHurry({ x: 100 + 100, z: -50 })).toBe(true);
    build.markBuilt(RING_COUNT - 1);
    expect(build.needsHurry({ x: 100 + 5000, z: -50 })).toBe(false);
  });
});

describe("what waits for the whole world", () => {
  it("holds the shared place, the where-is clue, photo mode and take-off until the world is built", () => {
    for (const feature of ["share", "whereis", "photo", "flight", "dash"]) {
      expect(NEEDS_FULL_WORLD.has(feature)).toBe(true);
      expect(featureAllowed(feature, false)).toBe(false);
      expect(featureAllowed(feature, true)).toBe(true);
    }
    expect(featureAllowed("bike", false)).toBe(true);
    expect(featureAllowed("wayfinding", false)).toBe(true);
  });

  it("resolves whenDone once, only when the last ring is marked", async () => {
    const build = new WorldBuild(centre);
    let done = false;
    void build.whenDone().then(() => {
      done = true;
    });
    build.markBuilt(RING_COUNT - 2);
    await Promise.resolve();
    expect(done).toBe(false);
    build.markBuilt(RING_COUNT - 1);
    await build.whenDone();
    expect(done).toBe(true);
  });
});

describe("pacing", () => {
  afterEach(() => paceByTurn());

  it("gives the browser a turn when the budget of a slice is spent, by whatever pace is set", async () => {
    function* steps(): Generator<void, number, void> {
      for (let i = 0; i < 6; i++) yield;
      return 6;
    }
    let turns = 0;
    pacing.yieldNow = () => {
      turns++;
      return Promise.resolve();
    };
    pacing.budgetMs = 5;
    let t = 0;
    // Every step costs 2 ms by this clock: a turn after the third.
    expect(await sliced(steps(), undefined, () => (t += 2))).toBe(6);
    expect(turns).toBeGreaterThanOrEqual(2);
    paceByTurn();
    expect(pacing.budgetMs).toBe(SLICE_MS);
  });
});

describe("the feature registry while the campus is still being built", () => {
  const context: FeatureContext = { inGame: true, playing: true, onFoot: true, season: "winter", x: 0, z: 0, now: 0 };
  const feature = (id: string): Feature => {
    let active = false;
    return { id, title: { en: id, fr: id }, start: () => void (active = true), stop: () => void (active = false), isActive: () => active };
  };

  it("does not start flight, the dash, a photo or a shared place until the world is built, and starts the rest", () => {
    let built = false;
    const registry = new FeatureRegistry({ context: () => context, language: () => "en", worldBuilt: () => built });
    for (const id of ["flight", "dash", "photo", "share", "whereis", "sled"]) registry.register(feature(id));
    for (const id of ["flight", "dash", "photo", "share", "whereis"]) {
      expect(registry.toggle(id), id).toBe(false);
      expect(registry.get(id)!.isActive(), id).toBe(false);
    }
    expect(registry.toggle("sled")).toBe(true);
    built = true;
    for (const id of ["flight", "dash", "photo", "share", "whereis"]) expect(registry.toggle(id), id).toBe(true);
  });

  it("lists no gated feature in the quick menu before then", () => {
    let built = false;
    const registry = new FeatureRegistry({ context: () => context, language: () => "en", worldBuilt: () => built });
    registry.register(feature("flight"));
    registry.register(feature("sled"));
    expect(registry.listed().map((each) => each.id)).toEqual(["sled"]);
    built = true;
    expect(registry.listed().map((each) => each.id)).toEqual(["flight", "sled"]);
  });
});
