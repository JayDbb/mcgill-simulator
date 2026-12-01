/** SEC-302.3 and SEC-303.1: account, session and safety actions, without any DOM. */
import { POLICY_VERSION, PUBLIC_ID_PATTERN, type Me, type ReportReason } from "../../net/protocol.ts";
import { createRequest, SocialError, type SocialRequest } from "./api.ts";
import { loadSocialConfig, loopbackOrigin, saveSocialConfig, type SocialConfig } from "./config.ts";
import { errorMessage, type SocialMessage } from "./strings.ts";

/** Per tab: a reload keeps the session, closing the tab forgets it. */
const SESSION_KEY = "mcgill.social.session.v1";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export type ListKind = "block" | "mute";

export interface ListedUser {
  publicId: string;
  displayName: string;
}

export interface Notice {
  message: SocialMessage;
  /** A name to show after the message. Plain text. */
  detail?: string;
  error: boolean;
}

export interface SocialState {
  phase: "off" | "signed-out" | "signed-in";
  serverUrl: string;
  user: Me | null;
  blocks: readonly ListedUser[];
  mutes: readonly ListedUser[];
  busy: boolean;
  notice: Notice | null;
}

/** The token in a pasted sign-in link, or a pasted bare token. */
export function signInToken(input: string): string | null {
  const text = input.trim();
  const at = text.indexOf("#signin=");
  const token = at >= 0 ? text.slice(at + "#signin=".length) : text;
  return TOKEN_PATTERN.test(token) ? token : null;
}

function parseUser(value: unknown): Me {
  const u = value as Partial<Me> | null | undefined;
  if (
    !u || typeof u.publicId !== "string" || !PUBLIC_ID_PATTERN.test(u.publicId) ||
    typeof u.displayName !== "string" || typeof u.presenceOptIn !== "boolean"
  ) throw new SocialError("bad-response");
  return u as Me;
}

function parseListed(value: unknown): ListedUser[] {
  if (!Array.isArray(value)) throw new SocialError("bad-response");
  return value.map((entry: Partial<ListedUser> | null) => {
    if (typeof entry?.publicId !== "string" || !PUBLIC_ID_PATTERN.test(entry.publicId) || typeof entry.displayName !== "string") {
      throw new SocialError("bad-response");
    }
    return { publicId: entry.publicId, displayName: entry.displayName };
  });
}

/** The session an action started with is gone: the player turned features off or signed out. */
class Superseded extends Error {}

export class SocialController {
  private config: SocialConfig;
  private token: string | null = null;
  private user: Me | null = null;
  private lists: Record<ListKind, ListedUser[]> = { block: [], mute: [] };
  private busy = false;
  private notice: Notice | null = null;
  /** Changes whenever the session is dropped, so late answers are ignored. */
  private generation = 0;
  private readonly listeners = new Set<() => void>();
  private readonly connect: (origin: string) => SocialRequest;

  /** Reads only local storage. No request is made until a method asks for one. */
  constructor(connect: (origin: string) => SocialRequest = (origin) => createRequest(origin)) {
    this.connect = connect;
    this.config = loadSocialConfig();
    this.token = this.config.enabled ? this.storedToken() : null;
  }

  state(): SocialState {
    return {
      phase: !this.config.enabled ? "off" : this.user ? "signed-in" : "signed-out",
      serverUrl: this.config.serverUrl,
      user: this.user,
      blocks: this.lists.block,
      mutes: this.lists.mute,
      busy: this.busy,
      notice: this.notice,
    };
  }

  onChange(listener: () => void): void {
    this.listeners.add(listener);
  }

  /** For the room connection, which sends it in its first message. */
  sessionToken(): string | null {
    return this.user ? this.token : null;
  }

  async enable(rawUrl: string): Promise<void> {
    const serverUrl = loopbackOrigin(rawUrl);
    if (!serverUrl) return this.say("socialBadUrl", true);
    this.dropSession();
    this.config = { enabled: true, serverUrl };
    saveSocialConfig(this.config);
    this.notice = null;
    this.emit();
    await this.refresh();
  }

  /** Stops using the server, after asking it once to end the session. */
  async disable(): Promise<void> {
    if (!this.config.enabled) return;
    const token = this.token;
    const request = this.connect(this.config.serverUrl);
    this.dropSession();
    this.config = { ...this.config, enabled: false };
    saveSocialConfig(this.config);
    this.say("socialTurnedOff", false);
    if (!token) return;
    try {
      await request("POST", "/api/auth/logout", { token });
    } catch (error) {
      if (!(error instanceof SocialError && error.code === "unauthorized")) this.say("socialLogoutUnconfirmed", true);
    }
  }

  /** Checks the server and any saved session. Does nothing while off. */
  async refresh(): Promise<boolean> {
    return this.run(async (request) => {
      if (!this.token) {
        const health = await request("GET", "/api/health");
        if (health.social !== true) throw new SocialError(health.social === false ? "social-disabled" : "bad-response");
        return null;
      }
      const user = parseUser((await request("GET", "/api/me", { token: this.token })).user);
      await this.loadLists(request);
      this.user = user;
      return null;
    });
  }

  async requestLink(email: string, ageAtLeast14: boolean): Promise<boolean> {
    if (!email.trim()) return this.fail("socialErrorEmail");
    if (!ageAtLeast14) return this.fail("socialErrorAge");
    return this.run(async (request) => {
      await request("POST", "/api/auth/start", {
        body: { email: email.trim(), ageAtLeast14: true, policyVersion: POLICY_VERSION },
      });
      return { message: "socialLinkSent", error: false };
    });
  }

  async signIn(linkOrToken: string): Promise<boolean> {
    const link = signInToken(linkOrToken);
    if (!link) return this.fail("socialErrorLink");
    return this.run(async (request, cleanUp) => {
      const result = await cleanUp.send("POST", "/api/auth/verify", { body: { token: link } });
      const session = result.token;
      if (typeof session !== "string" || !TOKEN_PATTERN.test(session)) throw new SocialError("bad-response");
      if (!cleanUp.current()) {
        // Turned off while signing in: neither keep nor leave behind the new session.
        await cleanUp.send("POST", "/api/auth/logout", { token: session }).catch(() => {});
        throw new Superseded();
      }
      const user = parseUser(result.user);
      this.keepToken(session);
      await this.loadLists(request);
      this.user = user;
      return { message: "socialSignedInNow", error: false };
    });
  }

  async saveProfile(change: { displayName?: string; presenceOptIn?: boolean }): Promise<boolean> {
    return this.run(async (request) => {
      const result = await request("PATCH", "/api/me", { token: this.requireToken(), body: change });
      this.user = parseUser(result.user);
      return { message: "socialSaved", error: false };
    });
  }

  /** This tab forgets the session even when the server cannot be told, and says so. */
  async signOut(): Promise<boolean> {
    if (this.busy || !this.token) return false;
    const done = await this.run(async (request) => {
      await request("POST", "/api/auth/logout", { token: this.requireToken() });
      this.dropSession();
      return { message: "socialSignedOut", error: false };
    });
    if (!done && this.token) {
      this.dropSession();
      this.say("socialLogoutUnconfirmed", true);
    }
    return done;
  }

  /** Keeps the session on failure, so that it can be tried again. */
  async signOutEverywhere(): Promise<boolean> {
    return this.run(async (request) => {
      await request("POST", "/api/auth/logout-all", { token: this.requireToken() });
      this.dropSession();
      return { message: "socialSignedOutEverywhere", error: false };
    });
  }

  async deleteAccount(): Promise<boolean> {
    return this.run(async (request) => {
      await request("DELETE", "/api/me", { token: this.requireToken() });
      this.dropSession();
      return { message: "socialDeleted", error: false };
    });
  }

  /** The account data as JSON text, or null. */
  async exportData(): Promise<string | null> {
    let data: string | null = null;
    await this.run(async (request) => {
      data = JSON.stringify(await request("GET", "/api/me/export", { token: this.requireToken() }), null, 2);
      return { message: "socialExported", error: false };
    });
    return data;
  }

  async setListed(kind: ListKind, target: ListedUser, on: boolean): Promise<boolean> {
    const entry = { publicId: target.publicId, displayName: target.displayName };
    return this.run(async (request) => {
      const path = `/api/me/${kind}s/${encodeURIComponent(entry.publicId)}`;
      await request(on ? "PUT" : "DELETE", path, { token: this.requireToken() });
      // Applied at once, in case the reload below fails.
      const others = this.lists[kind].filter((u) => u.publicId !== entry.publicId);
      this.lists[kind] = on ? [...others, entry] : others;
      await this.loadLists(request);
      const message = kind === "block"
        ? (on ? "socialBlockedNow" : "socialUnblockedNow")
        : (on ? "socialMutedNow" : "socialUnmutedNow");
      return { message, detail: entry.displayName, error: false };
    });
  }

  async report(target: ListedUser, reasonCode: ReportReason, detail: string): Promise<boolean> {
    return this.run(async (request) => {
      await request("POST", "/api/reports", {
        token: this.requireToken(),
        body: { targetPublicId: target.publicId, reasonCode, detail },
      });
      return { message: "socialReported", detail: target.displayName, error: false };
    });
  }

  private async loadLists(request: SocialRequest): Promise<void> {
    const token = this.requireToken();
    const block = parseListed((await request("GET", "/api/me/blocks", { token })).users);
    const mute = parseListed((await request("GET", "/api/me/mutes", { token })).users);
    this.lists = { block, mute };
  }

  /**
   * Runs one action at a time. The work returns the notice to show on success.
   * False when it did not run or did not succeed.
   */
  private async run(
    work: (
      request: SocialRequest,
      cleanUp: { send: SocialRequest; current: () => boolean },
    ) => Promise<Notice | null>,
  ): Promise<boolean> {
    if (!this.config.enabled || this.busy) return false;
    let generation = this.generation;
    const current = (): boolean => generation === this.generation;
    const send = this.connect(this.config.serverUrl);
    // Never continues with an answer that arrives after its session is gone.
    const request: SocialRequest = async (method, path, init) => {
      if (!current()) throw new Superseded();
      const answer = await send(method, path, init);
      if (!current()) throw new Superseded();
      return answer;
    };
    this.busy = true;
    this.notice = { message: "socialWorking", error: false };
    this.emit();
    let succeeded = false;
    try {
      const notice = await work(request, { send, current });
      // Work that signs out moves the generation on itself.
      generation = this.generation;
      this.notice = notice;
      succeeded = true;
    } catch (error) {
      if (current() && !(error instanceof Superseded)) {
        const code = error instanceof SocialError ? error.code : "bad-response";
        if (code === "unauthorized" && this.token) {
          this.dropSession();
          generation = this.generation;
          this.notice = { message: "socialSessionEnded", error: true };
        } else {
          this.notice = { message: errorMessage(code), error: true };
        }
      }
    }
    // A drop from outside has already reset the state, including busy.
    if (current()) this.busy = false;
    this.emit();
    return succeeded;
  }

  private requireToken(): string {
    if (!this.token) throw new SocialError("unauthorized");
    return this.token;
  }

  private storedToken(): string | null {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null") as { origin?: unknown; token?: unknown } | null;
      // A token is only ever sent back to the server that issued it.
      if (saved?.origin !== this.config.serverUrl || typeof saved.token !== "string") return null;
      return TOKEN_PATTERN.test(saved.token) ? saved.token : null;
    } catch {
      return null;
    }
  }

  private keepToken(token: string): void {
    this.token = token;
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ origin: this.config.serverUrl, token }));
    } catch {
      // The session lasts until the page is reloaded.
    }
  }

  private dropSession(): void {
    this.generation += 1;
    this.busy = false;
    this.token = null;
    this.user = null;
    this.lists = { block: [], mute: [] };
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Nothing was stored then.
    }
  }

  private fail(message: SocialMessage): false {
    this.say(message, true);
    return false;
  }

  private say(message: SocialMessage, error: boolean): void {
    this.notice = { message, error };
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}
