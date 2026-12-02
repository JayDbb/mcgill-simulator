/** Snow fight rules: damage, protection, knock-out, respawn point, scoreboard and its storage. */
import { describe, expect, it } from "vitest";
import {
  applyHit, createFighter, damageForSize, emptyScore, FIGHT, FightRules, loadScore, respawnPoint, SCORE_KEY, saveScore,
  stepFighter,
} from "../src/snowfight/rules.ts";

function memory(initial?: string): Pick<Storage, "getItem" | "setItem"> & { value: string | null } {
  const store = { value: initial ?? null, getItem: () => store.value, setItem: (_k: string, v: string) => { store.value = v; } };
  return store;
}

describe("damage", () => {
  it("is 10 to 20 by ball size and survives bad input", () => {
    expect(damageForSize(0)).toBe(10);
    expect(damageForSize(1)).toBe(20);
    expect(damageForSize(0.5)).toBe(15);
    expect(damageForSize(-3)).toBe(10);
    expect(damageForSize(9)).toBe(20);
    expect(damageForSize(Number.NaN)).toBe(10);
  });

  it("lowers health and starts a short protection", () => {
    const out = applyHit(createFighter("me"), 15);
    expect(out.result).toBe("hit");
    expect(out.fighter.hp).toBe(85);
    expect(out.fighter.grace).toBe(FIGHT.hitGrace);
  });
});

describe("protection", () => {
  it("ignores a second hit inside the grace and takes it after", () => {
    const first = applyHit(createFighter("me"), 15).fighter;
    const second = applyHit(first, 15);
    expect(second.result).toBe("protected");
    expect(second.fighter.hp).toBe(85);
    const later = stepFighter(first, FIGHT.hitGrace + 0.01).fighter;
    expect(applyHit(later, 15).fighter.hp).toBe(70);
  });
});

describe("knock-out and getting up", () => {
  it("is snowed under at 0 HP, ignores hits, then gets up whole and protected", () => {
    let f = createFighter("me");
    let result = "";
    for (let i = 0; i < 20 && f.status === "up"; i++) {
      f = stepFighter(f, FIGHT.hitGrace + 0.01).fighter;
      const out = applyHit(f, 20);
      f = out.fighter;
      result = out.result;
    }
    expect(result).toBe("knockout");
    expect(f.hp).toBe(0);
    expect(f.status).toBe("snowed");
    expect(applyHit(f, 20).result).toBe("down");
    f = stepFighter(f, FIGHT.snowedSeconds - 0.1).fighter;
    expect(f.status).toBe("snowed");
    const up = stepFighter(f, 0.2);
    expect(up.rose).toBe(true);
    expect(up.fighter.hp).toBe(FIGHT.maxHp);
    expect(up.fighter.grace).toBe(FIGHT.respawnGrace);
    expect(applyHit(up.fighter, 20).result).toBe("protected");
  });

  it("never goes below zero", () => {
    const out = applyHit({ ...createFighter("me"), hp: 5 }, 20);
    expect(out.fighter.hp).toBe(0);
    expect(out.dealt).toBe(5);
  });
});

describe("respawn point", () => {
  const everywhere = (): boolean => true;
  it("is the nearest walkable point far enough from every thrower", () => {
    const throwers = [{ x: 3, z: 0 }, { x: -3, z: 2 }];
    const p = respawnPoint({ x: 0, z: 0 }, throwers, everywhere)!;
    for (const t of throwers) expect(Math.hypot(t.x - p.x, t.z - p.z)).toBeGreaterThanOrEqual(FIGHT.safeDistance);
    expect(Math.hypot(p.x, p.z)).toBeLessThan(FIGHT.safeDistance + 10);
  });

  it("stays where it is with no throwers, and skips unwalkable points", () => {
    expect(respawnPoint({ x: 5, z: 5 }, [], everywhere)).toEqual({ x: 5, z: 5 });
    const water = (x: number): boolean => x < 3;
    const p = respawnPoint({ x: 0, z: 0 }, [{ x: -1, z: 0 }], water)!;
    expect(water(p.x)).toBe(true);
  });

  it("falls back to the farthest walkable point, or null when none", () => {
    const small = (x: number, z: number): boolean => Math.hypot(x, z) < 5;
    const p = respawnPoint({ x: 0, z: 0 }, [{ x: 0, z: 0 }], small)!;
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(2);
    expect(respawnPoint({ x: 0, z: 0 }, [], () => false)).toBeNull();
  });
});

describe("scoreboard", () => {
  it("counts hits, knock-outs and the best streak, and saves them", () => {
    const store = memory();
    const rules = new FightRules(store);
    rules.landedOnOpponent("a", 0.5, 0, 25);
    rules.landedOnOpponent("a", 0.5, 0, 10);
    rules.landedOnOpponent("b", 0.5, 0, 25);
    expect(rules.score).toMatchObject({ hits: 3, bestStreak: 3, snowedUnder: 0 });
    rules.hitPlayer("a", 0.5, 0);
    expect(rules.streak).toBe(0);
    rules.landedOnOpponent("b", 0.5, 0, 25);
    expect(rules.score.bestStreak).toBe(3);
    expect(loadScore(store).hits).toBe(4);
    // Knock the player out.
    for (let i = 0; i < 12 && rules.canAct(); i++) { rules.step(FIGHT.hitGrace + 0.01); rules.hitPlayer("a", 1, 0); }
    expect(rules.canAct()).toBe(false);
    expect(loadScore(store).snowedUnder).toBe(1);
  });

  it("reads back what it saved", () => {
    const store = memory();
    const score = { ...emptyScore(), hits: 7, snowedUnder: 2, bestStreak: 4 };
    expect(saveScore(store, score)).toBe(true);
    expect(loadScore(store)).toEqual(score);
  });

  it("falls back to an empty score on corrupt or foreign storage", () => {
    for (const bad of ["{nope", "null", "[]", "42", '{"v":2,"hits":9}', '{"v":1,"hits":"many","snowedUnder":-4,"bestStreak":null}']) {
      const read = loadScore(memory(bad));
      expect(read.v).toBe(1);
      expect(read.hits === 0 || bad.includes('"many"')).toBe(true);
      expect(read.snowedUnder).toBe(0);
      expect(read.bestStreak).toBe(0);
    }
    expect(loadScore(null)).toEqual(emptyScore());
  });

  it("survives storage that throws", () => {
    const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
    expect(loadScore(broken)).toEqual(emptyScore());
    expect(saveScore(broken, emptyScore())).toBe(false);
    expect(() => new FightRules(broken).landedOnOpponent("a", 0.5, 0, 10)).not.toThrow();
    expect(SCORE_KEY).toContain("v1");
  });
});

describe("the player's fight", () => {
  it("gives events plain ids that count up, and nothing happens while paused", () => {
    const rules = new FightRules();
    const hit = rules.hitPlayer("npc-1", 0.5, 1);
    expect(hit.result).toBe("hit");
    expect(hit.events[0]).toMatchObject({ type: "hit", target: "me", damage: 15, hp: 85 });
    const ids = rules.log.events.map((e) => e.id);
    rules.thrown("npc-1", 0.5, 0, 0, 0);
    expect(rules.log.events.at(-1)!.id).toBe(ids.at(-1)! + 1);
    expect(JSON.parse(JSON.stringify(rules.log.events))).toEqual(rules.log.events);
    rules.paused = true;
    rules.step(1);
    expect(rules.hitPlayer("npc-1", 1, 0).result).toBe("protected");
    expect(rules.player.hp).toBe(85);
  });

  it("emits knockout then respawn", () => {
    const rules = new FightRules();
    for (let i = 0; i < 12 && rules.canAct(); i++) { rules.step(FIGHT.hitGrace + 0.01); rules.hitPlayer("npc-1", 1, 0); }
    expect(rules.log.events.some((e) => e.type === "knockout")).toBe(true);
    let rose = false;
    for (let i = 0; i < 400 && !rose; i++) rose = rules.step(0.01);
    expect(rose).toBe(true);
    expect(rules.respawned(1, 2)).toMatchObject({ type: "respawn", x: 1, z: 2 });
    expect(rules.player.hp).toBe(FIGHT.maxHp);
  });
});
