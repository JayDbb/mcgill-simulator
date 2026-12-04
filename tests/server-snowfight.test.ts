/**
 * FEAT-307: online snow fights over real sockets. No invite, no arena: every player who has not muted fights
 * is a fighter, and a ball thrown at another fighter of the room lowers their health. Blocked pairs and muted
 * players are never hit. Behind SERVER_SNOWFIGHT_ENABLED (on by default; "false" turns it all off).
 */
import { once } from "node:events";
import { afterEach, describe, expect, it } from "vitest";
import { clientControl } from "../server/validate.ts";
import { loadConfig } from "../server/config.ts";
import { SNOWBALL } from "../src/activities/snowball.ts";
import { FIGHT } from "../src/snowfight/rules.ts";
import { MAX_WS_MESSAGE_BYTES, type ServerControl } from "../src/net/protocol.ts";
import { pose, startServer, TestSocket, type Client, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

const ON = { SERVER_SNOWFIGHT_ENABLED: "true" };
const of = <T extends ServerControl["t"]>(messages: ServerControl[], t: T): Extract<ServerControl, { t: T }>[] =>
  messages.filter((m): m is Extract<ServerControl, { t: T }> => m.t === t);
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const BALL = { t: "throw", x: 0, y: 10, z: 0, yaw: 0, pitch: SNOWBALL.restPitch, p: 1 };
/** Longer than the start protection a new fighter has. */
const PROTECTED_MS = FIGHT.respawnGrace * 1000 + 300;

async function start(env: Record<string, string> = ON): Promise<TestServer> {
  return (server = await startServer(env));
}

/** An account on the campus at (x, z), with fights on (what the client says after every welcome). */
async function player(s: TestServer, x: number, z: number, fights = true): Promise<{ client: Client; sock: TestSocket }> {
  const client = await s.present();
  const sock = await s.join(client);
  if (fights) sock.sendJson({ t: "fightmute", on: false });
  sock.ws.send(pose(x, z));
  await sock.sync();
  return { client, sock };
}

/** Everyone queued so far, after the server has handled what each already sent. */
async function drain(...socks: TestSocket[]): Promise<ServerControl[][]> {
  return Promise.all(socks.map((s) => s.sync()));
}

/** A throws one ball north from (0, 0); B stands 5 m ahead. Returns what everyone heard a moment later. */
async function throwAndWatch(thrower: TestSocket, ...watchers: TestSocket[]): Promise<ServerControl[][]> {
  thrower.sendJson(BALL);
  await wait(1200);
  return drain(thrower, ...watchers);
}

describe("flag off", () => {
  it("is off with SERVER_SNOWFIGHT_ENABLED=false: every fight message is ignored without an error and nothing is advertised", async () => {
    expect(loadConfig({}).snowFightEnabled).toBe(true);
    expect(loadConfig({ SERVER_SNOWFIGHT_ENABLED: "false" }).snowFightEnabled).toBe(false);
    const s = await start({ SERVER_SNOWFIGHT_ENABLED: "false" });
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    expect(a.sock.welcome.caps).not.toContain("match");
    await drain(a.sock, b.sock);
    a.sock.sendJson({ t: "fightmute", on: false });
    a.sock.sendJson(BALL);
    expect(await a.sock.sync()).toEqual([]);
    await wait(PROTECTED_MS);
    a.sock.sendJson(BALL);
    await wait(800);
    expect(await a.sock.sync()).toEqual([]);
    expect(await b.sock.sync()).toEqual([]);
  }, 15_000);
});

describe("a ball thrown at another player, no invite", () => {
  it("lowers their health: the server tells the thrower and the target, and the ball is relayed", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    expect(a.sock.welcome.caps).toContain("match");
    await wait(PROTECTED_MS);
    const [gotA, gotB] = await throwAndWatch(a.sock, b.sock);
    const hit = of(gotB!, "hit")[0]!;
    expect(hit).toMatchObject({ by: a.sock.welcome.id, target: b.sock.welcome.id });
    expect(hit.hp).toBeLessThan(100);
    expect(of(gotA!, "hit")).toEqual([hit]);
    expect(of(gotB!, "throw")).toHaveLength(1);
  }, 15_000);

  it("is absorbed by the start protection of someone who just joined", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    const [, gotB] = await throwAndWatch(a.sock, b.sock);
    expect(of(gotB!, "hit")).toEqual([]);
  });

  it("a player who has not said fightmute off (an old client) is not a fighter: cannot hit and is not hit", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const old = await player(s, 0, -5, false);
    const thrower = await player(s, 0, 0, false);
    await wait(PROTECTED_MS);
    await drain(a.sock, old.sock, thrower.sock);
    const [gotA, gotOld] = await throwAndWatch(a.sock, old.sock);
    expect([...of(gotA!, "hit"), ...of(gotOld!, "hit")]).toEqual([]);
    thrower.sock.sendJson(BALL);
    const [gotThrower, gotA2] = await drain(thrower.sock, a.sock);
    expect([...gotThrower!, ...gotA2!]).toEqual([]);
  }, 15_000);

  it("never hurts a player who muted all fights, and a muted player's throw is dropped", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    await wait(PROTECTED_MS);
    b.sock.sendJson({ t: "fightmute", on: true });
    await drain(a.sock, b.sock);
    const [gotA, gotB] = await throwAndWatch(a.sock, b.sock);
    expect([...of(gotA!, "hit"), ...of(gotB!, "hit"), ...of(gotB!, "throw")]).toEqual([]);
    b.sock.sendJson({ ...BALL, z: -5 });
    expect(await drain(a.sock, b.sock)).toEqual([[], []]);
    // Allowing fights again joins them back (with a fresh start protection).
    b.sock.sendJson({ t: "fightmute", on: false });
    await wait(PROTECTED_MS);
    const [, gotB2] = await throwAndWatch(a.sock, b.sock);
    expect(of(gotB2!, "hit")).toHaveLength(1);
  }, 20_000);

  it("never hurts a player who blocked the thrower (or was blocked by them): no ball, no hit", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    const c = await player(s, 0, -9);
    await wait(PROTECTED_MS);
    await s.request("PUT", `/api/me/blocks/${a.client.user.publicId}`, { token: b.client.token });
    await drain(a.sock, b.sock, c.sock);
    const [gotA, gotB, gotC] = await throwAndWatch(a.sock, b.sock, c.sock);
    expect([...of(gotB!, "hit"), ...of(gotB!, "throw")]).toEqual([]);
    // The ball flew through the blocked player and landed on the next one in line.
    expect(of(gotC!, "hit")[0]).toMatchObject({ target: c.sock.welcome.id });
    expect(of(gotA!, "hit")).toHaveLength(1);
    // The block works both ways: B throwing at A hits nobody.
    b.sock.sendJson({ ...BALL, z: -5, yaw: Math.PI });
    await wait(1200);
    const [afterA, afterB] = await drain(a.sock, b.sock);
    expect([...of(afterA!, "hit"), ...of(afterB!, "hit")]).toEqual([]);
  }, 20_000);

  it("leaves a guest in another room alone", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const client = await s.present();
    const other = await s.join(client, "library");
    other.sendJson({ t: "fightmute", on: false });
    other.ws.send(pose(0, -5));
    await other.sync();
    await wait(PROTECTED_MS);
    const [, gotOther] = await throwAndWatch(a.sock, other);
    expect([...of(gotOther!, "hit"), ...of(gotOther!, "throw")]).toEqual([]);
  }, 15_000);

  it("is free-for-all: the target throws back and hits too", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    await wait(PROTECTED_MS);
    b.sock.sendJson({ ...BALL, z: -5, yaw: Math.PI });
    await wait(1200);
    const [gotA] = await drain(a.sock, b.sock);
    expect(of(gotA!, "hit")[0]).toMatchObject({ by: b.sock.welcome.id, target: a.sock.welcome.id });
  }, 15_000);

  it("knocks out and stands the target up where they fell, announcing it to the room", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    const watcher = await player(s, 30, 30);
    await wait(PROTECTED_MS);
    // The rate limits run on the test clock: move it on with each real wait, so a ball every 800 ms stays under them.
    for (let i = 0; i < 10; i++) {
      s.clock.now += 800;
      a.sock.sendJson(BALL);
      await wait(800);
    }
    const knocked = (await drain(b.sock, a.sock, watcher.sock)).flat();
    expect(of(knocked, "knockout")[0]).toMatchObject({ target: b.sock.welcome.id });
    await wait(FIGHT.snowedSeconds * 1000 + 600);
    // The target may already have stood up during the throws.
    const later = [...knocked, ...(await drain(b.sock, watcher.sock)).flat()];
    expect(of(later, "respawn")[0]).toMatchObject({ target: b.sock.welcome.id });
    expect(of(later, "respawn")[0]).not.toHaveProperty("x");
  }, 30_000);

  it("a throw that does not start where the server saw the thrower is dropped", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    await wait(PROTECTED_MS);
    await drain(a.sock, b.sock);
    a.sock.sendJson({ ...BALL, x: 50 });
    await wait(800);
    expect(await drain(a.sock, b.sock)).toEqual([[], []]);
  }, 15_000);

  it("disconnecting counts as leaving: the balls in flight go with the player", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 0, -5);
    await wait(PROTECTED_MS);
    a.sock.sendJson(BALL);
    await a.sock.sync();
    a.sock.ws.terminate();
    await once(a.sock.ws, "close");
    await wait(800);
    expect(of(await b.sock.sync(), "hit").length).toBeLessThanOrEqual(1);
  }, 15_000);
});

describe("old invite messages", () => {
  it("are ignored without an error, so a cached client is never struck", async () => {
    const s = await start();
    const a = await player(s, 0, 0);
    const b = await player(s, 5, 0);
    await drain(a.sock, b.sock);
    for (const old of [{ t: "fightask", to: b.sock.welcome.id }, { t: "fightyes", from: b.sock.welcome.id }, { t: "fightno", from: 2 }, { t: "fightjoin" }, { t: "fightleave" }]) {
      a.sock.sendJson(old);
    }
    expect(await drain(a.sock, b.sock)).toEqual([[], []]);
  });
});

describe("snow fight validation", () => {
  it("accepts the fight messages and rejects malformed ones, under the message limit", () => {
    expect(clientControl('{"t":"fightmute","on":true}')).toEqual({ t: "fightmute", on: true });
    // The old invite messages still parse (and are then ignored) so an old client is never struck.
    expect(clientControl('{"t":"fightask","to":3}')).toEqual({ t: "fightask", to: 3 });
    expect(clientControl('{"t":"fightjoin"}')).toEqual({ t: "fightjoin" });
    const ball = { t: "throw", x: 0, y: 10, z: 0, yaw: 1.2, pitch: 0.1, p: 0.8 };
    expect(clientControl(JSON.stringify(ball))).toMatchObject({ t: "throw", p: 0.8 });
    expect(JSON.stringify(ball).length).toBeLessThan(MAX_WS_MESSAGE_BYTES / 4);
    for (const bad of [
      '{"t":"fightmute","on":"yes"}',
      '{"t":"fightmute"}',
      '{"t":"fightask","to":"3"}',
      '{"t":"fightjoin","arena":"../etc"}',
      JSON.stringify({ ...ball, p: 2 }),
      JSON.stringify({ ...ball, x: null }),
      JSON.stringify({ ...ball, extra: 1 }),
    ]) {
      expect(() => clientControl(bad)).toThrow();
    }
  });
});
