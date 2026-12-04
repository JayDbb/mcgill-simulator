import { afterEach, describe, expect, it } from "vitest";
import { ANALYTICS_SCHEMA_VERSION } from "../src/analytics/types.ts";
import { startServer, type TestServer } from "./server-helpers.ts";

describe("analytics API", () => {
  let server: TestServer | undefined;
  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it("returns 503 when analytics is off", async () => {
    server = await startServer({ SERVER_ANALYTICS_ENABLED: "false" });
    const refused = await server.request("POST", "/api/analytics/collect", {
      body: {
        traffic: "public",
        events: [{
          id: "a", name: "visit", schemaVersion: ANALYTICS_SCHEMA_VERSION, time: server.clock.now,
          sessionId: "session-off-0001", appVersion: "0", category: "funnel", props: {},
        }],
      },
    });
    expect(refused.status).toBe(503);
    expect(refused.body.error).toBe("analytics-disabled");
  });

  it("stores a played session and returns zeros for an empty range", async () => {
    server = await startServer({ SERVER_ANALYTICS_ENABLED: "true" });
    const now = server.clock.now;
    const collect = await server.request("POST", "/api/analytics/collect", {
      body: {
        traffic: "public",
        events: [
          {
            id: "a", name: "visit", schemaVersion: ANALYTICS_SCHEMA_VERSION, time: now,
            sessionId: "session-play-0001", appVersion: "0", category: "funnel", props: {},
          },
          {
            id: "b", name: "play_started", schemaVersion: ANALYTICS_SCHEMA_VERSION, time: now + 1,
            sessionId: "session-play-0001", appVersion: "0", category: "session", props: {},
          },
          {
            id: "c", name: "first_real_action", schemaVersion: ANALYTICS_SCHEMA_VERSION, time: now + 2,
            sessionId: "session-play-0001", appVersion: "0", category: "funnel", props: { kind: "walk" },
          },
        ],
      },
    });
    expect(collect.status).toBe(202);

    const mod = await server.moderator();
    const overview = await server.request("GET", `/api/mod/analytics?section=overview&from=${now - 1000}&to=${now + 10_000}`, {
      token: mod.token,
    });
    expect(overview.status).toBe(200);
    expect(overview.body.overview.visitors).toBe(1);
    expect(overview.body.overview.players).toBe(1);

    const empty = await server.request("GET", `/api/mod/analytics?section=overview&from=${now - 100_000}&to=${now - 50_000}`, {
      token: mod.token,
    });
    expect(empty.status).toBe(200);
    expect(empty.body.overview.visitors).toBe(0);
    expect(empty.body.overview.players).toBe(0);
  });

  it("returns 401 signed-out and 403 for a non-moderator", async () => {
    server = await startServer({ SERVER_ANALYTICS_ENABLED: "true" });
    const signedOut = await server.request("GET", "/api/mod/analytics");
    expect(signedOut.status).toBe(401);

    const user = await server.signIn("player@example.com");
    const forbidden = await server.request("GET", "/api/mod/analytics", { token: user.token });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error).toBe("forbidden");
  });

  it("accepts SERVER_ADMIN_TOKEN without a moderator session", async () => {
    const adminToken = "admin-token-".padEnd(40, "z");
    server = await startServer({
      SERVER_ANALYTICS_ENABLED: "true",
      SERVER_SOCIAL_ENABLED: "",
      SERVER_ADMIN_TOKEN: adminToken,
    });
    const denied = await server.request("GET", "/api/mod/analytics", { token: "wrong-token-".padEnd(40, "x") });
    expect(denied.status).toBe(503);

    const ok = await server.request("GET", "/api/mod/analytics?section=overview", { token: adminToken });
    expect(ok.status).toBe(200);
    expect(ok.body.overview.visitors).toBe(0);
  });
});
