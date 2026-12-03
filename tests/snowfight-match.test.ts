/** FEAT-307: invites, arena pick, team assignment, capacity and "no damage outside a match" (pure engine). */
import { describe, expect, it } from "vitest";
import {
  ARENAS, assignTeam, hasRoom, MATCH_CAP, pickArena, pickOpenMatch, type TeamCount,
} from "../src/snowfight/arenas.ts";
import { INVITE, InviteBook, MatchBook } from "../src/snowfight/match.ts";
import { SNOWBALL } from "../src/activities/snowball.ts";
import { FIGHT } from "../src/snowfight/rules.ts";

/** The camera pitch at which a throw leaves level. */
const LV = SNOWBALL.restPitch;

describe("invites", () => {
  it("accepts only an answer from the person invited, once", () => {
    const book = new InviteBook();
    expect(book.ask(1, 2, 10, 0).ok).toBe(true);
    expect(book.answer(3, 1, 1)).toEqual({ ok: false, code: "no-invite" });
    expect(book.answer(2, 9, 1)).toEqual({ ok: false, code: "no-invite" });
    expect(book.answer(2, 1, 1).ok).toBe(true);
    expect(book.answer(2, 1, 2)).toEqual({ ok: false, code: "no-invite" });
  });

  it("refuses self, far away and busy invites", () => {
    const book = new InviteBook();
    expect(book.ask(1, 1, 0, 0)).toEqual({ ok: false, code: "self" });
    expect(book.ask(1, 2, INVITE.rangeM + 1, 0)).toEqual({ ok: false, code: "not-nearby" });
    expect(book.ask(1, 2, 5, 0).ok).toBe(true);
    expect(book.ask(3, 2, 5, 0)).toEqual({ ok: false, code: "busy" });
    expect(book.ask(1, 4, 5, 0)).toEqual({ ok: false, code: "busy" });
  });

  it("times out: a late answer is refused and both are free to be invited again", () => {
    const book = new InviteBook();
    book.ask(1, 2, 5, 0);
    expect(book.answer(2, 1, INVITE.timeoutMs + 1)).toEqual({ ok: false, code: "expired" });
    expect(book.ask(1, 2, 5, INVITE.timeoutMs + 2).ok).toBe(true);
    expect(book.expire(INVITE.timeoutMs * 3)).toHaveLength(1);
    expect(book.pending()).toBe(0);
  });

  it("drops invites when a peer leaves", () => {
    const book = new InviteBook();
    book.ask(1, 2, 5, 0);
    expect(book.drop(2)).toHaveLength(1);
    expect(book.pending()).toBe(0);
  });
});

describe("arenas", () => {
  it("has at least three arenas, far enough apart not to overlap", () => {
    expect(ARENAS.length).toBeGreaterThanOrEqual(3);
    expect(new Set(ARENAS.map((a) => a.id)).size).toBe(ARENAS.length);
    for (const a of ARENAS) {
      for (const b of ARENAS) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius);
      for (const pad of Object.values(a.pads)) expect(Math.hypot(pad.x - a.x, pad.z - a.z)).toBeLessThan(a.radius);
      expect(a.mounds.length).toBeGreaterThan(0);
    }
  });

  it("picks an empty arena and none when every arena has a match", () => {
    expect(pickArena(new Map())?.id).toBe(ARENAS[0]!.id);
    expect(pickArena(new Map([[ARENAS[0]!.id, 2]]))?.id).toBe(ARENAS[1]!.id);
    expect(pickArena(new Map(ARENAS.map((a) => [a.id, 2])))).toBeNull();
  });

  it("sends a joiner to the open match with the fewest fighters, never to an empty or full one", () => {
    const counts = new Map<string, TeamCount>([
      ["centre", { A: 4, B: 4 }],
      ["west", { A: 3, B: 2 }],
      ["north", { A: 1, B: 1 }],
      ["east", { A: 0, B: 0 }],
    ]);
    expect(pickOpenMatch(counts)).toBe("north");
    expect(pickOpenMatch(new Map([["centre", { A: 4, B: 4 }]]))).toBeNull();
    expect(pickOpenMatch(new Map())).toBeNull();
  });
});

describe("team assignment", () => {
  it("fills the smaller side, alternates when even and refuses at the soft cap", () => {
    expect(assignTeam({ A: 1, B: 1 }, "B")).toBe("A");
    expect(assignTeam({ A: 1, B: 1 }, "A")).toBe("B");
    expect(assignTeam({ A: 2, B: 1 })).toBe("B");
    expect(assignTeam({ A: 1, B: 3 })).toBe("A");
    expect(assignTeam({ A: MATCH_CAP.perTeam, B: 2 })).toBe("B");
    expect(assignTeam({ A: 4, B: 4 })).toBeNull();
    expect(hasRoom({ A: 4, B: 3 })).toBe(true);
  });
});

/** A feet position on flat ground at y 10, and a clear look direction (yaw 0 = north = -z). */
const at = (x: number, z: number) => ({ x, y: 10, z });

function twoOnTwo() {
  const book = new MatchBook();
  const opened = book.open(1, 2);
  if (!opened.ok) throw new Error("no arena");
  return { book, match: opened.match };
}

describe("matches", () => {
  it("puts the challenger on A and the accepter on B, on their own pads, in one arena", () => {
    const { book, match } = twoOnTwo();
    expect(book.member(1)!.team).toBe("A");
    expect(book.member(2)!.team).toBe("B");
    expect(match.arena.id).toBe(ARENAS[0]!.id);
    expect(book.matchOf(1)).toBe(book.matchOf(2));
  });

  it("lands joiners on an existing team and refuses once full, pointing at other open arenas", () => {
    const { book } = twoOnTwo();
    const third = book.join(3);
    expect(third.ok && third.placed.team).toBe("A");
    const fourth = book.join(4);
    expect(fourth.ok && fourth.placed.team).toBe("B");
    for (let id = 5; id <= 8; id++) expect(book.join(id).ok).toBe(true);
    const counts = book.count(book.matchOf(1)!);
    expect(counts).toEqual({ A: 4, B: 4 });
    const refused = book.join(9, ARENAS[0]!.id);
    expect(refused).toMatchObject({ ok: false, code: "match-full" });
    const second = book.open(10, 11);
    expect(second.ok && second.match.arena.id).toBe(ARENAS[1]!.id);
    expect(book.join(9, ARENAS[0]!.id)).toMatchObject({ ok: false, code: "match-full", open: [ARENAS[1]!.id] });
    expect(book.join(9, "nowhere")).toMatchObject({ ok: false, code: "no-match" });
    expect(book.join(1)).toMatchObject({ ok: false, code: "in-match" });
  });

  it("opens one match per arena and refuses a new pair when every arena is taken", () => {
    const book = new MatchBook();
    for (let i = 0; i < ARENAS.length; i++) expect(book.open(i * 2 + 1, i * 2 + 2).ok).toBe(true);
    expect(book.open(100, 101)).toEqual({ ok: false, code: "arenas-full" });
    expect(book.live()).toBe(ARENAS.length);
    book.leave(1);
    book.leave(2);
    expect(book.open(100, 101).ok).toBe(true);
  });

  it("ends with its last member and frees the arena", () => {
    const { book } = twoOnTwo();
    expect(book.leave(1)).toMatchObject({ ended: false });
    expect(book.leave(2)).toMatchObject({ ended: true });
    expect(book.matchOf(2)).toBeUndefined();
    expect(book.live()).toBe(0);
    expect(book.leave(2)).toBeNull();
  });
});

describe("damage only inside a match", () => {
  /** Thrower A at the south pad facing north, target B on the north pad: a straight line along -z. */
  function duel() {
    const { book, match } = twoOnTwo();
    const a = match.arena.pads.A;
    book.setPosition(1, at(a.x, a.z));
    // Clear the start protection so the first ball counts.
    for (const m of match.members.values()) m.fighter = { ...m.fighter, grace: 0 };
    return { book, match, a, b: match.arena.pads.B };
  }

  it("hits the other team and not the thrower's own side", () => {
    const { book, match, b } = duel();
    book.setPosition(2, at(b.x, b.z + 6)); // 5 m ahead of A... in front of the far mounds? the line runs at x = centre
    const start = book.member(2)!.fighter.hp;
    expect(book.throw(1, 0, LV, 1)).toBe(true);
    const events = [];
    for (let i = 0; i < 40; i++) events.push(...book.step(0.05));
    expect(events.some((e) => e.event.type === "hit" && e.event.target === 2 && e.event.by === 1)).toBe(true);
    expect(book.member(2)!.fighter.hp).toBeLessThan(start);
    // A teammate standing in the line is passed through.
    const third = book.join(3);
    expect(third.ok && third.placed.team).toBe("A");
    book.setPosition(3, at(match.arena.pads.A.x, match.arena.pads.A.z - 3));
    const friend = book.member(3)!;
    friend.fighter = { ...friend.fighter, grace: 0 };
    book.throw(1, 0, LV, 1);
    for (let i = 0; i < 40; i++) book.step(0.05);
    expect(friend.fighter.hp).toBe(100);
  });

  it("a throw by someone who is not in a match does nothing", () => {
    const { book, match, b } = duel();
    book.setPosition(2, at(b.x, b.z + 6));
    expect(book.throw(99, 0, LV, 1)).toBe(false);
    book.setPosition(99, at(0, 0));
    expect(book.throw(99, 0, LV, 1)).toBe(false);
    for (let i = 0; i < 40; i++) expect(book.step(0.05)).toEqual([]);
    expect(book.member(2)!.fighter.hp).toBe(100);
    expect(match.balls).toHaveLength(0);
  });

  it("a free-roam player standing in a match ball's path is not a member and takes nothing", () => {
    const { book, b } = duel();
    book.setPosition(2, at(b.x + 12, b.z)); // B stays out of the line
    book.setPosition(77, at(b.x, b.z + 6)); // a free-roam guest right in the line
    expect(book.throw(1, 0, LV, 1)).toBe(true);
    const events = [];
    for (let i = 0; i < 40; i++) events.push(...book.step(0.05));
    expect(events).toEqual([]);
    expect(book.member(77)).toBeUndefined();
  });

  it("two matches do not hit each other's members", () => {
    const book = new MatchBook();
    const first = book.open(1, 2);
    const second = book.open(3, 4);
    if (!first.ok || !second.ok) throw new Error("no arena");
    for (const m of [...first.match.members.values(), ...second.match.members.values()]) m.fighter = { ...m.fighter, grace: 0 };
    const a = first.match.arena.pads.A;
    book.setPosition(1, at(a.x, a.z));
    book.setPosition(2, at(first.match.arena.x + 12, first.match.arena.z));
    // A member of the other match stands exactly in the line of fire.
    book.setPosition(4, at(a.x, a.z - 8));
    book.setPosition(3, at(second.match.arena.x, second.match.arena.z));
    book.throw(1, 0, LV, 1);
    for (let i = 0; i < 40; i++) book.step(0.05);
    expect(book.member(4)!.fighter.hp).toBe(100);
  });

  it("mounds stop a ball, protection absorbs it, a knockout gets up protected at the pad", () => {
    const { book, match, a, b } = duel();
    // The middle wall has mounds at x±2.2: put the target behind one.
    const wall = match.arena.mounds.find((m) => m.x > match.arena.x && m.z === match.arena.z)!;
    book.setPosition(1, at(wall.x, match.arena.z + 8));
    book.setPosition(2, at(wall.x, match.arena.z - 5));
    book.throw(1, 0, LV, 1);
    for (let i = 0; i < 40; i++) book.step(0.05);
    expect(book.member(2)!.fighter.hp).toBe(100);

    // Open line, protection on: nothing lost.
    book.setPosition(1, at(a.x, a.z));
    book.setPosition(2, at(b.x, b.z + 6));
    const target = book.member(2)!;
    target.fighter = { ...target.fighter, grace: 2 };
    book.throw(1, 0, LV, 1);
    for (let i = 0; i < 40; i++) book.step(0.05);
    expect(target.fighter.hp).toBe(100);

    // Snow them under, then they get up on their own pad with protection.
    target.fighter = { ...target.fighter, grace: 0, hp: 10 };
    const events = [];
    book.throw(1, 0, LV, 1);
    for (let i = 0; i < 40; i++) events.push(...book.step(0.05));
    expect(events.map((e) => e.event.type)).toContain("knockout");
    expect(target.fighter.status).toBe("snowed");
    const later = [];
    for (let i = 0; i < Math.ceil((FIGHT.snowedSeconds + 0.5) / 0.05); i++) later.push(...book.step(0.05));
    const respawn = later.find((e) => e.event.type === "respawn")?.event;
    expect(respawn).toBeTruthy();
    expect(target.fighter.status).toBe("up");
    expect(target.fighter.hp).toBe(FIGHT.maxHp);
    expect(target.fighter.grace).toBeGreaterThan(0);
  });

  it("refuses a throw from the fallen and from far outside the arena", () => {
    const { book, match } = duel();
    const me = book.member(1)!;
    me.fighter = { ...me.fighter, status: "snowed", down: 3 };
    expect(book.throw(1, 0, LV, 1)).toBe(false);
    me.fighter = { ...me.fighter, status: "up" };
    book.setPosition(1, at(match.arena.x + 200, match.arena.z));
    expect(book.throw(1, 0, LV, 1)).toBe(false);
  });
});
