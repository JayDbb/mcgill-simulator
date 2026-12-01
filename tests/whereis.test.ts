import { describe, expect, it } from "vitest";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";
import { buildPlaces } from "../src/ui/wayfinding/places.ts";
import { ARRIVE_METRES } from "../src/ui/wayfinding/navigation.ts";
import {
  DISTANCE_POINTS, MAX_ROUND, ROUNDS, TIME_POINTS, scoreRound, timeFactor,
} from "../src/ui/whereis/scoring.ts";
import { clueView, eligiblePlaces, mulberry32, pickRounds } from "../src/ui/whereis/selection.ts";
import { hintParts } from "../src/ui/whereis/hint.ts";
import { parseSaved, loadSaved, saveSaved, type Saved } from "../src/ui/whereis/storage.ts";
import { Session } from "../src/ui/whereis/session.ts";

const named = (name: string, ...rect: [number, number, number, number]) => ({ ...box(name, ...rect), name });

describe("scoreRound", () => {
  it("has ten rounds worth at most 1000 each", () => {
    expect(ROUNDS).toBe(10);
    expect(MAX_ROUND).toBe(1000);
    expect(DISTANCE_POINTS + TIME_POINTS).toBe(MAX_ROUND);
  });

  it("gives full marks for arriving fast", () => {
    expect(scoreRound({ distance: 0, seconds: 5 })).toBe(1000);
    expect(scoreRound({ distance: ARRIVE_METRES, seconds: 30 })).toBe(1000);
  });

  it("falls with distance, never rises", () => {
    let last = Infinity;
    for (const distance of [0, 15, 16, 50, 100, 200, 400, 800, 3000]) {
      const points = scoreRound({ distance, seconds: 60 });
      expect(points).toBeLessThanOrEqual(last);
      last = points;
    }
    expect(scoreRound({ distance: 3000, seconds: 10 })).toBe(0);
  });

  it("falls with time but never pays for a wrong place", () => {
    const quick = scoreRound({ distance: 0, seconds: 20 });
    const slow = scoreRound({ distance: 0, seconds: 120 });
    const veryslow = scoreRound({ distance: 0, seconds: 10_000 });
    expect(quick).toBeGreaterThan(slow);
    expect(slow).toBeGreaterThan(veryslow);
    expect(veryslow).toBe(DISTANCE_POINTS);
    // Fast and far is worth less than slow and right.
    expect(scoreRound({ distance: 600, seconds: 1 })).toBeLessThan(scoreRound({ distance: 0, seconds: 1000 }));
  });

  it("takes a fifth off when the text hint was used, and survives bad input", () => {
    expect(scoreRound({ distance: 0, seconds: 5, hint: true })).toBe(800);
    expect(scoreRound({ distance: NaN, seconds: -4 })).toBe(0);
    expect(scoreRound({ distance: -5, seconds: NaN })).toBe(DISTANCE_POINTS);
  });

  it("timeFactor is 1 when quick, 0 when very slow, linear between", () => {
    expect(timeFactor(0)).toBe(1);
    expect(timeFactor(1e6)).toBe(0);
    const mid = timeFactor(120);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

describe("eligiblePlaces and pickRounds", () => {
  const rows: ReturnType<typeof named>[] = [];
  for (let i = 0; i < 30; i++) rows.push(named(`Test Hall ${i}`, i * 100 - 1500, 0, i * 100 - 1470, 30));
  const world = flatWorld([
    ...rows,
    named("Tiny Shed", 0, 50, 4, 54),
    named("2001 University", 20, 50, 60, 90),
    named("Hôtel Omni Mont-Royal", 80, 50, 120, 90),
    named("Arts Building", 130, 50, 170, 90),
    named("Redpath Museum", 180, 50, 220, 90),
  ]);
  const places = buildPlaces(world);

  it("keeps real-sized named places and drops street numbers, hotels and sheds", () => {
    const names = eligiblePlaces(places, { x: 0, z: 0, radius: 1e6 }).map((p) => p.name);
    expect(names).toContain("Arts Building");
    expect(names).toContain("Test Hall 3");
    expect(names).not.toContain("Tiny Shed");
    expect(names).not.toContain("2001 University");
    expect(names).not.toContain("Hôtel Omni Mont-Royal");
  });

  it("drops places far from the campus centre", () => {
    const names = eligiblePlaces(places, { x: 150, z: 70, radius: 200 }).map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(["Arts Building", "Redpath Museum"]));
    expect(names).not.toContain("Test Hall 0");
  });

  const pool = eligiblePlaces(places, { x: 0, z: 0, radius: 1e6 });

  it("picks ten different places, deterministically for a seed", () => {
    const a = pickRounds(pool, mulberry32(7));
    const b = pickRounds(pool, mulberry32(7));
    const c = pickRounds(pool, mulberry32(8));
    expect(a).toHaveLength(10);
    expect(new Set(a.map((p) => p.name)).size).toBe(10);
    expect(a.map((p) => p.name)).toEqual(b.map((p) => p.name));
    expect(a.map((p) => p.name)).not.toEqual(c.map((p) => p.name));
  });

  it("returns fewer when the pool is small, and nothing for an empty pool", () => {
    expect(pickRounds(pool.slice(0, 3), mulberry32(1))).toHaveLength(3);
    expect(pickRounds([], mulberry32(1))).toEqual([]);
  });

  it("favours the hero landmarks", () => {
    let hero = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const picks = pickRounds(pool, mulberry32(seed), 2);
      hero += picks.filter((p) => p.name === "Arts Building" || p.name === "Redpath Museum").length;
    }
    // Unweighted, 2 of 32 places over 400 picks would give about 25.
    expect(hero).toBeGreaterThan(60);
  });

  it("does not pick two places right next to each other when others exist", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const picks = pickRounds(pool, mulberry32(seed));
      for (let i = 0; i < picks.length; i++) {
        for (let j = i + 1; j < picks.length; j++) {
          expect(Math.hypot(picks[i]!.x - picks[j]!.x, picks[i]!.z - picks[j]!.z)).toBeGreaterThanOrEqual(50);
        }
      }
    }
  });
});

describe("clueView", () => {
  it("stands outside the footprint, in the open, looking at the place", () => {
    const world = flatWorld([named("Test Hall", -20, -20, 20, 20), box("neighbour", -60, -10, -35, 10)]);
    const place = buildPlaces(world)[0]!;
    for (let seed = 1; seed <= 12; seed++) {
      const view = clueView(place, world.buildings.map((b) => b.rings).flat(), mulberry32(seed));
      expect(view).not.toBeNull();
      const d = Math.hypot(view!.eye.x - place.x, view!.eye.z - place.z);
      expect(d).toBeGreaterThan(25);
      expect(d).toBeLessThan(120);
      expect(view!.target.x).toBeCloseTo(place.x);
      expect(view!.target.z).toBeCloseTo(place.z);
      // Not inside the named building or its neighbour.
      for (const b of world.buildings) {
        const [minX, minZ, maxX, maxZ] = [Math.min(b.rings[0]![0]!, b.rings[0]![2]!), Math.min(b.rings[0]![1]!, b.rings[0]![5]!), Math.max(b.rings[0]![0]!, b.rings[0]![2]!), Math.max(b.rings[0]![1]!, b.rings[0]![5]!)];
        expect(view!.eye.x > minX && view!.eye.x < maxX && view!.eye.z > minZ && view!.eye.z < maxZ).toBe(false);
      }
    }
  });

  it("gives up with null when it is walled in everywhere", () => {
    const big = box("wall", -400, -400, 400, 400);
    const place = buildPlaces(flatWorld([named("Inner", -5, -5, 5, 5)]))[0]!;
    expect(clueView(place, [...big.rings], mulberry32(1))).toBeNull();
  });
});

describe("hintParts", () => {
  const world = flatWorld([
    named("Centre Hall", -20, -20, 20, 20),
    named("North Tower", -20, -300, 20, -260),
    named("Annex", 60, -20, 100, 20),
  ]);
  const places = buildPlaces(world);
  const find = (name: string) => places.find((p) => p.name === name)!;

  it("says how big, where on campus, and the nearest neighbour with direction", () => {
    const hint = hintParts(find("Annex"), places, { x: 0, z: 0 });
    expect(hint.kind).toBe("building");
    expect(hint.size).toBe(40);
    expect(hint.where).toBe("e");
    expect(hint.near?.name).toBe("Centre Hall");
    // Annex is east of Centre Hall, about 80 m between centres.
    expect(hint.near?.dir).toBe("e");
    expect(hint.near?.distance).toBe(80);
  });

  it("calls the middle of the campus the middle, and north north", () => {
    expect(hintParts(find("Centre Hall"), places, { x: 0, z: 0 }).where).toBe("centre");
    expect(hintParts(find("North Tower"), places, { x: 0, z: 0 }).where).toBe("n");
  });

  it("leaves the neighbour out when none is near", () => {
    expect(hintParts(find("North Tower"), places, { x: 0, z: 0 }).near).toBeNull();
  });
});

describe("saved state", () => {
  it("parses good data and rejects everything else without throwing", () => {
    expect(parseSaved('{"best":4200,"games":3,"textOnly":true}')).toEqual({ best: 4200, games: 3, textOnly: true });
    for (const bad of [null, "", "nope", "[]", "42", '{"best":"a"}', '{"best":-4}', '{"best":1e99}']) {
      const parsed = parseSaved(bad);
      expect(parsed.best).toBe(0);
      expect(parsed.games).toBe(0);
      expect(parsed.textOnly).toBe(false);
    }
  });

  it("works with storage that throws", () => {
    const blocked = {
      getItem: () => { throw new Error("denied"); },
      setItem: () => { throw new Error("denied"); },
    } as unknown as Storage;
    expect(loadSaved(blocked)).toEqual({ best: 0, games: 0, textOnly: false });
    expect(() => saveSaved({ best: 1, games: 1, textOnly: false }, blocked)).not.toThrow();
    expect(loadSaved(undefined)).toEqual({ best: 0, games: 0, textOnly: false });
  });

  it("round-trips", () => {
    const memory = new Map<string, string>();
    const store = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) } as unknown as Storage;
    const value: Saved = { best: 7300, games: 2, textOnly: true };
    saveSaved(value, store);
    expect(loadSaved(store)).toEqual(value);
  });
});

describe("Session", () => {
  const world = flatWorld(Array.from({ length: 12 }, (_, i) => named(`Hall ${i}`, i * 100 - 600, 0, i * 100 - 570, 30)));
  const pool = eligiblePlaces(buildPlaces(world), { x: 0, z: 0, radius: 1e6 });

  it("plays ten rounds and totals the points", () => {
    const session = new Session(pool, mulberry32(3), 0);
    expect(session.total()).toBe(10);
    let now = 0;
    let sum = 0;
    for (let i = 0; i < 10; i++) {
      expect(session.index()).toBe(i);
      expect(session.finished()).toBe(false);
      now += 20_000;
      const here = session.current();
      const result = session.guess(0, now);
      expect(result.place).toBe(here);
      expect(result.points).toBe(1000);
      sum += result.points;
      session.next(now);
    }
    expect(session.finished()).toBe(true);
    expect(session.score()).toBe(sum);
    expect(session.results()).toHaveLength(10);
  });

  it("times from when the round began, counts hint use and skips as zero", () => {
    const session = new Session(pool, mulberry32(3), 1000);
    session.useHint();
    const first = session.guess(0, 1000 + 5000);
    expect(first.seconds).toBe(5);
    expect(first.hint).toBe(true);
    expect(first.points).toBe(800);
    session.next(10_000);
    expect(session.hinted()).toBe(false);
    expect(session.skip(12_000).points).toBe(0);
  });

  it("ignores a second guess in the same round", () => {
    const session = new Session(pool, mulberry32(3), 0);
    const a = session.guess(0, 1000);
    const b = session.guess(500, 2000);
    expect(b).toBe(a);
    expect(session.score()).toBe(a.points);
  });
});

describe("with the real pack", () => {
  it("has plenty of eligible places, including hero landmarks, and every pick has a usable view", async () => {
    const world = await loadRealWorld();
    const pool = eligiblePlaces(buildPlaces(world));
    expect(pool.length).toBeGreaterThan(40);
    const names = pool.map((p) => p.name);
    for (const hero of ["Arts Building", "Redpath Museum", "Leacock Building", "McLennan Library Building", "Roddick Gates"]) {
      expect(names).toContain(hero);
    }
    expect(names).not.toContain("Nike");
    const rings = world.buildings.flatMap((b) => b.rings);
    for (let seed = 1; seed <= 5; seed++) {
      const picks = pickRounds(pool, mulberry32(seed));
      expect(picks).toHaveLength(10);
      for (const place of picks) expect(clueView(place, rings, mulberry32(seed))).not.toBeNull();
    }
  });
});
