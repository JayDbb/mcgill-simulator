/** FEAT-307: the room fight engine. No invite, no arena: a ball thrown at another fighter of the room hits. */
import { describe, expect, it } from "vitest";
import { RoomFight, type FightEvent } from "../src/snowfight/roomFight.ts";
import { SNOWBALL } from "../src/activities/snowball.ts";
import { FIGHT } from "../src/snowfight/rules.ts";

/** The camera pitch at which a throw leaves level. */
const LV = SNOWBALL.restPitch;
const at = (x: number, z: number) => ({ x, y: 10, z });

/** Runs `seconds` of fight time and returns the events. */
function run(fight: RoomFight, seconds = 2): FightEvent[] {
  const out: FightEvent[] = [];
  for (let i = 0; i < seconds / 0.05; i++) out.push(...fight.step(0.05));
  return out;
}

/** Two fighters 5 m apart on a line running north (yaw 0), protection already spent. */
function duel(canHit?: (by: number, target: number) => boolean, room2 = "campus") {
  const fight = new RoomFight(canHit);
  fight.join(1, "campus");
  fight.join(2, room2);
  fight.setPosition(1, at(0, 0));
  fight.setPosition(2, at(0, -5));
  for (const id of [1, 2]) { const m = fight.member(id)!; m.fighter = { ...m.fighter, grace: 0 }; }
  return fight;
}

describe("a ball thrown at another player of the room", () => {
  it("lowers their health with no invite, and tells both who hit whom", () => {
    const fight = duel();
    expect(fight.throw(1, 0, LV, 1)).toBe(true);
    const events = run(fight);
    const hit = events.find((e) => e.type === "hit");
    expect(hit).toMatchObject({ type: "hit", by: 1, target: 2, room: "campus" });
    expect(fight.member(2)!.fighter.hp).toBeLessThan(FIGHT.maxHp);
    expect(fight.member(1)!.fighter.hp).toBe(FIGHT.maxHp);
  });

  it("is a free-for-all: anyone can hit anyone else, nobody hits themselves", () => {
    const fight = duel();
    fight.setPosition(2, at(0, 0));
    fight.setPosition(1, at(0, -5));
    expect(fight.throw(2, 0, LV, 1)).toBe(true);
    expect(run(fight).some((e) => e.type === "hit" && e.by === 2 && e.target === 1)).toBe(true);
  });

  it("is absorbed by the start protection, then counts", () => {
    const fight = duel();
    const target = fight.member(2)!;
    target.fighter = { ...target.fighter, grace: 2 };
    fight.throw(1, 0, LV, 1);
    expect(run(fight)).toEqual([]);
    expect(target.fighter.hp).toBe(FIGHT.maxHp);
    // A newly joined fighter starts protected.
    const fresh = new RoomFight();
    fresh.join(5, "campus");
    expect(fresh.member(5)!.fighter.grace).toBe(FIGHT.respawnGrace);
  });

  it("knocks out, then stands them up where they fell with full health and protection", () => {
    const fight = duel();
    const target = fight.member(2)!;
    target.fighter = { ...target.fighter, hp: 10 };
    fight.throw(1, 0, LV, 1);
    expect(run(fight).map((e) => e.type)).toContain("knockout");
    expect(target.fighter.status).toBe("snowed");
    expect(fight.idle()).toBe(false);
    const later = run(fight, FIGHT.snowedSeconds + 0.5);
    expect(later.find((e) => e.type === "respawn")).toMatchObject({ target: 2 });
    expect(target.fighter).toMatchObject({ status: "up", hp: FIGHT.maxHp });
    expect(target.fighter.grace).toBeGreaterThan(0);
    expect(fight.idle()).toBe(true);
  });

  it("does not hit someone sitting in the snow pile", () => {
    const fight = duel();
    const target = fight.member(2)!;
    target.fighter = { ...target.fighter, status: "snowed", down: 5 };
    fight.throw(1, 0, LV, 1);
    expect(run(fight, 1)).toEqual([]);
  });
});

describe("who can be hit", () => {
  it("a pair the caller refuses (blocked, muted) is never hit: the ball flies on", () => {
    const fight = duel((by, target) => !(by === 1 && target === 2));
    fight.join(3, "campus");
    fight.setPosition(3, at(0, -8));
    fight.member(3)!.fighter = { ...fight.member(3)!.fighter, grace: 0 };
    fight.throw(1, 0, LV, 1);
    const events = run(fight);
    expect(fight.member(2)!.fighter.hp).toBe(FIGHT.maxHp);
    // The ball went through the refused one and hit the next fighter in line.
    expect(events.find((e) => e.type === "hit")).toMatchObject({ target: 3 });
  });

  it("a player who has left (muted or gone) neither hits nor is hit", () => {
    const fight = duel();
    fight.throw(1, 0, LV, 1);
    expect(fight.leave(1)).toBe(true);
    expect(run(fight)).toEqual([]);
    expect(fight.throw(1, 0, LV, 1)).toBe(false);
    expect(fight.leave(1)).toBe(false);
    expect(fight.has(1)).toBe(false);
    fight.leave(2);
    expect(fight.throw(2, 0, LV, 1)).toBe(false);
  });

  it("a player who never joined cannot be hit or throw", () => {
    const fight = duel();
    fight.setPosition(77, at(0, -2.5));
    expect(fight.throw(77, 0, LV, 1)).toBe(false);
    fight.throw(1, 0, LV, 1);
    expect(run(fight).every((e) => e.type !== "hit" || e.target !== 77)).toBe(true);
  });

  it("fighters of another room are not hit", () => {
    const fight = duel(undefined, "library");
    fight.throw(1, 0, LV, 1);
    expect(run(fight)).toEqual([]);
    expect(fight.member(2)!.fighter.hp).toBe(FIGHT.maxHp);
  });
});

describe("throwing", () => {
  it("is refused from the fallen, before the first pose, and past the ball limit", () => {
    const fight = duel();
    fight.join(9, "campus");
    expect(fight.throw(9, 0, LV, 1)).toBe(false);
    for (let i = 0; i < SNOWBALL.maxInFlight; i++) expect(fight.throw(1, 0, LV, 1)).toBe(true);
    expect(fight.throw(1, 0, LV, 1)).toBe(false);
    const me = fight.member(2)!;
    me.fighter = { ...me.fighter, status: "snowed", down: 3 };
    expect(fight.throw(2, 0, LV, 1)).toBe(false);
  });

  it("a ball that reaches the ground is spent and the engine goes idle", () => {
    const fight = duel();
    fight.setPosition(2, at(40, 40));
    fight.throw(1, 0, LV, 0.2);
    run(fight, 6);
    expect(fight.idle()).toBe(true);
  });
});
