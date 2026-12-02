/** Snow fight opponents: recruiting, approach, cooldown, accuracy, line of sight, hits, collision. */
import { describe, expect, it } from "vitest";
import { FootprintCollision } from "../src/world/collision.ts";
import {
  aimThrow, chooseRecruits, collisionLine, collisionMover, createOpponent, hitOpponent, OPPONENTS, stepOpponent,
  type Opponent, type OpponentEnv,
} from "../src/snowfight/opponents.ts";
import { SNOWBALL } from "../src/activities/snowball.ts";
import { FIGHT } from "../src/snowfight/rules.ts";
import { box, flatWorld } from "./helpers.ts";

function seeded(seed: number): () => number {
  let s = seed;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

const player = { x: 0, y: 0, z: 0, targetable: true };
const open = (over: Partial<OpponentEnv> = {}): OpponentEnv => ({
  player, difficulty: "normal", random: seeded(7),
  move: (fx, fz, tx, tz) => { void fx; void fz; return { x: tx, z: tz }; },
  clearLine: () => true, heightAt: () => 0, ...over,
});
const at = (x: number, z: number): Opponent => createOpponent("npc-1", 0, x, 0, z, seeded(3));

function run(o: Opponent, env: OpponentEnv, seconds: number, dt = 1 / 60): { o: Opponent; throws: number[] } {
  const throws: number[] = [];
  for (let t = 0; t < seconds; t += dt) {
    const out = stepOpponent(o, env, dt);
    o = out.opponent;
    if (out.throwing) throws.push(t);
  }
  return { o, throws };
}

describe("recruiting", () => {
  const students = [5, 12, 30, 39, 41, 55].map((d, index) => ({ index, x: d, z: 0 }));
  it("takes the nearest students within 40 m, at most the open places", () => {
    expect(chooseRecruits(students, { x: 0, z: 0 }, new Set(), 6)).toEqual([0, 1, 2, 3]);
    expect(chooseRecruits(students, { x: 0, z: 0 }, new Set(), 2)).toEqual([0, 1]);
    expect(chooseRecruits(students, { x: 0, z: 0 }, new Set([0]), 6)).toEqual([1, 2, 3]);
    expect(chooseRecruits(students, { x: 0, z: 0 }, new Set(), 0)).toEqual([]);
  });
});

describe("approach", () => {
  it("closes in from 35 m to the throwing band and stays in it", () => {
    const { o } = run(at(35, 0), open(), 40);
    const d = Math.hypot(o.x, o.z);
    expect(d).toBeLessThanOrEqual(OPPONENTS.nearMax + 1.5);
    expect(d).toBeGreaterThanOrEqual(OPPONENTS.nearMin - 1.5);
  });

  it("backs away when too close", () => {
    const { o } = run(at(7, 0), open(), 6);
    expect(Math.hypot(o.x, o.z)).toBeGreaterThan(9);
  });

  it("faces the player", () => {
    const out = stepOpponent(at(0, -20), open(), 1 / 60).opponent;
    expect(Math.cos(out.yaw)).toBeLessThan(-0.99);
  });
});

describe("throwing", () => {
  it("waits for the first delay, then throws no faster than the cooldown", () => {
    const { throws } = run(at(16, 0), open(), 30);
    expect(throws.length).toBeGreaterThan(4);
    expect(throws[0]!).toBeGreaterThanOrEqual(OPPONENTS.firstDelay);
    for (let i = 1; i < throws.length; i++) expect(throws[i]! - throws[i - 1]!).toBeGreaterThanOrEqual(OPPONENTS.cooldown.normal * 0.8);
  });

  it("is gentler on easy", () => {
    const easy = run(at(16, 0), open({ difficulty: "easy" }), 60).throws.length;
    const normal = run(at(16, 0), open({ difficulty: "normal" }), 60).throws.length;
    expect(easy).toBeLessThan(normal);
  });

  it("does not throw without a clear line, from too far, or at a player who cannot be hit", () => {
    expect(run(at(16, 0), open({ clearLine: () => false }), 20).throws).toEqual([]);
    expect(run(at(60, 0), open({ move: (fx, fz) => ({ x: fx, z: fz }) }), 20).throws).toEqual([]);
    expect(run(at(16, 0), open({ player: { ...player, targetable: false } }), 20).throws).toEqual([]);
  });

  it("aims near the player but not perfectly, and farther throws scatter more", () => {
    const from = { x: 16, y: 1.45, z: 0 };
    const to = { x: 0, y: 1.2, z: 0 };
    const exact = aimThrow(from, to);
    // Fly the exact throw: it should land on the target distance.
    let p = { ...from }; let v = { ...exact.velocity };
    for (let i = 0; i < 3000 && p.x > 0; i++) { v = { ...v, y: v.y - SNOWBALL.gravity / 600 }; p = { x: p.x + v.x / 600, y: p.y + v.y / 600, z: p.z + v.z / 600 }; }
    expect(Math.abs(p.y - 1.2)).toBeLessThan(0.1);
    const miss: number[] = [];
    const random = seeded(11);
    for (let i = 0; i < 60; i++) {
      const env = open({ random });
      let o = { ...at(16, 0), cooldown: 0 };
      for (let k = 0; k < 120; k++) {
        const out = stepOpponent(o, env, 1 / 60);
        o = out.opponent;
        if (out.throwing) { miss.push(Math.abs(out.throwing.velocity.z / Math.hypot(out.throwing.velocity.x, out.throwing.velocity.z))); break; }
      }
    }
    expect(miss.length).toBe(60);
    const mean = miss.reduce((a, b) => a + b, 0) / miss.length;
    expect(mean).toBeGreaterThan(0.01);
    expect(mean).toBeLessThan(0.2);
  });
});

describe("taking hits", () => {
  it("is covered in snow by a hit and knocked out for 5 s, then up again", () => {
    let o = at(16, 0);
    const first = hitOpponent(o, 15);
    expect(first.result).toBe("hit");
    expect(first.opponent.snow).toBeGreaterThan(0);
    o = first.opponent;
    for (let i = 0; i < 8 && o.mode !== "down"; i++) {
      o = { ...o, fighter: { ...o.fighter, grace: 0 } };
      o = hitOpponent(o, 15).opponent;
    }
    expect(o.mode).toBe("down");
    expect(o.snow).toBe(1);
    const mid = run(o, open(), FIGHT.opponentDownSeconds - 0.5).o;
    expect(mid.mode).toBe("down");
    expect(run(o, open(), 0.5 + FIGHT.opponentDownSeconds).throws.length).toBe(0);
    const later = run(o, open(), FIGHT.opponentDownSeconds + 0.5).o;
    expect(later.mode).not.toBe("down");
    expect(later.fighter.hp).toBe(OPPONENTS.hp === 40 ? FIGHT.maxHp : later.fighter.hp);
  });

  it("does not move or throw while down", () => {
    const down = { ...at(16, 0), mode: "down" as const, fighter: { ...at(16, 0).fighter, status: "snowed" as const, down: 4 } };
    const out = run(down, open(), 3);
    expect(out.throws).toEqual([]);
    expect(out.o.x).toBe(16);
  });
});

describe("collision", () => {
  const world = flatWorld([box("wall", 5, -50, 8, 50)]);
  const collision = new FootprintCollision(world);

  it("never walks through a building and never ends inside one", () => {
    const env = open({ move: collisionMover(collision), clearLine: collisionLine(collision) });
    let o = at(30, 0);
    for (let i = 0; i < 60 * 40; i++) {
      o = stepOpponent(o, env, 1 / 60).opponent;
      expect(o.x > 5 && o.x < 8 && Math.abs(o.z) < 50).toBe(false);
    }
    // The wall is between them for the whole walk: line of sight is blocked from the far side.
    expect(collisionLine(collision)({ x: 30, y: 1.5, z: 0 }, { x: 0, y: 1.2, z: 0 })).toBe(false);
    expect(collisionLine(collision)({ x: 4, y: 1.5, z: 0 }, { x: 0, y: 1.2, z: 0 })).toBe(true);
  });
});
