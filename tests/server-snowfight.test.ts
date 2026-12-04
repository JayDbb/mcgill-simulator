/**
 * FEAT-307: online snow fights over real sockets. A fight starts only from an accepted invite, happens in a
 * Lower Field arena, takes joiners onto an existing team, and nothing outside a match can hurt or be hurt.
 * Behind SERVER_SNOWFIGHT_ENABLED=true (on by default since the owner decided so; set it to "false" to turn it off).
 */
import { once } from "node:events";
import { afterEach, describe, expect, it } from "vitest";
import { clientControl } from "../server/validate.ts";
import { loadConfig } from "../server/config.ts";
import { ARENAS, arenaById } from "../src/snowfight/arenas.ts";
import { FIGHT } from "../src/snowfight/rules.ts";
import { MAX_WS_MESSAGE_BYTES, type ServerControl } from "../src/net/protocol.ts";
import { ORIGIN, pose, startServer, TestSocket, type Client, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

type Start = Extract<ServerControl, { t: "fightstart" }>;
const ON = { SERVER_SNOWFIGHT_ENABLED: "true" };
const of = <T extends ServerControl["t"]>(messages: ServerControl[], t: T): Extract<ServerControl, { t: T }>[] =>
  messages.filter((m): m is Extract<ServerControl, { t: T }> => m.t === t);

async function start(env: Record<string, string> = ON, matchCap?: { total: number; perTeam: number }): Promise<TestServer> {
  return (server = await startServer(env, matchCap ? { matchCap } : {}));
}

/** An account on the campus at (x, z). */
async function player(s: TestServer, x: number, z: number): Promise<{ client: Client; sock: TestSocket }> {
  const client = await s.present();
  const sock = await s.join(client);
  sock.ws.send(pose(x, z));
  await sock.sync();
  return { client, sock };
}

/** A guest (no account) on the campus at (x, z). */
async function guest(s: TestServer, x: number, z: number): Promise<TestSocket> {
  const sock = await s.socket({ Origin: ORIGIN });
  sock.sendJson({ t: "hello", v: 1, token: "", room: "campus" });
  const welcome = await sock.next();
  if (welcome.t !== "welcome") throw new Error("guest not welcomed");
  sock.welcome = welcome;
  sock.ws.send(pose(x, z));
  await sock.sync();
  return sock;
}

/** Everyone queued so far, after the server has handled what each already sent. */
async function drain(...socks: TestSocket[]): Promise<ServerControl[][]> {
  return Promise.all(socks.map((s) => s.sync()));
}

/** `challenger` asks `target`, who accepts: returns both fightstart messages. */
async function fight(challenger: TestSocket, target: TestSocket): Promise<[Start, Start]> {
  challenger.sendJson({ t: "fightask", to: target.welcome.id });
  const [, asked] = await drain(challenger, target);
  expect(of(asked!, "fightask")[0]).toMatchObject({ from: challenger.welcome.id });
  target.sendJson({ t: "fightyes", from: challenger.welcome.id });
  const [a, b] = await drain(challenger, target);
  return [of(a!, "fightstart")[0]!, of(b!, "fightstart")[0]!];
}

describe("flag off", () => {
  it("is off with SERVER_SNOWFIGHT_ENABLED=false: every fight message is ignored without an error and nothing is advertised", async () => {
    expect(loadConfig({}).snowFightEnabled).toBe(true);
    expect(loadConfig({ SERVER_SNOWFIGHT_ENABLED: "false" }).snowFightEnabled).toBe(false);
    const s = await start({ SERVER_SNOWFIGHT_ENABLED: "false" });
    const a = await player(s, 0, 0);
    const b = await player(s, 2, 0);
    expect(a.sock.welcome.caps).not.toContain("match");
    await drain(a.sock, b.sock);
    a.sock.sendJson({ t: "fightask", to: b.sock.welcome.id });
    a.sock.sendJson({ t: "fightjoin" });
    a.sock.sendJson({ t: "throw", x: 0, y: 10, z: 0, yaw: 0, pitch: 0.25, p: 1 });
    expect(await a.sock.sync()).toEqual([]);
    expect(await b.sock.sync()).toEqual([]);
  });
});

describe("invite, accept, refuse, timeout", () => {
  it("accept puts both in the same arena on opposite teams, on their pads; a bystander hears nothing", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    const c = await player(s, 8, 0);
    expect(a.sock.welcome.caps).toContain("match");
    const [sa, sb] = await fight(a.sock, b.sock);
    expect(sa.arena).toBe(sb.arena);
    expect([sa.team, sb.team].sort()).toEqual(["A", "B"]);
    expect(sa.team).toBe("A");
    const arena = arenaById(sa.arena)!;
    expect({ x: sa.x, z: sa.z }).toEqual({ x: arena.pads.A.x, z: arena.pads.A.z });
    expect({ x: sb.x, z: sb.z }).toEqual({ x: arena.pads.B.x, z: arena.pads.B.z });
    expect(sa.roster).toEqual(expect.arrayContaining([{ id: a.sock.welcome.id, team: "A" }, { id: b.sock.welcome.id, team: "B" }]));
    expect(await c.sock.sync()).toEqual([]);
  });

  it("a refusal tells the inviter and leaves both free; the same pair can try again", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    a.sock.sendJson({ t: "fightask", to: b.sock.welcome.id });
    await drain(a.sock, b.sock);
    b.sock.sendJson({ t: "fightno", from: a.sock.welcome.id });
    const [gotA, gotB] = await drain(a.sock, b.sock);
    expect(of(gotA!, "fightnote")).toEqual([{ t: "fightnote", code: "refused" }]);
    expect(of(gotB!, "fightstart")).toEqual([]);
    // Free again: a fresh invite works, and a late "yes" to the spent one does not start anything.
    b.sock.sendJson({ t: "fightyes", from: a.sock.welcome.id });
    expect(of((await drain(b.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "unavailable" });
    const [sa] = await fight(a.sock, b.sock);
    expect(sa.arena).toBe(ARENAS[0]!.id);
  });

  it("an unanswered invite times out: the late yes starts nothing", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    a.sock.sendJson({ t: "fightask", to: b.sock.welcome.id });
    await drain(a.sock, b.sock);
    s.clock.now += 21_000;
    b.sock.sendJson({ t: "fightyes", from: a.sock.welcome.id });
    const [gotA, gotB] = await drain(a.sock, b.sock);
    expect(of(gotB!, "fightnote")[0]).toMatchObject({ code: "timeout" });
    expect([...of(gotA!, "fightstart"), ...of(gotB!, "fightstart")]).toEqual([]);
  });

  it("refuses an invite to someone far away, to a blocked player and to oneself", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const far = await player(s, 400, 400);
    const b = await player(s, 5, 0);
    a.sock.sendJson({ t: "fightask", to: far.sock.welcome.id });
    expect(of((await drain(a.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "not-nearby" });
    a.sock.sendJson({ t: "fightask", to: a.sock.welcome.id });
    expect(of((await drain(a.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "unavailable" });
    await s.request("PUT", `/api/me/blocks/${b.client.user.publicId}`, { token: a.client.token });
    await drain(a.sock, b.sock);
    a.sock.sendJson({ t: "fightask", to: b.sock.welcome.id });
    expect(of((await drain(a.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "unavailable" });
    b.sock.sendJson({ t: "fightask", to: a.sock.welcome.id });
    expect(of((await drain(b.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "unavailable" });
    expect(of(await far.sock.sync(), "fightask")).toEqual([]);
  });

  it("mute-all-fights: no invites either way, and a running match is left", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    const c = await player(s, 7, 0);
    b.sock.sendJson({ t: "fightmute", on: true });
    await b.sock.sync();
    a.sock.sendJson({ t: "fightask", to: b.sock.welcome.id });
    expect(of((await drain(a.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "unavailable" });
    expect(of(await b.sock.sync(), "fightask")).toEqual([]);
    b.sock.sendJson({ t: "fightask", to: a.sock.welcome.id });
    expect(of((await drain(b.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "muted" });
    await fight(a.sock, c.sock);
    c.sock.sendJson({ t: "fightmute", on: true });
    const [gotA, gotC] = await drain(a.sock, c.sock);
    expect(of(gotC!, "fightend")).toHaveLength(1);
    expect(of(gotA!, "fightleft")).toEqual([{ t: "fightleft", id: c.sock.welcome.id }]);
  });
});

describe("one match, joiners, capacity", () => {
  it("a third socket joins an existing team on its pad; the others hear about it", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    const c = await player(s, 300, 300);
    const [sa] = await fight(a.sock, b.sock);
    c.sock.sendJson({ t: "fightjoin" });
    const [gotA, gotB, gotC] = await drain(a.sock, b.sock, c.sock);
    const joined = of(gotC!, "fightstart")[0]!;
    expect(joined.arena).toBe(sa.arena);
    expect(["A", "B"]).toContain(joined.team);
    expect(joined.roster).toHaveLength(3);
    const pad = arenaById(joined.arena)!.pads[joined.team];
    expect({ x: joined.x, z: joined.z }).toEqual({ x: pad.x, z: pad.z });
    const told = { t: "fightteam", id: c.sock.welcome.id, team: joined.team };
    expect(of(gotA!, "fightteam")).toEqual([told]);
    expect(of(gotB!, "fightteam")).toEqual([told]);
  });

  it("a join with no open match, or into a match that does not exist, is refused clearly", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    a.sock.sendJson({ t: "fightjoin" });
    expect(of((await drain(a.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "no-open-match" });
    a.sock.sendJson({ t: "fightjoin", arena: "nowhere" });
    expect(of((await drain(a.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "no-match" });
  });

  it("a second pair opens another arena while the first match is live", async () => {
    const s = await start();
    const [a, b, c, d] = [await player(s, 0, 0), await player(s, 4, 0), await player(s, 100, 0), await player(s, 104, 0)];
    const [first] = await fight(a.sock, b.sock);
    const [second, secondB] = await fight(c.sock, d.sock);
    expect(first.arena).not.toBe(second.arena);
    expect(secondB.arena).toBe(second.arena);
    // Joiners with no arena named go to the open match with the fewest fighters (a tie keeps the first).
    const e = await player(s, 200, 0);
    e.sock.sendJson({ t: "fightjoin", arena: second.arena });
    expect(of((await drain(e.sock))[0]!, "fightstart")[0]!.arena).toBe(second.arena);
  });

  it("refuses a joiner clearly once the soft cap is reached and points at another open arena", async () => {
    // The server allows 8 connections per address, so a nine-person match cannot be built from one test
    // machine: the cap is lowered here (the real 8 and 4 are checked in tests/snowfight-match.test.ts).
    const s = await start(ON, { total: 4, perTeam: 2 });
    const people: TestSocket[] = [];
    for (let i = 0; i < 8; i++) people.push(await guest(s, i * 2, 0));
    const [first] = await fight(people[0]!, people[1]!);
    for (const i of [2, 3]) {
      people[i]!.sendJson({ t: "fightjoin", arena: first.arena });
      expect(of((await drain(people[i]!))[0]!, "fightstart")).toHaveLength(1);
    }
    const [second] = await fight(people[4]!, people[5]!);
    people[6]!.sendJson({ t: "fightjoin", arena: first.arena });
    const refused = of((await drain(people[6]!))[0]!, "fightnote")[0]!;
    expect(refused.code).toBe("match-full");
    expect(refused.open).toEqual([second.arena]);
    // With no arena named, the open one is chosen for them.
    people[6]!.sendJson({ t: "fightjoin" });
    expect(of((await drain(people[6]!))[0]!, "fightstart")[0]!.arena).toBe(second.arena);
    // The second match is 3 of 4 now; the last joiner fills it.
    people[7]!.sendJson({ t: "fightjoin" });
    expect(of((await drain(people[7]!))[0]!, "fightstart")[0]!.arena).toBe(second.arena);
  });

  it("leaving ends your fight: the others hear, the arena is free when the last one goes", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    const [first] = await fight(a.sock, b.sock);
    b.sock.sendJson({ t: "fightleave" });
    const [gotA, gotB] = await drain(a.sock, b.sock);
    expect(of(gotB!, "fightend")).toHaveLength(1);
    expect(of(gotA!, "fightleft")).toEqual([{ t: "fightleft", id: b.sock.welcome.id }]);
    // Disconnecting counts as leaving: the arena opens up for a new pair.
    a.sock.ws.terminate();
    await once(a.sock.ws, "close");
    const c = await player(s, 0, 0);
    const d = await player(s, 5, 0);
    const [again] = await fight(c.sock, d.sock);
    expect(again.arena).toBe(first.arena);
    b.sock.sendJson({ t: "fightleave" });
    expect(of((await drain(b.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "not-in-match" });
  });

  it("a block raised mid-match sends the later joiner home", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    const c = await player(s, 7, 0);
    await fight(a.sock, b.sock);
    c.sock.sendJson({ t: "fightjoin" });
    await drain(a.sock, b.sock, c.sock);
    await s.request("PUT", `/api/me/blocks/${c.client.user.publicId}`, { token: a.client.token });
    const [gotA, , gotC] = await drain(a.sock, b.sock, c.sock);
    expect(of(gotC!, "fightend")).toHaveLength(1);
    expect(of(gotA!, "fightleft")).toEqual([{ t: "fightleft", id: c.sock.welcome.id }]);
  });

  it("will not put someone into a match with a player they blocked", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    const c = await player(s, 7, 0);
    await fight(a.sock, b.sock);
    await s.request("PUT", `/api/me/blocks/${a.client.user.publicId}`, { token: c.client.token });
    await drain(a.sock, b.sock, c.sock);
    c.sock.sendJson({ t: "fightjoin", arena: ARENAS[0]!.id });
    expect(of((await drain(c.sock))[0]!, "fightnote")[0]).toMatchObject({ code: "unavailable" });
  });
});

describe("hits only inside a match", () => {
  it("a throw hits the other team (after the start protection) and never a free-roam guest", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    const [sa, sb] = await fight(a.sock, b.sock);
    // A bystander and a guest stand exactly on the line of fire between the pads, off in free roam.
    const arena = arenaById(sa.arena)!;
    const bystander = await guest(s, arena.pads.B.x, arena.pads.B.z + 8);
    a.sock.ws.send(pose(sa.x, sa.z));
    b.sock.ws.send(pose(sb.x, sb.z));
    await drain(a.sock, b.sock, bystander);
    const ball = { t: "throw", x: sa.x, y: 10, z: sa.z, yaw: 0, pitch: 0.25, p: 1 };
    // Protected at the start: the first ball changes nothing for B.
    a.sock.sendJson(ball);
    await new Promise((r) => setTimeout(r, 1200));
    expect(of(await b.sock.sync(), "hit")).toEqual([]);
    // After the protection has run out, a ball lands on B and is told to A and B only.
    await new Promise((r) => setTimeout(r, (FIGHT.respawnGrace - 1.2) * 1000 + 200));
    a.sock.sendJson(ball);
    await new Promise((r) => setTimeout(r, 1200));
    const [gotA, gotB, gotGuest] = await drain(a.sock, b.sock, bystander);
    const hit = of(gotB!, "hit")[0]!;
    expect(hit).toMatchObject({ by: a.sock.welcome.id, target: b.sock.welcome.id });
    expect(hit.hp).toBeLessThan(100);
    expect(of(gotA!, "hit")).toHaveLength(1);
    expect(of(gotB!, "throw")).toHaveLength(1);
    // The guest in the line of fire saw and took nothing.
    expect([...of(gotGuest!, "hit"), ...of(gotGuest!, "throw"), ...of(gotGuest!, "knockout")]).toEqual([]);
  }, 15_000);

  it("a free-roam throw is dropped: nobody in a match sees it and nobody is hurt", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    const roamer = await guest(s, 100, 100);
    await fight(a.sock, b.sock);
    roamer.sendJson({ t: "throw", x: 100, y: 10, z: 100, yaw: 0, pitch: 0.25, p: 1 });
    expect(await roamer.sync()).toEqual([]);
    const [gotA, gotB] = await drain(a.sock, b.sock);
    expect([...of(gotA!, "throw"), ...of(gotB!, "throw"), ...of(gotA!, "hit"), ...of(gotB!, "hit")]).toEqual([]);
  });

  it("two concurrent matches keep their balls to themselves", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 4, 0);
    const c = await player(s, 100, 0);
    const d = await player(s, 104, 0);
    const [sa] = await fight(a.sock, b.sock);
    await fight(c.sock, d.sock);
    a.sock.ws.send(pose(sa.x, sa.z));
    await drain(a.sock);
    a.sock.sendJson({ t: "throw", x: sa.x, y: 10, z: sa.z, yaw: 0, pitch: 0.25, p: 1 });
    const [, gotB, gotC, gotD] = await drain(a.sock, b.sock, c.sock, d.sock);
    expect(of(gotB!, "throw")).toHaveLength(1);
    expect([...of(gotC!, "throw"), ...of(gotD!, "throw")]).toEqual([]);
  });
});

describe("snow fight validation", () => {
  it("accepts the fight messages and rejects malformed ones, under the message limit", () => {
    expect(clientControl('{"t":"fightask","to":3}')).toEqual({ t: "fightask", to: 3 });
    expect(clientControl('{"t":"fightyes","from":3}')).toEqual({ t: "fightyes", from: 3 });
    expect(clientControl('{"t":"fightno","from":3}')).toEqual({ t: "fightno", from: 3 });
    expect(clientControl('{"t":"fightjoin"}')).toEqual({ t: "fightjoin" });
    expect(clientControl('{"t":"fightjoin","arena":"west"}')).toEqual({ t: "fightjoin", arena: "west" });
    expect(clientControl('{"t":"fightleave"}')).toEqual({ t: "fightleave" });
    expect(clientControl('{"t":"fightmute","on":true}')).toEqual({ t: "fightmute", on: true });
    const ball = { t: "throw", x: 0, y: 10, z: 0, yaw: 1.2, pitch: 0.1, p: 0.8 };
    expect(clientControl(JSON.stringify(ball))).toMatchObject({ t: "throw", p: 0.8 });
    expect(JSON.stringify(ball).length).toBeLessThan(MAX_WS_MESSAGE_BYTES / 4);
    for (const bad of [
      '{"t":"fightask","to":"3"}',
      '{"t":"fightask","to":0}',
      '{"t":"fightask","to":3,"x":1}',
      '{"t":"fightyes"}',
      '{"t":"fightjoin","arena":"../etc"}',
      '{"t":"fightjoin","arena":5}',
      '{"t":"fightleave","x":1}',
      '{"t":"fightmute","on":"yes"}',
      JSON.stringify({ ...ball, p: 2 }),
      JSON.stringify({ ...ball, x: null }),
      JSON.stringify({ ...ball, extra: 1 }),
    ]) {
      expect(() => clientControl(bad)).toThrow();
    }
  });
});

