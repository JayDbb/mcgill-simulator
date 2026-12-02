/** Random start: every curated spawn is safe and reachable; the choice is seedable and avoids a repeat; automation and links keep the fixed start. */
import { describe, expect, it } from "vitest";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { chooseStart, pickSpawn, SPAWN_POINTS, seededRandom } from "../src/ui/spawnPoints.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCollision, mainWalk, unsafeReason } from "./spawnSafety.ts";

const store = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
};

describe("curated spawn points", () => {
  it("has 10 to 14 points with unique ids, about 40% near McCall MacBain", () => {
    expect(SPAWN_POINTS.length).toBeGreaterThanOrEqual(10);
    expect(SPAWN_POINTS.length).toBeLessThanOrEqual(14);
    expect(new Set(SPAWN_POINTS.map((p) => p.id)).size).toBe(SPAWN_POINTS.length);
    const share = SPAWN_POINTS.filter((p) => p.id.startsWith("mccall")).reduce((s, p) => s + p.weight, 0);
    expect(share).toBeCloseTo(0.4, 5);
  });

  it("every spawn is on walkable ground, in the open, reachable on foot, with the avatar visible", async () => {
    const world = await loadRealWorld();
    const collision = gameCollision(world);
    const walk = mainWalk(world);
    for (const p of SPAWN_POINTS) expect(unsafeReason(collision, walk, p), p.id).toBeNull();
  }, 60000);

  it("rejects an unsafe spot (inside a building)", async () => {
    const world = await loadRealWorld();
    const collision = gameCollision(world);
    const walk = mainWalk(world);
    expect(unsafeReason(collision, walk, { x: 44, z: -105, yaw: 0 })).not.toBeNull();
  }, 60000);
});

describe("choosing the start", () => {
  it("is deterministic for a seed and never repeats the last spawn", () => {
    const a = Array.from({ length: 20 }, (_, i) => pickSpawn(seededRandom(i)).id);
    const b = Array.from({ length: 20 }, (_, i) => pickSpawn(seededRandom(i)).id);
    expect(a).toEqual(b);
    for (const p of SPAWN_POINTS) for (let i = 0; i < 20; i++) expect(pickSpawn(seededRandom(i), p.id).id).not.toBe(p.id);
    const random = seededRandom(7);
    const picks = Array.from({ length: 2000 }, () => pickSpawn(random).id);
    const mccall = picks.filter((id) => id.startsWith("mccall")).length / picks.length;
    expect(mccall).toBeGreaterThan(0.33);
    expect(mccall).toBeLessThan(0.47);
  });

  it("remembers the last id in storage and survives a broken storage", () => {
    const s = store();
    const first = chooseStart({ query: new URLSearchParams("spawnseed=3"), webdriver: false, storage: s });
    expect(s.data["mcgill.lastSpawn"]).toBe(first.id);
    const second = chooseStart({ query: new URLSearchParams("spawnseed=3"), webdriver: false, storage: s });
    expect(second.id).not.toBe(first.id);
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(() => chooseStart({ query: new URLSearchParams(), webdriver: false, storage: broken })).not.toThrow();
  });

  it("keeps the fixed start for automation, ?spawn=fixed, ?pose= and share links, and honours ?spawn=<id>", () => {
    const fixed = { x: PLAY_SPAWN.x, z: PLAY_SPAWN.z, facing: PLAY_SPAWN.facing };
    for (const [query, webdriver] of [["", true], ["spawn=fixed", false], ["pose=gates", false], ["at=1,2,3", false]] as const) {
      const start = chooseStart({ query: new URLSearchParams(query), webdriver, storage: store(), random: () => 0.9 });
      expect(start).toMatchObject(fixed);
    }
    const quad = SPAWN_POINTS.find((p) => p.id === "quad")!;
    expect(chooseStart({ query: new URLSearchParams("spawn=quad"), webdriver: false })).toMatchObject({ x: quad.x, z: quad.z, facing: quad.yaw });
  });
});
