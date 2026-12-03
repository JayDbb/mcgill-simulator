/** INF-306: host readiness without deploying — config, static root, env example. */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfig } from "../server/config.ts";
import { resolveStaticRoot } from "../server/static.ts";
import { startServer, type TestServer } from "./server-helpers.ts";

const SECRET = "a".repeat(32);
const PUBLIC_URL = "https://example.invalid";

let live: TestServer | undefined;
afterEach(async () => {
  await live?.close();
  live = undefined;
});

describe("INF-306 host readiness", () => {
  it("keeps SQLite when DATABASE_URL is empty", () => {
    const config = loadConfig({ DATABASE_URL: "" });
    expect(config.databaseUrl).toBe("");
    expect(config.socialEnabled).toBe(false);
    expect(config.publicHost).toBe(false);
  });

  it("records DATABASE_URL without enabling social", () => {
    const config = loadConfig({ DATABASE_URL: "postgres://user:pass@host/db" });
    expect(config.databaseUrl).toBe("postgres://user:pass@host/db");
    expect(config.socialEnabled).toBe(false);
  });

  it("still refuses a non-loopback host when social is on and the public flag is unset", () => {
    expect(() =>
      loadConfig({
        SERVER_SOCIAL_ENABLED: "true",
        SERVER_SECRET: SECRET,
        SERVER_HOST: "0.0.0.0",
        DATABASE_URL: "postgres://example",
      }),
    ).toThrow(/loopback/);
  });

  it("listens on 0.0.0.0 with Railway PORT when SERVER_PUBLIC_HOST is true", () => {
    const config = loadConfig({
      SERVER_PUBLIC_HOST: "true",
      SERVER_SOCIAL_ENABLED: "true",
      SERVER_SECRET: SECRET,
      DATABASE_URL: "postgres://example",
      SERVER_PUBLIC_URL: PUBLIC_URL,
      SERVER_SMTP_HOST: "smtp.example.test",
      SERVER_SMTP_FROM: "simulator@example.test",
      PORT: "3456",
      SERVER_PORT: "",
    });
    expect(config.publicHost).toBe(true);
    expect(config.host).toBe("0.0.0.0");
    expect(config.port).toBe(3456);
    expect(config.publicUrl).toBe(PUBLIC_URL);
    expect(config.socialEnabled).toBe(true);
  });

  it("prefers SERVER_PORT over Railway PORT on a public host", () => {
    const config = loadConfig({
      SERVER_PUBLIC_HOST: "true",
      SERVER_SOCIAL_ENABLED: "true",
      SERVER_SECRET: SECRET,
      DATABASE_URL: "postgres://example",
      SERVER_PUBLIC_URL: PUBLIC_URL,
      SERVER_SMTP_HOST: "smtp.example.test",
      SERVER_SMTP_FROM: "simulator@example.test",
      PORT: "3456",
      SERVER_PORT: "9001",
    });
    expect(config.port).toBe(9001);
  });

  it.each([
    [{}, /SERVER_SOCIAL_ENABLED/],
    [{ SERVER_SOCIAL_ENABLED: "true" }, /SERVER_SECRET/],
    [{ SERVER_SOCIAL_ENABLED: "true", SERVER_SECRET: SECRET }, /DATABASE_URL/],
    [
      { SERVER_SOCIAL_ENABLED: "true", SERVER_SECRET: SECRET, DATABASE_URL: "postgres://example" },
      /SERVER_PUBLIC_URL/,
    ],
    [
      { SERVER_SOCIAL_ENABLED: "true", SERVER_SECRET: SECRET, DATABASE_URL: "postgres://example", SERVER_PUBLIC_URL: PUBLIC_URL },
      /SERVER_SMTP_HOST/,
    ],
    [
      {
        SERVER_SOCIAL_ENABLED: "true",
        SERVER_SECRET: SECRET,
        DATABASE_URL: "postgres://example",
        SERVER_PUBLIC_URL: "http://example.invalid",
        SERVER_SMTP_HOST: "smtp.example.test",
        SERVER_SMTP_FROM: "simulator@example.test",
      },
      /https/,
    ],
  ])("refuses to boot when SERVER_PUBLIC_HOST=true and a requirement is missing %#", (partial, pattern) => {
    expect(() =>
      loadConfig({
        SERVER_PUBLIC_HOST: "true",
        ...partial,
      }),
    ).toThrow(pattern);
  });

  it("resolves a static root only when index.html exists", () => {
    const dir = mkdtempSync(join(tmpdir(), "inf306-static-"));
    expect(resolveStaticRoot(dir, dir)).toBeUndefined();
    writeFileSync(join(dir, "index.html"), "<!doctype html>");
    expect(resolveStaticRoot(dir, dir)).toBe(dir);
    expect(resolveStaticRoot("", dir)).toBeUndefined();
  });

  it("allows public sign-in when SMTP is configured and still welcomes guests", async () => {
    live = await startServer({
      SERVER_PUBLIC_HOST: "true",
      DATABASE_URL: "postgres://example",
      SERVER_PUBLIC_URL: PUBLIC_URL,
      SERVER_SMTP_HOST: "smtp.example.test",
      SERVER_SMTP_FROM: "simulator@example.test",
    });
    expect(live.config.publicHost).toBe(true);
    expect(live.config.host).toBe("0.0.0.0");
    const started = await live.request("POST", "/api/auth/start", { body: live.startBody("a@mcgill.ca") });
    expect(started.status).toBe(202);
    expect(live.mailer.sent).toHaveLength(1);
    const verified = await live.request("POST", "/api/auth/verify", { body: { token: live.linkToken() } });
    expect(verified).toMatchObject({ status: 200, body: { user: { role: "user" } } });
    const guest = await live.socket({ Origin: PUBLIC_URL });
    guest.sendJson({ t: "hello", v: 1, token: "", room: "campus" });
    expect(await guest.next()).toMatchObject({ t: "welcome", room: "campus" });
  });

  it("checks in the Railway autodeploy build and start, with no secrets", () => {
    const text = readFileSync(new URL("../railway.toml", import.meta.url), "utf8");
    expect(text).toMatch(/buildCommand\s*=\s*"npm run build"/);
    expect(text).toMatch(/startCommand\s*=\s*"npm run start"/);
    expect(text).toMatch(/healthcheckPath\s*=\s*"\/api\/mp\/status"/);
    expect(text).not.toMatch(/postgres(ql)?:\/\//i);
    expect(text).not.toMatch(/SECRET|TOKEN|PASSWORD/i);
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      scripts: { start: string };
    };
    expect(pkg.scripts.start).toBe("SERVER_STATIC_ROOT=dist node server/main.ts");
  });

  it("keeps the env example empty of secrets and connection strings", () => {
    const text = readFileSync(new URL("../server/env.example", import.meta.url), "utf8");
    expect(existsSync(new URL("../server/env.example", import.meta.url))).toBe(true);
    expect(text).toMatch(/^DATABASE_URL=$/m);
    expect(text).toMatch(/^SERVER_SECRET=$/m);
    expect(text).toMatch(/^SERVER_SOCIAL_ENABLED=$/m);
    expect(text).toMatch(/^SERVER_PUBLIC_HOST=$/m);
    expect(text).toMatch(/^SERVER_PUBLIC_URL=$/m);
    expect(text).toMatch(/^SERVER_STATIC_ROOT=$/m);
    expect(text).toMatch(/^SERVER_PORT=$/m);
    expect(text).not.toMatch(/postgres(ql)?:\/\/[^/\s]+:[^/\s]+@/i);
    expect(text).not.toMatch(/railway\.app/i);
  });
});
