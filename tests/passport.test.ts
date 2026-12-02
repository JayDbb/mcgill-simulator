import { describe, expect, it } from "vitest";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";
import { buildPlaces } from "../src/ui/wayfinding/places.ts";
import {
  AREA_MARGIN, BUILDING_MARGIN, DWELL_SECONDS, VisitTracker, isAtPlace, placeKey,
} from "../src/ui/passport/visits.ts";
import { SCHEMA_VERSION, STORAGE_KEY, clearVisited, loadVisited, parseVisited, saveVisited, type StorageLike } from "../src/ui/passport/store.ts";
import { isHero, progress } from "../src/ui/passport/progress.ts";
import { heroIds } from "../src/ui/passport/heroes.ts";
import { campusPlaces } from "../src/ui/passport/campus.ts";

const named = (id: string, name: string, ...rect: [number, number, number, number]) => ({ ...box(id, ...rect), name });
const world = {
  ...flatWorld([named("way/1", "Redpath Hall", 0, 0, 10, 10), named("way/2", "Leacock Building", 50, 0, 60, 10)]),
  areas: [{ id: "way/9", name: "Lower Field", kind: "green" as const, rings: [Float32Array.of(0, 40, 20, 40, 20, 60, 0, 60)] }],
};
const places = buildPlaces(world);
const byName = (name: string) => places.find((p) => p.name === name)!;

describe("isAtPlace", () => {
  const hall = byName("Redpath Hall");
  const field = byName("Lower Field");
  it("counts inside the footprint and a small margin around a building", () => {
    expect(isAtPlace(hall, 5, 5)).toBe(true);
    expect(isAtPlace(hall, 10 + BUILDING_MARGIN - 0.5, 5)).toBe(true);
    expect(isAtPlace(hall, 10 + BUILDING_MARGIN + 1, 5)).toBe(false);
  });
  it("uses a wider radius for areas", () => {
    expect(AREA_MARGIN).toBeGreaterThan(BUILDING_MARGIN);
    expect(isAtPlace(field, 10, 50)).toBe(true);
    expect(isAtPlace(field, 20 + AREA_MARGIN - 0.5, 50)).toBe(true);
    expect(isAtPlace(field, 20 + AREA_MARGIN + 1, 50)).toBe(false);
  });
});

describe("VisitTracker", () => {
  it("needs a couple of seconds of staying, not a pass-by", () => {
    const t = new VisitTracker(places, []);
    expect(DWELL_SECONDS).toBeGreaterThanOrEqual(2);
    expect(t.update(5, 5, DWELL_SECONDS - 0.5)).toEqual([]);
    expect(t.update(5, 5, 0.25)).toEqual([]);
    const fresh = t.update(5, 5, 0.5);
    expect(fresh.map((p) => p.name)).toEqual(["Redpath Hall"]);
    expect(t.has(placeKey(byName("Redpath Hall")))).toBe(true);
  });
  it("restarts the clock when the player leaves", () => {
    const t = new VisitTracker(places, []);
    t.update(5, 5, DWELL_SECONDS - 0.5);
    t.update(30, 30, 0.1); // away from everything
    expect(t.update(5, 5, DWELL_SECONDS - 0.5)).toEqual([]);
    expect(t.update(5, 5, 1)).toHaveLength(1);
  });
  it("reports a place once and keeps earlier visits", () => {
    const t = new VisitTracker(places, [placeKey(byName("Leacock Building")), "building:no longer in the pack"]);
    expect(t.update(55, 5, 10)).toEqual([]);
    expect(t.update(5, 5, 10)).toHaveLength(1);
    expect(t.update(5, 5, 10)).toEqual([]);
    expect(t.visitedKeys().sort()).toContain(placeKey(byName("Redpath Hall")));
  });
  it("can be reset", () => {
    const t = new VisitTracker(places, [placeKey(byName("Leacock Building"))]);
    t.reset();
    expect(t.visitedKeys()).toEqual([]);
    expect(t.update(55, 5, 10)).toHaveLength(1);
  });
});

function memory(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => { data[k] = v; },
    removeItem: (k) => { delete data[k]; },
  };
}

describe("passport storage", () => {
  it("round-trips a versioned record", () => {
    const store = memory();
    saveVisited(["building:a", "area:b"], () => store);
    expect(JSON.parse(store.data[STORAGE_KEY]!)).toEqual({ v: SCHEMA_VERSION, visited: ["building:a", "area:b"] });
    expect(loadVisited(() => store)).toEqual(["building:a", "area:b"]);
  });
  it("ignores corrupt, wrong-shape and wrong-version data", () => {
    for (const raw of ["", "{", "null", "[]", "42", '{"v":1}', '{"v":1,"visited":"x"}', '{"v":99,"visited":["a"]}', '{"visited":["a"]}']) {
      expect(parseVisited(raw)).toEqual([]);
    }
  });
  it("keeps only unique non-empty strings", () => {
    expect(parseVisited('{"v":1,"visited":["a",3,null,"a","","b"]}')).toEqual(["a", "b"]);
  });
  it("works with storage that throws on access, read or write", () => {
    const blocked = (): StorageLike => { throw new Error("SecurityError"); };
    expect(loadVisited(blocked)).toEqual([]);
    expect(() => saveVisited(["x"], blocked)).not.toThrow();
    expect(() => clearVisited(blocked)).not.toThrow();
    const full: StorageLike = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("quota"); }, removeItem: () => { throw new Error("x"); } };
    expect(loadVisited(() => full)).toEqual([]);
    expect(saveVisited(["x"], () => full)).toBe(false);
    expect(() => clearVisited(() => full)).not.toThrow();
    expect(loadVisited(() => null)).toEqual([]);
  });
  it("clear removes the record", () => {
    const store = memory();
    saveVisited(["a"], () => store);
    clearVisited(() => store);
    expect(store.data[STORAGE_KEY]).toBeUndefined();
  });
});

describe("progress", () => {
  it("splits visited and not yet visited, ignoring stale keys, heroes first, then by name", () => {
    const heroes = new Set(["way/2"]);
    const p = progress(places, new Set([placeKey(byName("Lower Field")), "building:gone"]), heroes);
    expect(p.total).toBe(3);
    expect(p.count).toBe(1);
    expect(p.visited.map((x) => x.name)).toEqual(["Lower Field"]);
    expect(p.remaining.map((x) => x.name)).toEqual(["Leacock Building", "Redpath Hall"]);
    expect(isHero(byName("Leacock Building"), heroes)).toBe(true);
    expect(isHero(byName("Redpath Hall"), heroes)).toBe(false);
  });
});

describe("real pack", () => {
  it("has hero landmarks among its named places, with no invented names", async () => {
    const real = buildPlaces(await loadRealWorld());
    const heroes = heroIds();
    const hero = real.filter((p) => isHero(p, heroes));
    expect(hero.length).toBeGreaterThanOrEqual(5);
    expect(hero.map((p) => p.name)).toContain("Redpath Museum");
    expect(new Set(real.map(placeKey)).size).toBe(real.length);
  });
});

describe("campus places", () => {
  it("drops commercial places and keeps campus buildings, heroes and areas", async () => {
    const real = await loadRealWorld();
    const kept = campusPlaces(real, heroIds()).map((p) => p.name);
    for (const name of ["Nike", "Tour KPMG", "Place Montréal Trust", "Hôtel Omni Mont-Royal", "Fine Arts Core Education (F.A.C.E.) High School"]) {
      expect(kept, name).not.toContain(name);
    }
    for (const name of ["Redpath Museum", "Roddick Gates", "Leacock Building", "Trottier Building", "Thomson House", "Quad", "Lower Field", "Parc Rutherford"]) {
      expect(kept, name).toContain(name);
    }
    expect(kept.length).toBeGreaterThan(40);
    expect(kept.length).toBeLessThan(buildPlaces(real).length);
  });
  it("denies private housing and city-owned places even when the name or kind would let them in", async () => {
    const real = await loadRealWorld();
    const kept = campusPlaces(real, heroIds()).map((p) => p.name);
    expect(kept).not.toContain("Square McGill");
    expect(kept).not.toContain("McTavish Reservoir");
    expect(kept).toContain("McGill Sports Complex");
    expect(kept).toContain("Sherbrooke 688 (McGill University)");
  });
  it("counts exactly the final campus places", async () => {
    const real = await loadRealWorld();
    const kept = campusPlaces(real, heroIds());
    // 76 (Stewart Biology is one of the places added by the swarm and the other seat's landmarks): the McTavish pumping station (way/21340755), Douglas Hall (way/30176594) one of McCord Stewart Museum, Faculty Club and University Centre, and Molson Hall, McConnell Hall and Bishop Mountain Hall are hand-built landmarks, so they count as hero places.
    expect(kept.length).toBe(77);
    expect(kept.filter((p) => p.kind === "area").map((p) => p.name).sort()).toEqual(["Lower Field", "Parc Gretta-Chambers", "Parc Rutherford", "Parc Yvonne-Maisonneuve", "Percival Molson Stadium", "Quad", "Terrain Forbes"]);
  });
  it("ignores progress stored for dropped places without error", async () => {
    const real = await loadRealWorld();
    const all = buildPlaces(real);
    const nike = all.find((p) => p.name === "Nike")!;
    const places = campusPlaces(real, heroIds());
    const redpath = places.find((p) => p.name === "Redpath Museum")!;
    const store = memory();
    saveVisited([placeKey(nike), placeKey(redpath)], () => store);
    const keys = loadVisited(() => store);
    const tracker = new VisitTracker(places, keys);
    const p = progress(places, new Set(tracker.visitedKeys()), heroIds());
    expect(p.count).toBe(1);
    expect(p.total).toBe(places.length);
    expect(p.visited.map((x) => x.name)).toEqual(["Redpath Museum"]);
    expect(tracker.visitedKeys()).toContain(placeKey(nike)); // kept in storage, never counted
    expect(JSON.parse(store.data[STORAGE_KEY]!).v).toBe(SCHEMA_VERSION);
  });
});
