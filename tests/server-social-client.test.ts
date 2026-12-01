/** SEC-302.3 and SEC-303.1: the game's account and safety client against a real local server. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import { createRequest, type SocialRequest } from "../src/ui/social/api.ts";
import { SocialController } from "../src/ui/social/controller.ts";
import { Roster, type SocketLike } from "../src/ui/social/roster.ts";
import { ORIGIN, startServer, type TestServer } from "./server-helpers.ts";
import { installStorage } from "./social-helpers.ts";

let server: TestServer;
let storage: ReturnType<typeof installStorage>;
const rosters: Roster[] = [];
/** Every request the client made: method and full URL. */
let sent: string[];
let logged: string[];

beforeEach(async () => {
  storage = installStorage();
  sent = [];
  logged = [];
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation((...args) => void logged.push(args.join(" ")));
  }
  server = await startServer();
});
afterEach(async () => {
  for (const roster of rosters.splice(0)) roster.leave();
  await server.close();
  vi.restoreAllMocks();
});

/** As the browser would: the real client, plus the Origin header that the browser adds. */
const connect = (origin: string): SocialRequest =>
  createRequest(origin, (url, init) => {
    sent.push(`${init?.method} ${String(url)}`);
    return fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), Origin: ORIGIN } });
  });

const client = (): SocialController => new SocialController(connect);

async function signedIn(email = "player@example.test"): Promise<SocialController> {
  const controller = client();
  await controller.enable(server.base);
  server.rest();
  expect(await controller.requestLink(email, true)).toBe(true);
  expect(await controller.signIn(server.mailer.sent.at(-1)!.link)).toBe(true);
  return controller;
}

const works = async (token: string): Promise<boolean> => (await server.request("GET", "/api/me", { token })).status === 200;

describe("sessions and sign out", () => {
  it("contacts the server only once turned on, then signs in with the pasted link", async () => {
    const controller = client();
    await controller.refresh();
    expect(sent).toEqual([]);
    await controller.enable(server.base);
    expect(sent).toEqual([`GET ${server.base}/api/health`]);
    expect(controller.state()).toMatchObject({ phase: "signed-out", notice: null });

    await controller.requestLink("player@example.test", true);
    const link = server.mailer.sent.at(-1)!.link;
    await controller.signIn(link);
    const token = controller.sessionToken()!;
    expect(controller.state()).toMatchObject({ phase: "signed-in", user: { mcgillEligibility: "unverified", presenceOptIn: false } });
    expect(await works(token)).toBe(true);

    // No token or address in a URL, in permanent storage or in a log.
    const linkToken = link.split("#signin=")[1]!;
    for (const secret of [token, linkToken, "player@example.test"]) {
      expect(sent.join("\n")).not.toContain(secret);
      expect(storage.local.dump()).not.toContain(secret);
      expect(logged.join("\n")).not.toContain(secret);
    }
    // A used link does not work again.
    const other = client();
    await controller.signOut();
    await other.enable(server.base);
    expect(await other.signIn(link)).toBe(false);
    expect(other.state().notice).toEqual({ message: "socialErrorLink", error: true });
  });

  it("keeps the session over a reload and ends it on the server at sign out", async () => {
    const first = await signedIn();
    const token = first.sessionToken()!;
    const reloaded = client();
    await reloaded.refresh();
    expect(reloaded.state().phase).toBe("signed-in");

    expect(await reloaded.signOut()).toBe(true);
    expect(reloaded.state()).toMatchObject({ phase: "signed-out", user: null, notice: { message: "socialSignedOut" } });
    expect(reloaded.sessionToken()).toBeNull();
    expect(storage.session.dump()).not.toContain(token);
    expect(await works(token)).toBe(false);
  });

  it("signs out every session", async () => {
    const here = await signedIn();
    const mine = here.sessionToken()!;
    const elsewhere = (await server.signIn("player@example.test")).token;
    expect(await here.signOutEverywhere()).toBe(true);
    expect([await works(mine), await works(elsewhere)]).toEqual([false, false]);
    expect(here.state().phase).toBe("signed-out");
  });

  it("notices a session ended elsewhere", async () => {
    const controller = await signedIn();
    await server.request("POST", "/api/auth/logout", { token: controller.sessionToken()! });
    expect(await controller.saveProfile({ displayName: "Someone" })).toBe(false);
    expect(controller.state()).toMatchObject({ phase: "signed-out", notice: { message: "socialSessionEnded", error: true } });
    expect(storage.session.dump()).toBe("[]");
  });

  it("forgets the session when the server cannot be reached, and says it was not confirmed", async () => {
    const controller = await signedIn();
    await server.app.close();
    expect(await controller.signOutEverywhere()).toBe(false);
    // Kept, so that signing out everywhere can be tried again.
    expect(controller.state()).toMatchObject({ phase: "signed-in", notice: { message: "socialErrorUnreachable" } });
    expect(await controller.signOut()).toBe(false);
    expect(controller.state()).toMatchObject({ phase: "signed-out", notice: { message: "socialLogoutUnconfirmed", error: true } });
    expect(storage.session.dump()).toBe("[]");
    // The helper closes again; give it a server that is open.
    server = await startServer();
  });

  it("ends the session when turned off, and then stays silent", async () => {
    const controller = await signedIn();
    const token = controller.sessionToken()!;
    await controller.disable();
    expect(await works(token)).toBe(false);
    const count = sent.length;
    await controller.refresh();
    await client().refresh();
    expect(sent.length).toBe(count);
    expect(controller.state().phase).toBe("off");
  });

  it("leaves no session behind when turned off while signing in", async () => {
    const controller = client();
    await controller.enable(server.base);
    await controller.requestLink("player@example.test", true);
    const signing = controller.signIn(server.mailer.sent.at(-1)!.link);
    await controller.disable();
    expect(await signing).toBe(false);
    expect(controller.state()).toMatchObject({ phase: "off", busy: false, user: null });
    expect(storage.session.dump()).toBe("[]");
    expect(sent.at(-1)).toBe(`POST ${server.base}/api/auth/logout`);
  });

  it("never sends a session to another server", async () => {
    const controller = await signedIn();
    const token = controller.sessionToken()!;
    // As if the stored address were changed under the saved session.
    localStorage.setItem("mcgill.social.v1", JSON.stringify({ enabled: true, serverUrl: `http://localhost:${server.port}` }));
    const authorizations: unknown[] = [];
    const moved = new SocialController((origin) => createRequest(origin, async (_url, init) => {
      authorizations.push((init?.headers as Record<string, string>).Authorization);
      return new Response('{"ok":true,"social":true}');
    }));
    await moved.refresh();
    expect(authorizations).toEqual([undefined]);
    expect(JSON.stringify(authorizations)).not.toContain(token);
  });

  it("changes the name, exports the data and deletes the account", async () => {
    const controller = await signedIn();
    const token = controller.sessionToken()!;
    expect(await controller.saveProfile({ displayName: "<b>x</b>" })).toBe(false);
    expect(controller.state().notice?.message).toBe("socialErrorName");
    expect(await controller.saveProfile({ displayName: "McGill staff" })).toBe(false);
    expect(controller.state().notice?.message).toBe("socialErrorReserved");
    expect(await controller.saveProfile({ displayName: "Snow Walker" })).toBe(true);
    const exported = (await controller.exportData())!;
    expect(JSON.parse(exported).account.displayName).toBe("Snow Walker");
    expect(exported).not.toContain(token);
    expect(await controller.deleteAccount()).toBe(true);
    expect(await works(token)).toBe(false);
    expect(controller.state()).toMatchObject({ phase: "signed-out", notice: { message: "socialDeleted" } });
  });

  it("explains a server with social features off, and bad input", async () => {
    const off = await startServer({ SERVER_SOCIAL_ENABLED: "", SERVER_SECRET: "" });
    const controller = client();
    await controller.enable(off.base);
    expect(controller.state().notice).toEqual({ message: "socialErrorDisabled", error: true });
    await controller.requestLink("a@example.test", true);
    expect(controller.state().notice?.message).toBe("socialErrorDisabled");
    await off.close();

    await controller.enable("https://example.com");
    expect(controller.state().notice?.message).toBe("socialBadUrl");
    await controller.enable(server.base);
    const count = sent.length;
    await controller.requestLink("a@example.test", false);
    expect(controller.state().notice?.message).toBe("socialErrorAge");
    await controller.signIn("nonsense");
    expect(controller.state().notice?.message).toBe("socialErrorLink");
    expect(sent.length).toBe(count);
    await controller.requestLink("not-an-address", true);
    expect(controller.state().notice?.message).toBe("socialErrorEmail");
  });
});

describe("browser access (CORS)", () => {
  const preflight = (origin: string) =>
    fetch(`${server.base}/api/me`, {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "PATCH", "Access-Control-Request-Headers": "authorization,content-type" },
    });

  it("answers the preflight of an allowed origin only, without allowing cookies", async () => {
    const allowed = await preflight(ORIGIN);
    expect(allowed.status).toBe(204);
    expect(allowed.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(allowed.headers.get("access-control-allow-headers")).toBe("Authorization, Content-Type");
    expect(allowed.headers.get("access-control-allow-methods")).toContain("PATCH");
    expect(allowed.headers.get("access-control-allow-credentials")).toBeNull();
    expect(allowed.headers.get("vary")).toBe("Origin");
    for (const origin of ["http://evil.example", "null", "http://localhost:5174"]) {
      const refused = await preflight(origin);
      expect(refused.ok).toBe(false);
      expect(refused.headers.get("access-control-allow-origin")).toBeNull();
      expect(refused.headers.get("access-control-allow-methods")).toBeNull();
    }
  });

  it("lets the allowed origin read answers, including errors", async () => {
    const refused = await server.request("GET", "/api/me", { headers: { Origin: ORIGIN } });
    expect(refused.status).toBe(401);
    expect(refused.headers.get("access-control-allow-origin")).toBe(ORIGIN);
  });
});

describe("block, mute and report", () => {
  const roster = (): Roster => {
    const urls: string[] = [];
    const made = new Roster(() => {}, (url) => {
      urls.push(url);
      expect(url).toBe(`ws://127.0.0.1:${server.port}/api/mp/ws`);
      return new WebSocket(url, { origin: ORIGIN }) as unknown as SocketLike;
    });
    rosters.push(made);
    return made;
  };
  const until = (check: () => boolean): Promise<void> => vi.waitFor(() => expect(check()).toBe(true), { timeout: 3000 });

  async function room() {
    const me = await signedIn();
    expect(await me.saveProfile({ presenceOptIn: true })).toBe(true);
    const other = await server.present();
    const theirs = await server.join(other);
    const list = roster();
    list.join(me.state().serverUrl, me.sessionToken()!);
    await until(() => list.status === "joined" && list.players().length === 1);
    expect(await theirs.next()).toMatchObject({ t: "join" });
    const player = list.players()[0]!;
    expect(player).toEqual({ publicId: other.user.publicId, displayName: other.user.displayName, here: true });
    return { me, other, theirs, list, player };
  }

  it("blocks from the room list, hiding both players, and can undo it", async () => {
    const { me, theirs, list, player } = await room();
    expect(await me.setListed("block", player, true)).toBe(true);
    expect(me.state().blocks).toEqual([{ publicId: player.publicId, displayName: player.displayName }]);
    expect(me.state().notice).toMatchObject({ message: "socialBlockedNow", detail: player.displayName });
    await until(() => list.players()[0]!.here === false);
    expect(await theirs.next()).toMatchObject({ t: "leave" });
    // Still listed, so the player can be reported after leaving.
    expect(list.players()).toHaveLength(1);
    expect(await me.setListed("block", player, false)).toBe(true);
    expect(me.state().blocks).toEqual([]);
    await until(() => list.players()[0]!.here);
    expect(list.players()).toHaveLength(1);
  });

  it("mutes and unmutes on the server", async () => {
    const { me, player } = await room();
    await me.setListed("mute", player, true);
    const token = me.sessionToken()!;
    expect((await server.request("GET", "/api/me/mutes", { token })).body.users).toHaveLength(1);
    expect(me.state().mutes).toHaveLength(1);
    await me.setListed("mute", player, false);
    expect((await server.request("GET", "/api/me/mutes", { token })).body.users).toEqual([]);
  });

  it("reports a player who has left, and a moderator receives it", async () => {
    const { me, theirs, list, player } = await room();
    theirs.ws.close();
    await until(() => !list.players()[0]!.here);
    expect(await me.report(player, "harassment", "followed me")).toBe(true);
    expect(me.state().notice).toMatchObject({ message: "socialReported", detail: player.displayName });
    const moderator = await server.moderator();
    expect((await server.request("GET", "/api/mod/reports", { token: moderator.token })).body.reports).toMatchObject([
      { targetPublicId: player.publicId, reporterPublicId: me.state().user!.publicId, reasonCode: "harassment", detail: "followed me" },
    ]);
  });

  it("says why a report failed", async () => {
    const { me, player } = await room();
    expect(await me.report(player, "spam", "x".repeat(501))).toBe(false);
    expect(me.state().notice).toEqual({ message: "socialErrorText", error: true });
    expect(await me.report({ publicId: "A".repeat(22), displayName: "Gone" }, "spam", "")).toBe(false);
    expect(me.state().notice?.message).toBe("socialErrorNoUser");
  });

  it("loses the room when presence is turned off, with a reason", async () => {
    const { me, theirs, list } = await room();
    await me.saveProfile({ presenceOptIn: false });
    await until(() => list.status === "closed");
    expect(list.problem).toBe("socialRoomRevoked");
    expect(await theirs.next()).toMatchObject({ t: "leave" });
  });

  it("leaves the room when asked and forgets the list", async () => {
    const { theirs, list } = await room();
    list.leave();
    expect(list.players()).toEqual([]);
    expect(list.problem).toBeNull();
    expect(await theirs.next()).toMatchObject({ t: "leave" });
    // It sent no position.
    expect(theirs.frames).toEqual([]);
  });
});
