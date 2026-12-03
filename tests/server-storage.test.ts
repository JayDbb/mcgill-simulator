/** Storage, retention, backup, and checks that the server stays separate from the offline client. */
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashEmail, hashToken } from "../server/auth.ts";
import { backupDatabase } from "../server/backup.ts";
import { BACKUP_KEEP_MS, DAY_MS, RETENTION } from "../server/retention.ts";
import { SqliteStorage } from "../server/storage/sqlite.ts";
import type { NewAudit, User } from "../server/storage/types.ts";
import { startServer, TEST_SECRET } from "./server-helpers.ts";

const NOW = Date.UTC(2026, 11, 1);
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mcgill-server-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function account(n: number, lastSeenAt: number, role: User["role"] = "user"): Omit<User, "id"> {
  return {
    publicId: `public-${n}`.padEnd(22, "x"),
    emailHash: `hash-${n}`,
    displayName: `Person ${n}`,
    role,
    mcgillEligibility: "unverified",
    presenceOptIn: false,
    policyVersion: "test",
    ageAttestedAt: lastSeenAt,
    createdAt: lastSeenAt,
    lastSeenAt,
  };
}

const audit = (at: number): NewAudit => ({
  at, actor: "cli", action: "ban", targetPublicId: "target", reasonCode: "spam", reportId: null, note: "",
});

describe("retention", () => {
  it("deletes each kind of record at its limit and keeps newer ones", async () => {
    const storage = new SqliteStorage(":memory:");
    // "old" is exactly at the limit; "new" is one millisecond inside it.
    for (const [i, age] of [0, -1].entries()) {
      const shift = age === 0 ? 0 : 1;
      const stale = await storage.findOrCreateUser(account(10 + i, NOW - RETENTION.inactiveAccountMs + shift));
      const user = await storage.findOrCreateUser(account(20 + i, NOW));
      await storage.putLoginToken({
        tokenHash: `login-${i}`, emailHash: `e-${i}`, mcgillEligibility: "unverified",
        policyVersion: "test", createdAt: NOW, expiresAt: NOW + shift,
      });
      await storage.createSession({
        tokenHash: `idle-${i}`, userId: user.id, createdAt: NOW, lastUsedAt: NOW - RETENTION.sessionIdleMs + shift, expiresAt: NOW + DAY_MS,
      });
      const report = async (createdAt: number, detail: string) =>
        storage.addReport({
          reporterPublicId: user.publicId, targetPublicId: `${stale.publicId}-${detail}`, targetName: "n",
          reasonCode: "spam", detail, createdAt,
        });
      await report(NOW - RETENTION.openReportMs + shift, `open-${i}`);
      const closed = await report(NOW - RETENTION.closedReportMs - DAY_MS, `closed-${i}`);
      await storage.resolveReport(closed.id, "dismissed", NOW - RETENTION.closedReportMs + shift, audit(NOW - RETENTION.auditMs + shift));
      await storage.ban(
        {
          emailHash: `ban-${i}`, userPublicId: `banned-${i}`, reasonCode: "spam", createdAt: NOW - 2 * RETENTION.endedBanMs,
          expiresAt: NOW - RETENTION.endedBanMs + shift,
        },
        audit(NOW),
      );
    }
    await storage.ban(
      { emailHash: "forever", userPublicId: "banned-forever", reasonCode: "threat", createdAt: 0, expiresAt: null },
      audit(NOW),
    );
    const moderator = await storage.findOrCreateUser(account(30, 0, "moderator"));

    expect(await storage.runRetention(NOW, RETENTION)).toEqual({
      loginTokens: 1, sessions: 1, reports: 2, auditEvents: 1, bans: 1, accounts: 1,
    });
    expect((await storage.reports("open", 10, 0)).map((r) => r.detail)).toEqual(["open-1"]);
    expect((await storage.reports("dismissed", 10, 0)).map((r) => r.detail)).toEqual(["closed-1"]);
    expect(await storage.userByPublicId(account(10, 0).publicId)).toBeNull();
    expect(await storage.userByPublicId(account(11, 0).publicId)).not.toBeNull();
    expect(await storage.userByPublicId(moderator.publicId)).not.toBeNull();
    expect(await storage.restrictionsFor("banned-forever")).toHaveLength(1);
    expect(await storage.runRetention(NOW, RETENTION)).toMatchObject({ reports: 0, accounts: 0 });
    await storage.close();
  });

  it("keeps what a decision used for at least a year after it (P-39.1 s. 11)", async () => {
    const year = 365 * DAY_MS;
    expect(RETENTION.closedReportMs).toBeGreaterThanOrEqual(year);
    const storage = new SqliteStorage(":memory:");
    const filed = NOW - RETENTION.openReportMs - DAY_MS;
    const report = async (detail: string) =>
      storage.addReport({
        reporterPublicId: "reporter", targetPublicId: detail, targetName: "n", reasonCode: "spam", detail, createdAt: filed,
      });
    const cited = await report("cited");
    await report("uncited");
    // A ban cites a report that nobody resolved.
    await storage.ban(
      { emailHash: "e", userPublicId: "cited", reasonCode: "spam", createdAt: NOW - DAY_MS, expiresAt: null },
      { ...audit(NOW - DAY_MS), reportId: cited.id },
    );
    await storage.runRetention(NOW, RETENTION);
    expect((await storage.reports("open", 10, 0)).map((r) => r.detail)).toEqual(["cited"]);
    await storage.runRetention(NOW - DAY_MS + year, RETENTION);
    expect(await storage.reports("open", 10, 0)).toEqual([]);
    await storage.close();
  });

  it("matches the published schedule", () => {
    const schedule = readFileSync("docs/policy/retention-schedule.md", "utf8");
    const rows: [string, number][] = [
      ["sessionIdleMs", RETENTION.sessionIdleMs],
      ["closedReportMs", RETENTION.closedReportMs],
      ["openReportMs", RETENTION.openReportMs],
      ["auditMs", RETENTION.auditMs],
      ["endedBanMs", RETENTION.endedBanMs],
      ["inactiveAccountMs", RETENTION.inactiveAccountMs],
      ["deviceIdleMs", RETENTION.deviceIdleMs!],
      ["BACKUP_KEEP_MS", BACKUP_KEEP_MS],
    ];
    for (const [name, ms] of rows) expect(schedule).toMatch(new RegExp(`\\| ${ms / DAY_MS} days \\| \`${name}\` \\|`));
  });

  it("runs when `node server/main.ts` starts in production mode, with social features off", async () => {
    const path = join(dir, "social.db");
    const before = new SqliteStorage(path);
    await before.findOrCreateUser(account(1, 0));
    await before.close();
    const child = spawn(process.execPath, ["server/main.ts"], {
      env: { PATH: process.env.PATH, NODE_ENV: "production", SERVER_PORT: "0", SERVER_DB_PATH: path, SERVER_BACKUP_DIR: join(dir, "b") },
    });
    const [line] = (await once(child.stdout, "data")) as [Buffer];
    expect(String(line)).toContain("social features OFF");
    child.kill("SIGTERM");
    expect((await once(child, "exit"))[0]).toBe(0);
    const after = new SqliteStorage(path);
    expect(await after.userByEmailHash("hash-1")).toBeNull();
    await after.close();
  }, 20_000);

  it("shuts down cleanly on a signal sent the moment it reports listening", async () => {
    // Sends SIGTERM from inside the log call, so there is no timing luck.
    const preload = `const log = console.log; console.log = (...a) => { log(...a);
      if (String(a[0]).startsWith("server listening")) process.kill(process.pid, "SIGTERM"); };`;
    const child = spawn(
      process.execPath,
      ["--import", `data:text/javascript,${encodeURIComponent(preload)}`, "server/main.ts"],
      { env: { PATH: process.env.PATH, SERVER_PORT: "0", SERVER_DB_PATH: join(dir, "s.db"), SERVER_BACKUP_DIR: join(dir, "b") } },
    );
    expect(await once(child, "exit")).toEqual([0, null]);
  }, 20_000);
});

describe("what is stored", () => {
  it("keeps no email address, token or position in the database", async () => {
    const server = await startServer();
    const user = await server.present();
    await server.request("POST", "/api/auth/start", { body: server.startBody("pending@example.test") });
    const pending = server.linkToken();
    const path = join(dir, "dump.db");
    await server.storage.backup(path);
    const bytes = readFileSync(path).toString("latin1");
    await server.close();
    expect(bytes).toContain(hashEmail(TEST_SECRET, user.email));
    expect(bytes).toContain(hashToken(user.token));
    for (const secret of [user.email, "pending@example.test", user.token, pending, TEST_SECRET]) {
      expect(bytes).not.toContain(secret);
    }
    const db = new DatabaseSync(path, { readOnly: true });
    const columns = db.prepare("SELECT m.name || '.' || p.name AS c FROM sqlite_master m, pragma_table_info(m.name) p WHERE m.type = 'table'").all();
    db.close();
    expect(JSON.stringify(columns)).not.toMatch(/"c":"\w+\.(email|ip|x|y|z|position)"/);
  });

  it("does not allow audit events to be edited", async () => {
    const path = join(dir, "social.db");
    const storage = new SqliteStorage(path);
    await storage.setRole("nobody", "user", audit(NOW));
    await storage.close();
    const db = new DatabaseSync(path);
    expect(() => db.exec("UPDATE audit_events SET note = 'edited'")).toThrow(/cannot be changed/);
    db.close();
    expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  it("has the same tables and columns in the PostgreSQL schema", () => {
    const tables = (file: string) =>
      [...readFileSync(`server/storage/${file}`, "utf8").matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(\n([\s\S]*?)\n\);/g)].map(
        ([, name, body]) => [name, body!.split("\n").map((line) => line.trim().split(" ")[0])],
      );
    expect(tables("schema.sqlite.sql")).toHaveLength(12);
    expect(tables("schema.postgres.sql")).toEqual(tables("schema.sqlite.sql"));
  });
});

describe("backup", () => {
  it("writes a restorable private copy and prunes only old backups", async () => {
    const storage = new SqliteStorage(join(dir, "social.db"));
    await storage.findOrCreateUser(account(1, NOW));
    const backups = join(dir, "backups");
    const first = await backupDatabase(storage, backups, NOW);
    const unrelated = join(backups, "keep-me.txt");
    writeFileSync(unrelated, "x");
    const longAgo = new Date(NOW - BACKUP_KEEP_MS - DAY_MS);
    utimesSync(first.path, longAgo, longAgo);
    utimesSync(unrelated, longAgo, longAgo);
    const second = await backupDatabase(storage, backups, NOW + 1);
    await storage.close();
    expect(second.pruned).toBe(1);
    expect(existsSync(first.path)).toBe(false);
    expect(readdirSync(backups)).toHaveLength(2);
    expect(statSync(second.path).mode & 0o777).toBe(0o600);
    const restored = new SqliteStorage(second.path);
    expect(await restored.userByEmailHash("hash-1")).toMatchObject({ displayName: "Person 1" });
    await restored.close();
  });
});

describe("offline play does not depend on the server", () => {
  const files = (root: string): string[] =>
    readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts")).map((f) => join(root, f));

  // SEC-302.3 / FEAT-301+: social modules stay off by default. Client may import
  // src/net and src/ui/social, but must never import server/ from the browser tree.
  const dialog = join("src", "ui", "social");
  const net = join("src", "net");
  const allowedNetImporters = new Set([
    join("src", "main.ts"),
    join("src", "ui", "titleOnline.ts"),
    // Online tab controls for one player per device (FEAT-309); types and client calls only.
    join("src", "ui", "deviceSettings.ts"),
    join("src", "activities", "remoteSnowballs.ts"),
    // Opt-in analytics beacon: posts to /api/analytics/collect, never imports the server.
    join("src", "analytics", "client.ts"),
  ]);

  it("has no client code outside social/net that imports the server, or opens sockets/endpoints", () => {
    const client = files("src").filter((f) => !f.startsWith(net) && !f.startsWith(dialog) && !allowedNetImporters.has(f));
    expect(client.length).toBeGreaterThan(20);
    for (const file of client) {
      expect([file, /from "[./]*(server|net)\/|\/api\/|new WebSocket/.exec(readFileSync(file, "utf8"))?.[0]]).toEqual([file, undefined]);
    }
    for (const file of [...files(net), ...files(dialog), ...allowedNetImporters]) {
      expect([file, /from "[./]*server\//.exec(readFileSync(file, "utf8"))?.[0]]).toEqual([file, undefined]);
    }
  });

  it("keeps social UI imports limited to main, locale and title online helpers", () => {
    const imports = files("src").filter((f) => !f.startsWith(dialog)).flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/^import .*["'][^"']*social\/[^"']*["'];$/gm)].map((m) => `${file}: ${m[0]}`));
    expect(imports.sort()).toEqual([
      `${join("src", "main.ts")}: import { NotesView } from "./ui/social/notesView.ts";`,
      `${join("src", "main.ts")}: import { PeerAvatarPool } from "./ui/social/peerAvatars.ts";`,
      `${join("src", "main.ts")}: import { formatHopBoard, fetchHopBoard, submitHopRun } from "./ui/social/hopBoard.ts";`,
      `${join("src", "main.ts")}: import { mountChatPanel } from "./ui/social/chatPanel.ts";`,
      `${join("src", "main.ts")}: import { mountSocial } from "./ui/social/panel.ts";`,
      `${join("src", "main.ts")}: import { nearestTagTarget } from "./ui/social/tagClient.ts";`,
      `${join("src", "net", "notesClient.ts")}: import type { NoteMarker } from "../ui/social/notesView.ts";`,
      `${join("src", "ui", "locale.ts")}: import { socialEnglish, socialFrench } from "./social/strings.ts";`,
      `${join("src", "ui", "titleOnline.ts")}: import { isLoopbackHost, loadSocialConfig, loopbackOrigin, pagePresenceOrigin } from "./social/config.ts";`,
    ].sort());
  });

  it("keeps the shared protocol free of server and Node imports", () => {
    expect(readFileSync("src/net/protocol.ts", "utf8")).not.toMatch(/^import /m);
  });
});
