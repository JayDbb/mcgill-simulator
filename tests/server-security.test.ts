/** Security tests: oversized and invalid input, rate limits, authentication bypass and injection. */
import { once } from "node:events";
import { request as httpRequest } from "node:http";
import { connect, type Socket } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { moderationRequest } from "../server/cli.ts";
import { loadConfig } from "../server/config.ts";
import { MAX_CONNECTIONS_PER_IP } from "../server/gateway.ts";
import { RateLimiter } from "../server/rateLimit.ts";
import * as v from "../server/validate.ts";
import { MAX_WS_MESSAGE_BYTES, WS_CLOSE, WS_PATH } from "../src/net/protocol.ts";
import { ORIGIN, pose, startServer, TEST_SECRET, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
const start = async (...args: Parameters<typeof startServer>): Promise<TestServer> => (server = await startServer(...args));
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** The HTTP status of a refused WebSocket upgrade, or 101. */
function upgradeStatus(port: number, path: string = WS_PATH, headers: Record<string, string> = {}): Promise<number> {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers });
    ws.on("unexpected-response", (_request, response) => {
      resolve(response.statusCode!);
      ws.terminate();
    });
    ws.on("open", () => {
      resolve(101);
      ws.terminate();
    });
    ws.on("error", () => {});
  });
}

describe("social features are off by default", () => {
  it("refuses every social route and the WebSocket, and needs no secret", async () => {
    const s = await start({ SERVER_SOCIAL_ENABLED: "", SERVER_SECRET: "" });
    expect(s.config.socialEnabled).toBe(false);
    expect((await s.request("GET", "/api/health")).body).toMatchObject({ ok: true, social: false, analytics: false, policyVersion: expect.any(String) });
    expect((await s.request("GET", "/api/mp/status")).body).toEqual({ enabled: false, online: 0, protocol: 1 });
    for (const [method, path] of [
      ["POST", "/api/auth/start"],
      ["POST", "/api/auth/verify"],
      ["GET", "/api/me"],
      ["POST", "/api/reports"],
      ["GET", "/api/mod/audit"],
    ] as const) {
      const result = await s.request(method, path, method === "POST" ? { body: s.startBody("a@example.test") } : {});
      expect([path, result.status, result.body.error]).toEqual([path, 503, "social-disabled"]);
    }
    expect(s.mailer.sent).toEqual([]);
    expect(await upgradeStatus(s.port)).toBe(503);
  });

  it("only turns on for the exact value, with a real secret, on loopback", () => {
    expect(loadConfig({}).socialEnabled).toBe(false);
    expect(loadConfig({}).host).toBe("127.0.0.1");
    expect(() => loadConfig({ SERVER_SOCIAL_ENABLED: "1" })).toThrow();
    expect(() => loadConfig({ SERVER_SOCIAL_ENABLED: "true" })).toThrow(/SERVER_SECRET/);
    expect(() => loadConfig({ SERVER_SOCIAL_ENABLED: "true", SERVER_SECRET: "short" })).toThrow(/SERVER_SECRET/);
    expect(() => loadConfig({ SERVER_SOCIAL_ENABLED: "true", SERVER_SECRET: TEST_SECRET, SERVER_HOST: "0.0.0.0" })).toThrow(/loopback/);
    expect(() => loadConfig({ SERVER_METRICS_TOKEN: "short" })).toThrow();
    expect(() => loadConfig({ SERVER_ADMIN_TOKEN: "short" })).toThrow();
    expect(() => loadConfig({ SERVER_ADMIN_TOKEN: "bad token with spaces!!!!!".padEnd(40, "!") })).toThrow(/SERVER_ADMIN_TOKEN/);
    expect(() => loadConfig({ SERVER_PORT: "80; rm" })).toThrow();
  });

  it("hides metrics without a token and checks it when set", async () => {
    const token = "m".repeat(40);
    const s = await start({ SERVER_SOCIAL_ENABLED: "", SERVER_METRICS_TOKEN: token });
    expect((await s.request("GET", "/api/metrics")).status).toBe(401);
    expect((await s.request("GET", "/api/metrics", { token: "n".repeat(40) })).status).toBe(401);
    expect((await s.request("GET", "/api/metrics", { token })).body.responses).toEqual({ "401": 2 });
  });
});

describe("refused upgrades", () => {
  /** A client that never closes its side, as a hostile one would not. */
  const hold = (port: number): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const socket = connect({ port, host: "127.0.0.1", allowHalfOpen: true }, () => {
        socket.write(
          `GET ${WS_PATH} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n` +
            "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n",
        );
      });
      socket.once("data", () => resolve(socket));
      socket.on("error", reject);
    });
  const connections = (s: TestServer): Promise<number> =>
    new Promise((resolve) => s.app.server.getConnections((_error, count) => resolve(count)));

  it("are destroyed, so half-open clients cannot fill the server or stall shutdown", async () => {
    const s = await start({ SERVER_SOCIAL_ENABLED: "", SERVER_MAX_CONNECTIONS: "20" });
    const held: Socket[] = [];
    try {
      for (let i = 0; i < 120; i++) held.push(await hold(s.port));
      await expect.poll(() => connections(s), { timeout: 1000 }).toBe(0);
      expect((await s.request("GET", "/api/health")).status).toBe(200);
      held.push(await hold(s.port));
      const closed = await Promise.race([
        s.close().then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1000)),
      ]);
      expect(closed).toBe(true);
      server = undefined;
    } finally {
      for (const socket of held) socket.destroy();
    }
  });
});

describe("oversized and invalid HTTP input", () => {
  it("answers odd request targets without a server error", async () => {
    const s = await start();
    const status = (path: string) =>
      new Promise<number>((resolve, reject) => {
        const req = httpRequest({ host: "127.0.0.1", port: s.port, path }, (res) => {
          res.resume();
          resolve(res.statusCode!);
        });
        req.on("error", reject);
        req.end();
      });
    expect([await status("//"), await status("//["), await status("*")]).toEqual([401, 401, 400]);
  });

  it("refuses large bodies, including chunked ones with no length", async () => {
    const s = await start();
    const big = await s.request("POST", "/api/auth/start", { raw: JSON.stringify({ email: "a".repeat(10_000) }) });
    expect([big.status, big.body.error]).toEqual([413, "too-large"]);
    const chunked = await new Promise<number>((resolve, reject) => {
      const req = httpRequest(
        { host: "127.0.0.1", port: s.port, method: "POST", path: "/api/auth/verify", headers: { "Content-Type": "application/json" } },
        (res) => {
          res.resume();
          resolve(res.statusCode!);
        },
      );
      req.on("error", reject);
      req.write("x".repeat(3000));
      req.end("x".repeat(3000));
    });
    expect(chunked).toBe(413);
    expect((await s.request("GET", "/api/health")).status).toBe(200);
  });

  it("refuses wrong content types, bad JSON, extra fields and wrong types", async () => {
    const s = await start();
    const start1 = (init: Parameters<TestServer["request"]>[2]) => {
      s.rest();
      return s.request("POST", "/api/auth/start", init);
    };
    expect((await start1({ raw: "email=a", headers: { "Content-Type": "application/x-www-form-urlencoded" } })).status).toBe(415);
    expect((await start1({ raw: "{" })).body.error).toBe("invalid-json");
    for (const raw of ["null", "[]", '"text"', "7"]) expect((await start1({ raw })).body.error).toBe("invalid-body");
    expect((await start1({ body: { ...s.startBody("a@example.test"), role: "moderator" } })).body.error).toBe("unknown-field");
    expect((await start1({ raw: '{"__proto__":{"ageAtLeast14":true}}' })).body.error).toBe("unknown-field");
    for (const email of [17, null, ["a@example.test"], "no-at", "a@b", "a@example.test\r\nBcc: x@example.test", `${"a".repeat(300)}@example.test`]) {
      expect((await start1({ body: { ...s.startBody("x@example.test"), email } })).body.error).toBe("invalid-email");
    }
    expect((await start1({ body: { ...s.startBody("a@example.test"), ageAtLeast14: "true" } })).body.error).toBe("age-requirement");
    expect((await start1({ body: { ...s.startBody("a@example.test"), policyVersion: "old" } })).body.error).toBe("policy-version");
    expect(s.mailer.sent).toEqual([]);
  });

  it("refuses browser requests from another origin, with no CORS grant", async () => {
    const s = await start();
    const evil = await s.request("POST", "/api/auth/start", {
      body: s.startBody("a@example.test"),
      headers: { Origin: "https://evil.example" },
    });
    expect(evil.status).toBe(403);
    expect(evil.headers.get("access-control-allow-origin")).toBeNull();
    const own = await s.request("POST", "/api/auth/start", { body: s.startBody("a@example.test"), headers: { Origin: ORIGIN } });
    expect(own.status).toBe(202);
    expect(own.headers.get("cache-control")).toBe("no-store");
    expect(own.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("HTTP rate limits", () => {
  it("limits sign-in mail per address and per client, ignoring forwarding headers", async () => {
    const s = await start();
    const send = (email: string, n: number) =>
      s.request("POST", "/api/auth/start", { body: s.startBody(email), headers: { "X-Forwarded-For": `203.0.113.${n}` } });
    for (let i = 0; i < 3; i++) expect((await send("same@example.test", i)).status).toBe(202);
    expect((await send("SAME@example.test", 3)).status).toBe(429);
    expect((await send("other@example.test", 4)).status).toBe(202);
    expect((await send("third@example.test", 5)).status).toBe(429);
    expect(s.mailer.sent).toHaveLength(4);
  });

  it("limits link guessing", async () => {
    const s = await start();
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await s.request("POST", "/api/auth/verify", { body: { token: "A".repeat(43) } })).status);
    }
    expect(statuses).toEqual([...Array<number>(10).fill(401), 429]);
  });

  it("limits all requests per client", async () => {
    const s = await start();
    const statuses = [];
    for (let i = 0; i < 121; i++) statuses.push((await s.request("GET", "/api/health")).status);
    expect(statuses.filter((code) => code === 200)).toHaveLength(120);
    expect(statuses.at(-1)).toBe(429);
  });

  it("limits mutations per account and reports more tightly", async () => {
    const s = await start();
    const me = await s.signIn();
    const targets = [];
    for (let i = 0; i < 6; i++) targets.push(await s.signIn());
    s.rest();
    const reports = [];
    for (const target of targets) {
      const body = { targetPublicId: target.user.publicId, reasonCode: "spam" };
      reports.push((await s.request("POST", "/api/reports", { token: me.token, body })).status);
    }
    expect(reports).toEqual([201, 201, 201, 201, 201, 429]);
    s.rest();
    let limited = 0;
    for (let i = 0; i < 31; i++) {
      const result = await s.request("PUT", `/api/me/mutes/${targets[0]!.user.publicId}`, { token: me.token });
      if (result.status === 429) limited += 1;
    }
    expect(limited).toBe(1);
  });

  it("fails closed when the limiter is full of active keys", () => {
    const now = 0;
    const limiter = new RateLimiter({ burst: 1, windowMs: 1000 }, () => now, 2);
    expect([limiter.take("a"), limiter.take("b"), limiter.take("c"), limiter.take("a")]).toEqual([true, true, false, false]);
  });
});

describe("authentication bypass", () => {
  const protectedRoutes = [
    ["GET", "/api/me"],
    ["PATCH", "/api/me"],
    ["DELETE", "/api/me"],
    ["GET", "/api/me/export"],
    ["GET", "/api/me/blocks"],
    ["PUT", `/api/me/blocks/${"a".repeat(22)}`],
    ["PUT", `/api/me/mutes/${"a".repeat(22)}`],
    ["POST", "/api/reports"],
    ["POST", "/api/auth/logout"],
    ["POST", "/api/auth/logout-all"],
    ["GET", "/api/mod/reports"],
    ["GET", "/api/mod/audit"],
    ["GET", `/api/mod/users/${"a".repeat(22)}`],
    ["POST", `/api/mod/users/${"a".repeat(22)}/ban`],
    ["DELETE", `/api/mod/users/${"a".repeat(22)}/ban`],
    ["POST", `/api/mod/users/${"a".repeat(22)}/reset-name`],
    ["POST", "/api/mod/reports/1/resolve"],
    ["GET", "/api/anything-else"],
  ] as const;

  it("requires a session everywhere", async () => {
    const s = await start();
    const real = await s.signIn();
    const headers = ["", "Bearer ", `Bearer ${"A".repeat(43)}`, `Basic ${real.token}`, `Bearer ${real.token}x`];
    for (const [method, path] of protectedRoutes) {
      for (const authorization of headers) {
        s.rest();
        const result = await s.request(method, path, { headers: { Authorization: authorization } });
        expect([method, path, authorization, result.status]).toEqual([method, path, authorization, 401]);
      }
    }
    // Query strings and cookies are not credentials.
    expect((await s.request("GET", `/api/me?token=${real.token}`)).status).toBe(401);
    expect((await s.request("GET", "/api/me", { headers: { Cookie: `session=${real.token}` } })).status).toBe(401);
  });

  it("gives ordinary accounts no moderator access", async () => {
    const s = await start();
    const user = await s.signIn();
    for (const [method, path] of protectedRoutes.filter(([, p]) => p.startsWith("/api/mod/"))) {
      s.rest();
      expect((await s.request(method, path, { token: user.token })).status).toBe(403);
    }
    const promote = await s.request("PATCH", "/api/me", { token: user.token, body: { role: "moderator" } });
    expect(promote.body.error).toBe("unknown-field");
    const verified = await s.request("PATCH", "/api/me", { token: user.token, body: { mcgillEligibility: "verified" } });
    expect(verified.body.error).toBe("unknown-field");
  });

  it("uses a sign-in link once, only before it expires, and only the newest", async () => {
    const s = await start();
    const verify = (token: string) => s.request("POST", "/api/auth/verify", { body: { token } });
    await s.request("POST", "/api/auth/start", { body: s.startBody("a@example.test") });
    const first = s.linkToken();
    await s.request("POST", "/api/auth/start", { body: s.startBody("a@example.test") });
    const second = s.linkToken();
    expect((await verify(first)).status).toBe(401);
    const both = await Promise.all([verify(second), verify(second)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 401]);
    s.rest();
    await s.request("POST", "/api/auth/start", { body: s.startBody("a@example.test") });
    s.clock.now += 15 * 60_000;
    expect((await verify(s.linkToken())).status).toBe(401);
  });

  it("ends sessions on logout, expiry and idleness", async () => {
    const s = await start();
    const status = async (token: string) => (await s.request("GET", "/api/me", { token })).status;
    const a = await s.signIn("a@example.test");
    const b = await s.signIn("a@example.test");
    expect(a.user.publicId).toBe(b.user.publicId);
    await s.request("POST", "/api/auth/logout", { token: a.token });
    expect([await status(a.token), await status(b.token)]).toEqual([401, 200]);
    const c = await s.signIn("a@example.test");
    await s.request("POST", "/api/auth/logout-all", { token: c.token });
    expect([await status(b.token), await status(c.token)]).toEqual([401, 401]);
    const idle = await s.signIn();
    s.clock.now += 14 * 86_400_000;
    expect(await status(idle.token)).toBe(401);
    const old = await s.signIn();
    for (let day = 0; day < 29; day++) {
      s.clock.now += 86_400_000;
      expect(await status(old.token)).toBe(200);
    }
    s.clock.now += 86_400_000;
    expect(await status(old.token)).toBe(401);
  });
});

describe("injection", () => {
  const attacks = ["' OR 1=1 --", "x'; DROP TABLE users; --", "<script>alert(1)</script>", "${7*7}", "../../etc/passwd"];

  it("treats hostile values as data or refuses them", async () => {
    const s = await start();
    const mod = await s.moderator();
    const user = await s.signIn();
    for (const attack of attacks) {
      s.rest();
      const name = await s.request("PATCH", "/api/me", { token: user.token, body: { displayName: attack } });
      expect([attack, name.status]).toEqual([attack, 400]);
      for (const path of [`/api/me/blocks/${encodeURIComponent(attack)}`, `/api/mod/users/${encodeURIComponent(attack)}`]) {
        const result = await s.request(path.includes("blocks") ? "PUT" : "GET", path, { token: mod.token });
        expect([400, 404]).toContain(result.status);
      }
      const query = await s.request("GET", `/api/mod/audit?target=${encodeURIComponent(attack)}`, { token: mod.token });
      expect(query.status).toBe(400);
      const status = await s.request("GET", `/api/mod/reports?status=${encodeURIComponent(attack)}`, { token: mod.token });
      expect(status.status).toBe(400);
    }
    // Free text is allowed to contain these, and comes back byte for byte.
    const detail = attacks.join(" | ");
    s.rest();
    await s.request("POST", "/api/reports", { token: user.token, body: { targetPublicId: mod.user.publicId, reasonCode: "other", detail } });
    const reports = await s.request("GET", "/api/mod/reports", { token: mod.token });
    expect(reports.body.reports.map((r: { detail: string }) => r.detail)).toEqual([detail]);
    expect((await s.request("GET", "/api/me", { token: user.token })).status).toBe(200);
  });

  it("sanitizes names and free text", () => {
    expect(v.displayName("  Amélie   O'Neil-2 ")).toBe("Amélie O'Neil-2");
    expect(v.displayName("Ｆｕｌｌｗｉｄｔｈ")).toBe("Fullwidth");
    const bad = ["a", "x".repeat(25), "a\u0000b", "a‮b", "a​b", "aㅤb", "a\nb", "<b>hi", "é́́́", "  ", 5];
    for (const name of bad) expect(() => v.displayName(name), JSON.stringify(name)).toThrow();
    for (const name of ["Admin", "the moderator", "McGill Staff", "ＡＤＭＩＮ"]) expect(() => v.displayName(name)).toThrow(/reserved/);
    expect(v.freeText("hi\u001B[2J\u009B31m\u0000‮ there\nnext")).toBe("hi[2J31m there\nnext");
    expect(() => v.freeText("x".repeat(501))).toThrow();
  });

  it("keeps console arguments inside one URL segment", () => {
    expect(moderationRequest(["user", "../../me?x=1"])!.path).toBe("/api/mod/users/..%2F..%2Fme%3Fx%3D1");
    expect(moderationRequest(["ban", "id", "soon", "spam"])!.body!.durationHours).toBe(0);
    expect(moderationRequest(["ban", "id", "forever", "spam"])!.body!.durationHours).toBeNull();
    expect(moderationRequest(["backup"])).toBeNull();
  });
});

describe("WebSocket gateway abuse", () => {
  it("refuses bad paths, tokens in URLs and other origins", async () => {
    const s = await start();
    expect(await upgradeStatus(s.port, "/other")).toBe(404);
    expect(await upgradeStatus(s.port, `${WS_PATH}?token=abc`)).toBe(404);
    expect(await upgradeStatus(s.port, WS_PATH, { Origin: "https://evil.example" })).toBe(403);
    expect(await upgradeStatus(s.port, WS_PATH, { Origin: ORIGIN })).toBe(101);
  });

  it("on a public host accepts the address the browser opened, and still refuses another site", async () => {
    const s = await start({
      SERVER_PUBLIC_HOST: "true",
      DATABASE_URL: "postgres://example",
      SERVER_PUBLIC_URL: "https://railway.example",
      SERVER_SMTP_HOST: "smtp.example.test",
      SERVER_SMTP_FROM: "simulator@example.test",
      SERVER_ALLOWED_ORIGINS: "https://railway.example",
    });
    expect(await upgradeStatus(s.port, WS_PATH, { Host: "mcgillsimulator.com", Origin: "https://mcgillsimulator.com" })).toBe(101);
    expect(await upgradeStatus(s.port, WS_PATH, { Host: "mcgillsimulator.com", Origin: "https://evil.example" })).toBe(403);
  });

  it("closes on anything but a valid hello", async () => {
    const s = await start();
    const attempt = async (send: (ws: WebSocket) => void): Promise<number> => {
      const socket = await s.socket();
      s.rest();
      send(socket.ws);
      return socket.closed;
    };
    expect(await attempt((ws) => ws.send('{"t":"ping"}'))).toBe(WS_CLOSE.unauthorized);
    expect(await attempt((ws) => ws.send(pose(0, 0)))).toBe(WS_CLOSE.unauthorized);
    expect(await attempt((ws) => ws.send("not json"))).toBe(WS_CLOSE.policy);
    const hello = { t: "hello", v: 1, token: "A".repeat(43), room: "campus" };
    expect(await attempt((ws) => ws.send(JSON.stringify(hello)))).toBe(WS_CLOSE.unauthorized);
    expect(await attempt((ws) => ws.send(JSON.stringify({ ...hello, room: "../x" })))).toBe(WS_CLOSE.policy);
    expect(await attempt((ws) => ws.send(JSON.stringify({ ...hello, admin: true })))).toBe(WS_CLOSE.policy);
    expect(await attempt((ws) => ws.send(JSON.stringify({ ...hello, v: 2 })))).toBe(WS_CLOSE.policy);
  });

  it("closes oversized messages with 1009", async () => {
    const s = await start();
    const before = await s.socket();
    before.ws.send("x".repeat(MAX_WS_MESSAGE_BYTES + 1));
    expect(await before.closed).toBe(1009);
    const after = await s.join(await s.present());
    after.ws.send(new Uint8Array(100_000));
    expect(await after.closed).toBe(1009);
    expect((await s.request("GET", "/api/health")).status).toBe(200);
  });

  it("drops sockets that never authenticate", async () => {
    const s = await start({}, { authTimeoutMs: 50 });
    const idle = await s.socket();
    expect(await idle.closed).toBe(WS_CLOSE.authTimeout);
  });

  it("caps connections per address and new connections per minute", async () => {
    const s = await start();
    const open = [];
    for (let i = 0; i < MAX_CONNECTIONS_PER_IP; i++) open.push(await s.socket());
    expect(await upgradeStatus(s.port)).toBe(503);
    for (const socket of open) socket.ws.close();
    await Promise.all(open.map((socket) => socket.closed));
    const statuses = [];
    for (let i = 0; i < 15; i++) statuses.push(await upgradeStatus(s.port));
    expect(statuses).toContain(429);
  });

  it("disconnects floods of poses, control messages and protocol pings", async () => {
    const s = await start();
    const flood = async (send: (ws: WebSocket) => void): Promise<number> => {
      const socket = await s.join(await s.present());
      for (let i = 0; i < 60; i++) send(socket.ws);
      return socket.closed;
    };
    expect(await flood((ws) => ws.send(pose(0, 0)))).toBe(WS_CLOSE.policy);
    expect(await flood((ws) => ws.send('{"t":"ping"}'))).toBe(WS_CLOSE.policy);
    expect(await flood((ws) => ws.ping())).toBe(WS_CLOSE.policy);
  });

  it("never relays malformed poses and disconnects repeat offenders", async () => {
    const s = await start();
    const sender = await s.join(await s.present());
    const watcher = await s.join(await s.present());
    const good = pose(0, 0);
    const patched = (index: number, value: number): Uint8Array => {
      const bytes = Uint8Array.from(good);
      bytes[index] = value;
      return bytes;
    };
    const bad = [good.slice(0, 15), new Uint8Array([...good, 1]), patched(9, 1), patched(15, 65), patched(8, 3), patched(8, 0b100000)];
    for (const bytes of bad) sender.ws.send(bytes);
    sender.ws.send(good);
    await sender.sync();
    await watcher.sync();
    expect(watcher.frames).toHaveLength(1);
    for (let i = 0; i < 4; i++) sender.ws.send(bad[0]!);
    expect(await sender.closed).toBe(WS_CLOSE.policy);
  });

  it("does not crash on invalid frames", async () => {
    const s = await start();
    const socket = await s.socket();
    // An unmasked client frame breaks the protocol.
    const raw = (socket.ws as unknown as { _socket: NodeJS.WritableStream })._socket;
    raw.write(Buffer.from([0x81, 0x02, 0x68, 0x69]));
    await once(socket.ws, "close");
    expect((await s.request("GET", "/api/health")).status).toBe(200);
  });
});
