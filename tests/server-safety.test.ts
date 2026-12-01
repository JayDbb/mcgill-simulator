/** SEC-302 and SEC-303: block, report, mute, bans, moderation, audit log and a person's own data. */
import { afterEach, describe, expect, it } from "vitest";
import { hashEmail } from "../server/auth.ts";
import { WS_CLOSE } from "../src/net/protocol.ts";
import { startServer, TEST_SECRET, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
const start = async (): Promise<TestServer> => (server = await startServer());
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("block, report and mute", () => {
  it("each take one request, and blocks and mutes can be undone", async () => {
    const s = await start();
    const [me, other] = [await s.signIn(), await s.signIn()];
    const id = other.user.publicId;
    for (const kind of ["blocks", "mutes"]) {
      await s.request("PUT", `/api/me/${kind}/${id}`, { token: me.token });
      await s.request("PUT", `/api/me/${kind}/${id}`, { token: me.token });
      expect((await s.request("GET", `/api/me/${kind}`, { token: me.token })).body.users).toEqual([
        { publicId: id, displayName: other.user.displayName },
      ]);
      // Lists are private to their owner.
      expect((await s.request("GET", `/api/me/${kind}`, { token: other.token })).body.users).toEqual([]);
      await s.request("DELETE", `/api/me/${kind}/${id}`, { token: me.token });
      expect((await s.request("GET", `/api/me/${kind}`, { token: me.token })).body.users).toEqual([]);
    }
    const report = { targetPublicId: id, reasonCode: "harassment", detail: "followed me" };
    const first = await s.request("POST", "/api/reports", { token: me.token, body: report });
    const again = await s.request("POST", "/api/reports", { token: me.token, body: report });
    expect([first.status, again.status, again.body.id]).toEqual([201, 200, first.body.id]);
    const self = await s.request("POST", "/api/reports", { token: me.token, body: { ...report, targetPublicId: me.user.publicId } });
    expect(self.body.error).toBe("not-yourself");
    expect((await s.request("PUT", `/api/me/blocks/${me.user.publicId}`, { token: me.token })).status).toBe(400);
    expect((await s.request("PUT", `/api/me/blocks/${"z".repeat(22)}`, { token: me.token })).status).toBe(404);
  });
});

describe("moderation", () => {
  it("reviews a report, restricts the account and shows the audit record", async () => {
    const s = await start();
    const mod = await s.moderator();
    const reporter = await s.signIn();
    const target = await s.present();
    const socket = await s.join(target);
    const id = target.user.publicId;
    await s.request("POST", "/api/reports", { token: reporter.token, body: { targetPublicId: id, reasonCode: "hate" } });
    const [report] = (await s.request("GET", "/api/mod/reports", { token: mod.token })).body.reports;
    expect(report).toMatchObject({ targetPublicId: id, reporterPublicId: reporter.user.publicId, status: "open" });

    const body = { reasonCode: "hate", durationHours: 24, note: "first offence", reportId: report.id };
    expect((await s.request("POST", `/api/mod/users/${id}/ban`, { token: mod.token, body })).status).toBe(200);
    expect(await socket.closed).toBe(WS_CLOSE.revoked);
    expect((await s.request("GET", "/api/me", { token: target.token })).status).toBe(401);
    // Same answer as for anyone, but no link is sent.
    s.rest();
    const sent = s.mailer.sent.length;
    expect((await s.request("POST", "/api/auth/start", { body: s.startBody(target.email) })).status).toBe(202);
    expect(s.mailer.sent).toHaveLength(sent);

    const resolve = { status: "actioned", reasonCode: "hate" };
    expect((await s.request("POST", `/api/mod/reports/${report.id}/resolve`, { token: mod.token, body: resolve })).status).toBe(200);
    expect((await s.request("POST", `/api/mod/reports/${report.id}/resolve`, { token: mod.token, body: resolve })).status).toBe(404);

    const user = (await s.request("GET", `/api/mod/users/${id}`, { token: mod.token })).body;
    expect(user.restrictions).toHaveLength(1);
    expect(JSON.stringify(user)).not.toMatch(/emailHash/);
    const { events } = (await s.request("GET", `/api/mod/audit?target=${id}`, { token: mod.token })).body;
    expect(events.map((e: { action: string }) => e.action)).toEqual(["resolve-report", "ban"]);
    expect(events[1]).toMatchObject({ actor: mod.user.publicId, reasonCode: "hate", reportId: report.id, note: "first offence" });

    // The ban ends by itself.
    s.clock.now += 24 * 3_600_000;
    await s.signIn(target.email);
  });

  it("requires a reason code and an explicit duration, and writes nothing on refusal", async () => {
    const s = await start();
    const mod = await s.moderator();
    const other = await s.moderator();
    const user = await s.signIn();
    const ban = (id: string, body: unknown) => s.request("POST", `/api/mod/users/${id}/ban`, { token: mod.token, body });
    expect((await ban(user.user.publicId, { durationHours: 1 })).body.error).toBe("invalid-reason");
    expect((await ban(user.user.publicId, { durationHours: 1, reasonCode: "because" })).body.error).toBe("invalid-reason");
    for (const durationHours of [undefined, 0, -1, 1.5, "24", 9000]) {
      expect((await ban(user.user.publicId, { reasonCode: "spam", durationHours })).body.error).toBe("invalid-duration");
    }
    expect((await ban(other.user.publicId, { reasonCode: "spam", durationHours: 1 })).body.error).toBe("cannot-ban-moderator");
    const unban = await s.request("DELETE", `/api/mod/users/${user.user.publicId}/ban`, { token: mod.token, body: { reasonCode: "mistake" } });
    expect(unban.status).toBe(404);
    const events = await s.storage.auditEvents({ limit: 50 });
    expect(events.map((e) => e.action)).toEqual(["grant-moderator", "grant-moderator"]);
    expect((await s.request("GET", "/api/me", { token: user.token })).status).toBe(200);
  });

  it("only links a ban to a report about the same account", async () => {
    const s = await start();
    const mod = await s.moderator();
    const [reporter, target, other] = [await s.signIn(), await s.signIn(), await s.signIn()];
    const report = await s.request("POST", "/api/reports", {
      token: reporter.token, body: { targetPublicId: other.user.publicId, reasonCode: "spam" },
    });
    for (const reportId of [9999, report.body.id]) {
      const body = { reasonCode: "spam", durationHours: 1, reportId };
      const result = await s.request("POST", `/api/mod/users/${target.user.publicId}/ban`, { token: mod.token, body });
      expect([reportId, result.status, result.body.error]).toEqual([reportId, 400, "invalid-report"]);
    }
    expect((await s.request("GET", "/api/me", { token: target.token })).status).toBe(200);
  });

  it("keeps a ban after account deletion until a moderator lifts it", async () => {
    const s = await start();
    const mod = await s.moderator();
    const user = await s.signIn();
    const id = user.user.publicId;
    // Ask for a link before the ban: it must stop working.
    s.rest();
    await s.request("POST", "/api/auth/start", { body: s.startBody(user.email) });
    const pending = s.linkToken();
    await s.request("POST", `/api/mod/users/${id}/ban`, { token: mod.token, body: { reasonCode: "threat", durationHours: null } });
    expect((await s.request("POST", "/api/auth/verify", { body: { token: pending } })).status).toBe(401);
    await s.storage.deleteUser((await s.storage.userByPublicId(id))!.id);
    await expect(s.signIn(user.email)).rejects.toThrow();
    s.rest();
    const lifted = await s.request("DELETE", `/api/mod/users/${id}/ban`, { token: mod.token, body: { reasonCode: "appeal-upheld" } });
    expect(lifted.status).toBe(200);
    expect((await s.signIn(user.email)).user.publicId).not.toBe(id);
  });

  it("resets an abusive name and takes effect for a revoked moderator", async () => {
    const s = await start();
    const mod = await s.moderator();
    const user = await s.signIn();
    await s.request("PATCH", "/api/me", { token: user.token, body: { displayName: "Rude Name" } });
    const path = `/api/mod/users/${user.user.publicId}/reset-name`;
    expect((await s.request("POST", path, { token: mod.token, body: { reasonCode: "hate" } })).status).toBe(200);
    expect((await s.request("GET", "/api/me", { token: user.token })).body.user.displayName).toMatch(/^Visitor /);
    const record = await s.storage.userByPublicId(mod.user.publicId);
    await s.storage.setRole(record!.publicId, "user", {
      at: s.clock.now, actor: "cli", action: "revoke-moderator", targetPublicId: record!.publicId, reasonCode: null, reportId: null, note: "",
    });
    expect((await s.request("GET", "/api/mod/audit", { token: mod.token })).status).toBe(403);
  });
});

describe("a person's own data", () => {
  it("exports it and deletes it", async () => {
    const s = await start();
    const [me, other] = [await s.signIn(), await s.signIn()];
    await s.request("PUT", `/api/me/blocks/${other.user.publicId}`, { token: me.token });
    await s.request("POST", "/api/reports", { token: me.token, body: { targetPublicId: other.user.publicId, reasonCode: "spam" } });
    const data = (await s.request("GET", "/api/me/export", { token: me.token })).body;
    expect(data.account.publicId).toBe(me.user.publicId);
    expect([data.blocks.length, data.reportsFiled.length]).toEqual([1, 1]);
    expect(JSON.stringify(data)).not.toMatch(/emailHash|tokenHash/);

    expect((await s.request("DELETE", "/api/me", { token: me.token })).status).toBe(200);
    expect((await s.request("GET", "/api/me", { token: me.token })).status).toBe(401);
    expect(await s.storage.userByEmailHash(hashEmail(TEST_SECRET, me.email))).toBeNull();
    const [report] = await s.storage.reports("open", 10, 0);
    expect(report).toMatchObject({ reporterPublicId: null, targetPublicId: other.user.publicId });
  });
});
