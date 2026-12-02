/** FEAT-307 first slice: the opt-in flag and the visual-only throw relay, behind SERVER_SNOWFIGHT_ENABLED. */
import { afterEach, describe, expect, it } from "vitest";
import { clientControl } from "../server/validate.ts";
import { loadConfig } from "../server/config.ts";
import { MAX_WS_MESSAGE_BYTES } from "../src/net/protocol.ts";
import { pose, startServer, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

const ball = { t: "throw", x: 0, y: 10, z: 0, yaw: 1.2, pitch: 0.1, p: 0.8 };

async function trio(env: Record<string, string>) {
  const s = (server = await startServer(env));
  const alice = await s.present();
  const bob = await s.present();
  const carol = await s.present();
  const a = await s.join(alice);
  const b = await s.join(bob);
  const c = await s.join(carol);
  a.ws.send(pose(0, 0));
  await a.sync();
  await b.sync();
  await c.sync();
  return { s, alice, bob, a, b, c };
}

describe("snow fight messages", () => {
  it("is off by default and ignores the messages without an error", async () => {
    expect(loadConfig({}).snowFightEnabled).toBe(false);
    const { a, b } = await trio({});
    a.sendJson({ t: "fight", on: true });
    b.sendJson({ t: "fight", on: true });
    a.sendJson(ball);
    expect(await a.sync()).toEqual([]);
    expect(await b.sync()).toEqual([]);
  });

  it("relays an opted-in throw only to opted-in roommates, with the thrower's id", async () => {
    const { a, b, c } = await trio({ SERVER_SNOWFIGHT_ENABLED: "true" });
    a.sendJson({ t: "fight", on: true });
    b.sendJson({ t: "fight", on: true });
    await a.sync();
    const seenByC = await c.sync();
    expect(seenByC).toEqual(expect.arrayContaining([{ t: "fight", id: a.welcome.id, on: true }]));
    a.sendJson(ball);
    await a.sync();
    const got = await b.sync();
    expect(got).toContainEqual({ t: "throw", from: a.welcome.id, ...{ x: 0, y: 10, z: 0, yaw: 1.2, pitch: 0.1, p: 0.8 } });
    // Carol did not opt in, so she sees no snowballs.
    expect((await c.sync()).filter((m) => m.t === "throw")).toEqual([]);
  });

  it("drops a throw from someone who did not opt in or who is far from their pose", async () => {
    const { a, b } = await trio({ SERVER_SNOWFIGHT_ENABLED: "true" });
    b.sendJson({ t: "fight", on: true });
    a.sendJson(ball);
    await a.sync();
    expect((await b.sync()).filter((m) => m.t === "throw")).toEqual([]);
    a.sendJson({ t: "fight", on: true });
    a.sendJson({ ...ball, x: 300 });
    await a.sync();
    expect((await b.sync()).filter((m) => m.t === "throw")).toEqual([]);
  });

  it("never shows a blocked player's snowballs", async () => {
    const { s, alice, bob, a, b } = await trio({ SERVER_SNOWFIGHT_ENABLED: "true" });
    a.sendJson({ t: "fight", on: true });
    b.sendJson({ t: "fight", on: true });
    await s.request("PUT", `/api/me/blocks/${bob.user.publicId}`, { token: alice.token });
    await a.sync();
    await b.sync();
    a.sendJson(ball);
    await a.sync();
    expect((await b.sync()).filter((m) => m.t === "throw")).toEqual([]);
  });

  it("rate limits throws", async () => {
    const { a, b } = await trio({ SERVER_SNOWFIGHT_ENABLED: "true" });
    a.sendJson({ t: "fight", on: true });
    b.sendJson({ t: "fight", on: true });
    await b.sync();
    for (let i = 0; i < 6; i++) a.sendJson(ball);
    await a.sync();
    expect((await b.sync()).filter((m) => m.t === "throw").length).toBeLessThanOrEqual(4);
  });
});

describe("snow fight validation", () => {
  it("accepts the two messages and rejects malformed ones, under the message limit", () => {
    expect(clientControl('{"t":"fight","on":true}')).toEqual({ t: "fight", on: true });
    expect(clientControl(JSON.stringify(ball))).toMatchObject({ t: "throw", p: 0.8 });
    expect(JSON.stringify(ball).length).toBeLessThan(MAX_WS_MESSAGE_BYTES / 4);
    for (const bad of [
      '{"t":"fight","on":"yes"}',
      '{"t":"fight","on":true,"x":1}',
      JSON.stringify({ ...ball, p: 2 }),
      JSON.stringify({ ...ball, x: null }),
      JSON.stringify({ ...ball, pitch: 9 }),
      JSON.stringify({ ...ball, extra: 1 }),
    ]) {
      expect(() => clientControl(bad)).toThrow();
    }
  });
});
