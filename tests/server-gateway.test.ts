/** INF-301.3 and .4: rooms, presence, movement checks, blocks and revocation. */
import { afterEach, describe, expect, it } from "vitest";
import { plausible } from "../server/gateway.ts";
import { campusBounds } from "../src/core/coords.ts";
import { PEER_ID_BYTES, WS_CLOSE } from "../src/net/protocol.ts";
import { decodePose, POSE_BYTES } from "../src/player/poseCodec.ts";
import { pose, startServer, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
const start = async (...args: Parameters<typeof startServer>): Promise<TestServer> => (server = await startServer(...args));
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("presence", () => {
  it("needs an explicit opt-in", async () => {
    const s = await start();
    const user = await s.signIn();
    expect(user.user.presenceOptIn).toBe(false);
    const socket = await s.socket();
    socket.sendJson({ t: "hello", v: 1, token: user.token, room: "campus" });
    expect(await socket.next()).toEqual({ t: "error", code: "presence-off" });
    expect(await socket.closed).toBe(WS_CLOSE.presenceOff);
  });

  it("relays poses inside a room only, and announces joins and leaves", async () => {
    const s = await start();
    const [alice, bob, carol] = [await s.present(), await s.present(), await s.present()];
    const a = await s.join(alice);
    const b = await s.join(bob);
    const c = await s.join(carol, "other-room");
    expect(b.welcome.peers).toEqual([{ id: a.welcome.id, publicId: alice.user.publicId, name: alice.user.displayName, look: "" }]);
    expect(c.welcome.peers).toEqual([]);
    expect(await a.next()).toMatchObject({ t: "join", peer: { publicId: bob.user.publicId } });
    expect((await s.request("GET", "/api/mp/status")).body.online).toBe(3);

    a.ws.send(pose(12, -30));
    await a.sync();
    await b.sync();
    await c.sync();
    expect([a.frames.length, b.frames.length, c.frames.length]).toEqual([0, 1, 0]);
    const frame = b.frames[0]!;
    expect(frame.length).toBe(PEER_ID_BYTES + POSE_BYTES);
    expect(frame.readUInt32LE(0)).toBe(a.welcome.id);
    expect(decodePose(frame.subarray(PEER_ID_BYTES), campusBounds())!.position.x).toBeCloseTo(12, 1);

    a.ws.close();
    expect(await b.next()).toEqual({ t: "leave", id: a.welcome.id });
  });

  it("enforces room capacity and one connection per account", async () => {
    const s = await start({ SERVER_ROOM_CAPACITY: "2" });
    const [alice, bob, carol] = [await s.present(), await s.present(), await s.present()];
    const first = await s.join(alice);
    await s.join(bob);
    const full = await s.socket();
    full.sendJson({ t: "hello", v: 1, token: carol.token, room: "campus" });
    expect(await full.next()).toEqual({ t: "error", code: "room-full" });
    expect(await full.closed).toBe(WS_CLOSE.roomFull);
    const again = await s.join(alice);
    expect(await first.closed).toBe(WS_CLOSE.replaced);
    expect(again.welcome.peers).toHaveLength(1);
  });

  it("drops impossible movement but allows a rate-limited teleport", async () => {
    const s = await start();
    const a = await s.join(await s.present());
    const b = await s.join(await s.present());
    await a.next();
    const send = async (x: number, after: number) => {
      s.clock.now += after;
      a.ws.send(pose(x, 0));
      const replies = await a.sync();
      await b.sync();
      return replies;
    };
    await send(0, 0);
    await send(0.3, 100);
    expect(await send(200, 1500)).toEqual([{ t: "error", code: "implausible-movement" }]);
    expect(b.frames).toHaveLength(2);
    // Waiting does not buy distance.
    await send(300, 600_000);
    expect(b.frames).toHaveLength(2);
    a.sendJson({ t: "teleport" });
    await send(200, 100);
    expect(b.frames).toHaveLength(3);
    a.sendJson({ t: "teleport" });
    expect(await a.next()).toEqual({ t: "error", code: "teleport-too-soon" });
  });

  it("does not let many small hops add up", () => {
    const state = (x: number) => ({
      position: { x, y: 0, z: 0 },
      verticalSpeed: 0,
      mode: "ground" as const,
      facing: 0,
      anim: "run" as const,
      rideAvailable: false,
      mounted: false,
      airJumps: 0,
    });
    const run = (speed: number): boolean => {
      const history = [{ state: state(0), time: 0 }];
      for (let i = 1; i <= 30; i++) {
        const next = { state: state((speed * i) / 15), time: i / 15 };
        if (!plausible(history, next)) return false;
        history.push(next);
      }
      return true;
    };
    expect(run(7)).toBe(true);
    // Each step of 1.3 m passes the pairwise check alone; the one-second window catches it.
    expect(run(20)).toBe(false);
  });

  it("closes the connection after logout, opt-out and account deletion", async () => {
    const s = await start();
    for (const [method, path, body] of [
      ["POST", "/api/auth/logout", undefined],
      ["PATCH", "/api/me", { presenceOptIn: false }],
      ["DELETE", "/api/me", undefined],
    ] as const) {
      const user = await s.present();
      const socket = await s.join(user);
      await s.request(method, path, { token: user.token, body });
      expect(await socket.closed).toBe(WS_CLOSE.revoked);
    }
  });

  it("notices expiry and outside changes at the heartbeat", async () => {
    const s = await start({}, { heartbeatMs: 25 });
    const user = await s.present();
    const socket = await s.join(user);
    // As the command line would: straight to storage, bypassing the API.
    await s.storage.deleteUserSessions((await s.storage.userByPublicId(user.user.publicId))!.id);
    expect(await socket.closed).toBe(WS_CLOSE.revoked);
  });
});

describe("blocks and renames", () => {
  it("hides blocked players from each other, now and on rejoin, until unblocked", async () => {
    const s = await start();
    const [alice, bob] = [await s.present(), await s.present()];
    const a = await s.join(alice);
    let b = await s.join(bob);
    await a.next();

    await s.request("PUT", `/api/me/blocks/${bob.user.publicId}`, { token: alice.token });
    expect(await a.next()).toEqual({ t: "leave", id: b.welcome.id });
    expect(await b.next()).toEqual({ t: "leave", id: a.welcome.id });
    a.ws.send(pose(0, 0));
    b.ws.send(pose(0, 0));
    await a.sync();
    await b.sync();
    expect([a.frames.length, b.frames.length]).toEqual([0, 0]);

    b.ws.close();
    await b.closed;
    b = await s.join(bob);
    expect(b.welcome.peers).toEqual([]);
    expect(await a.sync()).toEqual([]);

    await s.request("DELETE", `/api/me/blocks/${bob.user.publicId}`, { token: alice.token });
    expect(await a.next()).toMatchObject({ t: "join", peer: { id: b.welcome.id } });
    expect(await b.next()).toMatchObject({ t: "join", peer: { id: a.welcome.id } });
  });

  it("announces a changed name", async () => {
    const s = await start();
    const alice = await s.present();
    const a = await s.join(alice);
    const b = await s.join(await s.present());
    await s.request("PATCH", "/api/me", { token: alice.token, body: { displayName: "Marguerite" } });
    expect(await b.next()).toMatchObject({ t: "join", peer: { id: a.welcome.id, name: "Marguerite" } });
  });
});
