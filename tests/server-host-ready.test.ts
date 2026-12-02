/** INF-306: host readiness without deploying — config, static root, env example. */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../server/config.ts";
import { resolveStaticRoot } from "../server/static.ts";

describe("INF-306 host readiness", () => {
  it("keeps SQLite when DATABASE_URL is empty", () => {
    const config = loadConfig({ DATABASE_URL: "" });
    expect(config.databaseUrl).toBe("");
    expect(config.socialEnabled).toBe(false);
  });

  it("records DATABASE_URL without enabling social", () => {
    const config = loadConfig({ DATABASE_URL: "postgres://user:pass@host/db" });
    expect(config.databaseUrl).toBe("postgres://user:pass@host/db");
    expect(config.socialEnabled).toBe(false);
  });

  it("still refuses a non-loopback host when social is on", () => {
    const secret = "a".repeat(32);
    expect(() =>
      loadConfig({
        SERVER_SOCIAL_ENABLED: "true",
        SERVER_SECRET: secret,
        SERVER_HOST: "0.0.0.0",
        DATABASE_URL: "postgres://example",
      }),
    ).toThrow(/loopback/);
  });

  it("resolves a static root only when index.html exists", () => {
    const dir = mkdtempSync(join(tmpdir(), "inf306-static-"));
    expect(resolveStaticRoot(dir, dir)).toBeUndefined();
    writeFileSync(join(dir, "index.html"), "<!doctype html>");
    expect(resolveStaticRoot(dir, dir)).toBe(dir);
    expect(resolveStaticRoot("", dir)).toBeUndefined();
  });

  it("keeps the env example empty of secrets and connection strings", () => {
    const text = readFileSync(new URL("../server/env.example", import.meta.url), "utf8");
    expect(existsSync(new URL("../server/env.example", import.meta.url))).toBe(true);
    expect(text).toMatch(/^DATABASE_URL=$/m);
    expect(text).toMatch(/^SERVER_SECRET=$/m);
    expect(text).toMatch(/^SERVER_SOCIAL_ENABLED=$/m);
    expect(text).not.toMatch(/postgres(ql)?:\/\/[^/\s]+:[^/\s]+@/i);
    expect(text).not.toMatch(/railway\.app/i);
  });
});
