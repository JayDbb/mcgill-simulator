/** FEAT-309: one guest per device. A software WebAuthn authenticator signs real challenges against a real server. */
import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { RETENTION } from "../server/retention.ts";
import { DEVICE_PATHS, WS_CLOSE, type ServerControl } from "../src/net/protocol.ts";
import { ORIGIN, startServer, type TestServer, type TestSocket } from "./server-helpers.ts";

let server: TestServer | undefined;
const start = async (...args: Parameters<typeof startServer>): Promise<TestServer> => (server = await startServer(...args));
afterEach(async () => {
  await server?.close();
  server = undefined;
});

const sha = (data: Buffer | string): Buffer => createHash("sha256").update(data).digest();

/** What a platform authenticator does: a key pair, a counter, and signatures over authenticatorData + hash(clientDataJSON). */
class Authenticator {
  readonly credentialId = randomBytes(16).toString("base64url");
  private readonly privateKey: KeyObject;
  readonly publicKey: string;
  counter = 0;

  constructor() {
    const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
    this.privateKey = pair.privateKey;
    this.publicKey = pair.publicKey.export({ type: "spki", format: "der" }).toString("base64url");
  }

  assertion(challenge: string, options: { origin?: string; signWith?: KeyObject; count?: number; type?: string; rp?: string } = {}) {
    const clientData = Buffer.from(
      JSON.stringify({ type: options.type ?? "webauthn.get", challenge, origin: options.origin ?? ORIGIN }),
    );
    const count = Buffer.alloc(4);
    count.writeUInt32BE(options.count ?? ++this.counter);
    const auth = Buffer.concat([sha(options.rp ?? "localhost"), Buffer.from([0x01]), count]);
    const signature = sign("sha256", Buffer.concat([auth, sha(clientData)]), options.signWith ?? this.privateKey);
    return {
      challenge,
      credentialId: this.credentialId,
      clientDataJSON: clientData.toString("base64url"),
      authenticatorData: auth.toString("base64url"),
      signature: signature.toString("base64url"),
    };
  }
}

async function ticketFor(
  s: TestServer,
  auth: Authenticator,
  extra: Record<string, unknown> = {},
  options: Parameters<Authenticator["assertion"]>[1] = {},
): Promise<{ status: number; ticket?: string; code?: string }> {
  s.clock.now += 61_000;
  const { body } = await s.request("POST", DEVICE_PATHS.challenge, { body: {} });
  const reply = await s.request("POST", DEVICE_PATHS.assert, { body: { ...auth.assertion(body.challenge, options), ...extra } });
  return { status: reply.status, ticket: reply.body.ticket, code: reply.body.error ?? reply.body.code };
}

const register = (s: TestServer, auth: Authenticator, ticket?: string) =>
  ticketFor(s, auth, { publicKey: auth.publicKey, ...(ticket ? { ticket } : {}) });

async function joinWith(s: TestServer, ticket: string, room = "campus"): Promise<TestSocket> {
  const socket = await s.socket({ Origin: ORIGIN });
  socket.sendJson({ t: "hello", v: 1, token: "", room, dev: ticket });
  const welcome = await socket.next();
  if (welcome.t !== "welcome") throw new Error(`not welcomed: ${JSON.stringify(welcome)}`);
  socket.welcome = welcome;
  return socket;
}

async function guest(s: TestServer): Promise<TestSocket> {
  const socket = await s.socket({ Origin: ORIGIN });
  socket.sendJson({ t: "hello", v: 1, token: "", room: "campus" });
  const welcome = await socket.next();
  if (welcome.t !== "welcome") throw new Error("not welcomed");
  socket.welcome = welcome;
  return socket;
}

describe("device credential", () => {
  it("registers once, then the same credential in another browser is the same guest", async () => {
    const s = await start();
    const watcher = await guest(s);
    const phone = new Authenticator();
    const first = await register(s, phone);
    expect(first.status).toBe(200);
    const chrome = await joinWith(s, first.ticket!);
    expect(chrome.welcome.caps).toContain("device");
    expect(chrome.welcome.ticket).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const joined = (await watcher.next()) as Extract<ServerControl, { t: "join" }>;
    const guestId = joined.peer.publicId;

    // Another browser on the same device presents the same credential: no second body.
    const again = await ticketFor(s, phone);
    expect(again.status).toBe(200);
    const safari = await joinWith(s, again.ticket!);
    expect(await chrome.closed).toBe(WS_CLOSE.replaced);
    expect(await watcher.next()).toEqual({ t: "leave", id: chrome.welcome.id });
    const back = (await watcher.next()) as Extract<ServerControl, { t: "join" }>;
    expect(back.peer.publicId).toBe(guestId);
    expect(back.peer.name).toBe(joined.peer.name);
    // The new window sees the observer only: the old body of the same person is gone.
    expect(safari.welcome.peers).toHaveLength(1);
    expect(safari.welcome.peers[0]!.publicId).not.toBe(guestId);
    expect(s.app.gateway.online()).toBe(2);
  });

  it("recovers the same guest from the ticket in the welcome when the old socket is gone", async () => {
    const s = await start();
    const watcher = await guest(s);
    const auth = new Authenticator();
    const first = await joinWith(s, (await register(s, auth)).ticket!);
    const joined = (await watcher.next()) as Extract<ServerControl, { t: "join" }>;
    const next = first.welcome.ticket!;
    first.ws.close();
    expect(await watcher.next()).toEqual({ t: "leave", id: first.welcome.id });
    const second = await joinWith(s, next);
    expect(((await watcher.next()) as Extract<ServerControl, { t: "join" }>).peer.publicId).toBe(joined.peer.publicId);
    // A ticket works once: a copy of the old one is refused.
    const copy = await s.socket({ Origin: ORIGIN });
    copy.sendJson({ t: "hello", v: 1, token: "", room: "campus", dev: next });
    expect(await copy.next()).toEqual({ t: "error", code: "unauthorized" });
    expect(await copy.closed).toBe(WS_CLOSE.unauthorized);
    expect(second.welcome.ticket).not.toBe(next);
  });

  it("does not burn the ticket when the room is full, so the client can try the next room", async () => {
    const s = await start({ SERVER_ROOM_CAPACITY: "2" });
    await guest(s);
    await guest(s);
    const ticket = (await register(s, new Authenticator())).ticket!;
    const full = await s.socket({ Origin: ORIGIN });
    full.sendJson({ t: "hello", v: 1, token: "", room: "campus", dev: ticket });
    expect(await full.next()).toEqual({ t: "error", code: "room-full" });
    expect(await joinWith(s, ticket, "campus-2")).toBeDefined();
  });

  it("stays an ordinary ephemeral guest without a ticket, and plain guests may not ask for codes", async () => {
    const s = await start();
    const a = await guest(s);
    const b = await guest(s);
    expect(a.welcome.ticket).toBeUndefined();
    expect(b.welcome.peers).toHaveLength(1);
    b.sendJson({ t: "pair" });
    expect(await b.next()).toEqual({ t: "error", code: "bad-message" });
  });

  it("rejects forged, replayed, rolled-back and misdirected claims", async () => {
    const s = await start();
    const owner = new Authenticator();
    expect((await register(s, owner)).status).toBe(200);

    // Signed with somebody else's key.
    const thief = new Authenticator();
    const forged = await ticketFor(s, owner, {}, { signWith: generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey });
    expect(forged.status).toBe(401);
    // First sight with a key that did not sign.
    const fake = new Authenticator();
    expect((await ticketFor(s, fake, { publicKey: thief.publicKey })).status).toBe(401);
    // Unknown credential without a public key.
    expect((await ticketFor(s, fake)).status).toBe(401);
    // Replay: the same challenge twice.
    s.clock.now += 61_000;
    const { body } = await s.request("POST", DEVICE_PATHS.challenge, { body: {} });
    const signed = owner.assertion(body.challenge);
    expect((await s.request("POST", DEVICE_PATHS.assert, { body: signed })).status).toBe(200);
    expect((await s.request("POST", DEVICE_PATHS.assert, { body: signed })).status).toBe(401);
    // A made-up challenge.
    s.clock.now += 61_000;
    expect((await s.request("POST", DEVICE_PATHS.assert, { body: owner.assertion(randomBytes(32).toString("base64url")) })).status).toBe(401);
    // Counter that went backwards (a cloned credential).
    expect((await ticketFor(s, owner, {}, { count: 1 })).status).toBe(401);
    // Another origin, another relying party, and a registration ceremony.
    expect((await ticketFor(s, owner, {}, { origin: "https://evil.example" })).status).toBe(401);
    expect((await ticketFor(s, owner, {}, { rp: "evil.example" })).status).toBe(401);
    expect((await ticketFor(s, owner, {}, { type: "webauthn.create" })).status).toBe(401);
    // Garbage and unknown fields.
    s.clock.now += 61_000;
    expect((await s.request("POST", DEVICE_PATHS.assert, { body: { challenge: "x" } })).status).toBe(400);
    expect((await s.request("POST", DEVICE_PATHS.assert, { body: { ...owner.assertion("a".repeat(43)), extra: 1 } })).status).toBe(400);
    // The owner still works after all that.
    expect((await ticketFor(s, owner)).status).toBe(200);
  });

  it("a stranger cannot become another person's guest, and a made-up ticket is refused", async () => {
    const s = await start();
    const owner = new Authenticator();
    const watcher = await guest(s);
    const mine = await joinWith(s, (await register(s, owner)).ticket!);
    const ownerId = ((await watcher.next()) as Extract<ServerControl, { t: "join" }>).peer.publicId;
    const stranger = new Authenticator();
    const theirs = await joinWith(s, (await register(s, stranger)).ticket!);
    const strangerId = ((await watcher.next()) as Extract<ServerControl, { t: "join" }>).peer.publicId;
    expect(strangerId).not.toBe(ownerId);
    expect(theirs.welcome.peers.length).toBeGreaterThan(0);
    void mine;
    const bogus = await s.socket({ Origin: ORIGIN });
    bogus.sendJson({ t: "hello", v: 1, token: "", room: "campus", dev: randomBytes(32).toString("base64url") });
    expect(await bogus.next()).toEqual({ t: "error", code: "unauthorized" });
    // A malformed field or a ticket beside a session token is a bad message.
    const odd = await s.socket({ Origin: ORIGIN });
    odd.sendJson({ t: "hello", v: 1, token: "", room: "campus", dev: "short" });
    expect(await odd.next()).toEqual({ t: "error", code: "bad-message" });
  });
});

describe("pairing code", () => {
  it("lets a window without the credential become the same guest, once, and replaces the first body", async () => {
    const s = await start();
    const watcher = await guest(s);
    const desktop = await joinWith(s, (await register(s, new Authenticator())).ticket!);
    const joined = (await watcher.next()) as Extract<ServerControl, { t: "join" }>;
    desktop.sendJson({ t: "pair" });
    const issued = (await desktop.next()) as Extract<ServerControl, { t: "paircode" }>;
    expect(issued.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(issued.ttl).toBe(300);

    const wrong = await s.request("POST", DEVICE_PATHS.claim, { body: { code: "AAAAAAAA" } });
    expect(wrong.status).toBe(404);
    const claimed = await s.request("POST", DEVICE_PATHS.claim, { body: { code: `${issued.code.slice(0, 4)}-${issued.code.slice(4).toLowerCase()}` } });
    expect(claimed.status).toBe(200);
    expect((await s.request("POST", DEVICE_PATHS.claim, { body: { code: issued.code } })).status).toBe(404);

    const privateWindow = await joinWith(s, claimed.body.ticket);
    expect(await desktop.closed).toBe(WS_CLOSE.replaced);
    expect(await watcher.next()).toEqual({ t: "leave", id: desktop.welcome.id });
    expect(((await watcher.next()) as Extract<ServerControl, { t: "join" }>).peer.publicId).toBe(joined.peer.publicId);
    // The paired window can pass the guest on again.
    privateWindow.sendJson({ t: "pair" });
    expect((await privateWindow.next()).t).toBe("paircode");
  });

  it("expires after five minutes", async () => {
    const s = await start();
    const desktop = await joinWith(s, (await register(s, new Authenticator())).ticket!);
    desktop.sendJson({ t: "pair" });
    const issued = (await desktop.next()) as Extract<ServerControl, { t: "paircode" }>;
    s.clock.now += 5 * 60_000 + 1;
    expect((await s.request("POST", DEVICE_PATHS.claim, { body: { code: issued.code } })).status).toBe(404);
  });

  it("limits guessing", async () => {
    const s = await start();
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await s.request("POST", DEVICE_PATHS.claim, { body: { code: "AAAAAAAA" } })).status;
    expect(last).toBe(429);
  });

  it("links a second credential to the same guest when a ticket vouches for it", async () => {
    const s = await start();
    const watcher = await guest(s);
    const phone = new Authenticator();
    const first = await joinWith(s, (await register(s, phone)).ticket!);
    const guestId = ((await watcher.next()) as Extract<ServerControl, { t: "join" }>).peer.publicId;
    const other = new Authenticator();
    const linked = await register(s, other, first.welcome.ticket);
    expect(linked.status).toBe(200);
    await joinWith(s, linked.ticket!);
    expect(await first.closed).toBe(WS_CLOSE.replaced);
    await watcher.next();
    expect(((await watcher.next()) as Extract<ServerControl, { t: "join" }>).peer.publicId).toBe(guestId);
    // An unknown ticket cannot link anything.
    expect((await register(s, new Authenticator(), randomBytes(32).toString("base64url"))).status).toBe(401);
  });
});

describe("what the server keeps", () => {
  it("stores only the credential id, public key, guest id and counters, and drops idle devices", async () => {
    const s = await start();
    const auth = new Authenticator();
    await register(s, auth);
    const stored = await s.storage.deviceByCredential(auth.credentialId);
    expect(Object.keys(stored!).sort()).toEqual(["createdAt", "credentialId", "guestId", "lastSeenAt", "publicKey", "signCount"]);
    expect(stored!.publicKey).toBe(auth.publicKey);
    await s.storage.runRetention(s.clock.now + RETENTION.deviceIdleMs! + 1, RETENTION);
    expect(await s.storage.deviceByCredential(auth.credentialId)).toBeNull();
  });
});
