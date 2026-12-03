/** HTTP API (INF-301.2): accounts, safety tools and moderation. */
import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  MAX_HTTP_BODY_BYTES,
  MODERATION_REASONS,
  POLICY_VERSION,
  PROTOCOL_VERSION,
  REPORT_REASONS,
  DEVICE_PATHS,
  TICKET_PATTERN,
  type Me,
  type MpStatus,
} from "../src/net/protocol.ts";
import { coarseGeo, CollectError, parseCollectBody } from "./analytics/collect.ts";
import type { AnalyticsStore } from "./analytics/types.ts";
import { finishSignIn, hashEmail, hashToken, sessionUser, startSignIn, type AuthDeps } from "./auth.ts";
import type { Config } from "./config.ts";
import { DeviceError, type AssertionInput } from "./device.ts";
import { originAllowed, type Gateway } from "./gateway.ts";
import { RateLimiter, RATES, type Rate } from "./rateLimit.ts";
import type { Ban, ListKind, NewAudit, User } from "./storage/types.ts";
import * as v from "./validate.ts";
import { ChatService } from "./chat.ts";
import { HopLeaderboard } from "./hop.ts";
import { NotesService } from "./notes.ts";
import { FeatureError } from "./socialFeature.ts";

class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

interface Reply {
  status: number;
  body: unknown;
}

const ok = (body: unknown = { ok: true }, status = 200): Reply => ({ status, body });

async function readJson(request: IncomingMessage): Promise<unknown> {
  // Requiring this type makes a cross-site browser request need a preflight, granted only to allowed origins.
  if (!/^application\/json\s*(;|$)/i.test(request.headers["content-type"] ?? "")) {
    throw new HttpError(415, "json-required");
  }
  if (Number(request.headers["content-length"] ?? 0) > MAX_HTTP_BODY_BYTES) throw new HttpError(413, "too-large");
  const chunks: Buffer[] = [];
  let size = 0;
  // Leaving the loop early must not destroy the socket, or the client never sees the 413.
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += (chunk as Buffer).length;
    if (size > MAX_HTTP_BODY_BYTES) throw new HttpError(413, "too-large");
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "invalid-json");
  }
}

/** Resolving "//..." against a base would read it as a host name and can throw, so it is appended. */
function requestUrl(target: string): URL {
  if (!target.startsWith("/")) throw new HttpError(400, "bad-request");
  return new URL(`http://server.invalid${target}`);
}

const publicUser =(u: User): Me => ({
  publicId: u.publicId,
  displayName: u.displayName,
  role: u.role,
  mcgillEligibility: u.mcgillEligibility,
  presenceOptIn: u.presenceOptIn,
});

/** Listed field by field, so the email hash is never sent. */
const publicBan = (b: Ban): Omit<Ban, "emailHash"> => ({
  id: b.id,
  userPublicId: b.userPublicId,
  reasonCode: b.reasonCode,
  createdAt: b.createdAt,
  expiresAt: b.expiresAt,
  liftedAt: b.liftedAt,
});

function bearer(request: IncomingMessage): string | null {
  return /^Bearer ([A-Za-z0-9_-]{1,128})$/.exec(request.headers.authorization ?? "")?.[1] ?? null;
}

export interface ApiDeps extends AuthDeps {
  config: Config;
  gateway: Gateway;
  analytics: AnalyticsStore;
}

export function createApi(deps: ApiDeps) {
  const { storage, config, gateway, analytics, now } = deps;
  const limiter = (rate: Rate): RateLimiter => new RateLimiter(rate, now);
  const limits = {
    http: limiter(RATES.httpPerIp),
    startIp: limiter(RATES.authStartPerIp),
    startEmail: limiter(RATES.authStartPerEmail),
    verify: limiter(RATES.authVerifyPerIp),
    mutation: limiter(RATES.mutationPerUser),
    report: limiter(RATES.reportPerUser),
    analytics: limiter({ windowMs: 60_000, burst: 30 }),
    device: limiter({ windowMs: 60_000, burst: 20 }),
    claim: limiter({ windowMs: 60_000, burst: 8 }),
  };
  const responses = new Map<number, number>();
  const chat = new ChatService(now);
  const notes = new NotesService(now);
  const hop = new HopLeaderboard(now);
  let peakOnline = 0;

  const limit = (l: RateLimiter, key: string): void => {
    if (!l.take(key)) throw new HttpError(429, "rate-limited");
  };

  async function signedIn(request: IncomingMessage): Promise<{ user: User; tokenHash: string }> {
    const token = bearer(request);
    const tokenHash = token ? hashToken(token) : "";
    const user = token ? await sessionUser(deps, tokenHash) : null;
    if (!user) throw new HttpError(401, "unauthorized");
    if (request.method !== "GET") limit(limits.mutation, user.publicId);
    return { user, tokenHash };
  }

  async function existingUser(id: string): Promise<User> {
    const user = await storage.userByPublicId(v.publicId(id));
    if (!user) throw new HttpError(404, "no-such-user");
    return user;
  }

  const changed = (publicId: string): Promise<void> => gateway.revalidate((id) => id === publicId);

  function adminTokenOk(request: IncomingMessage): boolean {
    if (!config.adminToken) return false;
    const given = Buffer.from(bearer(request) ?? "");
    const wanted = Buffer.from(config.adminToken);
    return given.length === wanted.length && timingSafeEqual(given, wanted);
  }

  async function authorizeAnalytics(request: IncomingMessage): Promise<void> {
    if (adminTokenOk(request)) return;
    if (!config.socialEnabled) throw new HttpError(503, "social-disabled");
    const { user } = await signedIn(request);
    if (user.role !== "moderator") throw new HttpError(403, "forbidden");
  }

  async function analyticsDashboard(url: URL): Promise<Reply> {
    const filter = analyticsFilter(url);
    const onlineNow = gateway.online();
    peakOnline = Math.max(peakOnline, onlineNow);
    const section = url.searchParams.get("section") ?? "overview";
    if (section === "funnel") return ok({ funnel: await analytics.funnel(filter), live: false });
    if (section === "breakdown") {
      const dim = v.oneOf(url.searchParams.get("by") ?? "name", ["country", "name", "app_version"] as const, "invalid-query");
      return ok({ rows: await analytics.breakdown(filter, dim), live: false });
    }
    if (section === "areas") return ok({ areas: await analytics.areas(filter), live: false });
    if (section === "retention") return ok({ retention: await analytics.retention(filter), live: false });
    if (section === "csv") {
      const overview = await analytics.overview(filter, onlineNow, peakOnline);
      const funnel = await analytics.funnel(filter);
      const lines = [
        "metric,value",
        ...Object.entries(overview)
          .filter(([k]) => k !== "definitions")
          .map(([k, val]) => `${k},${val}`),
        "",
        "funnel_step,name,count,rate_from_first,drop_from_previous",
        ...funnel.map((s) => `${s.step},${s.name},${s.count},${s.rateFromFirst},${s.dropFromPrevious}`),
      ];
      return { status: 200, body: { csv: lines.join("\n"), live: false } };
    }
    return ok({
      overview: await analytics.overview(filter, onlineNow, peakOnline),
      live: { onlineNow, peakOnline },
    });
  }

  async function moderation(request: IncomingMessage, url: URL): Promise<Reply> {
    const { user: moderator } = await signedIn(request);
    if (moderator.role !== "moderator") throw new HttpError(403, "forbidden");
    const method = request.method;
    const path = url.pathname;
    const audit = (
      action: NewAudit["action"],
      targetPublicId: string | null,
      body: Record<string, unknown>,
      reportId: number | null = null,
    ): NewAudit => ({
      at: now(),
      actor: moderator.publicId,
      action,
      targetPublicId,
      reasonCode: v.oneOf(body.reasonCode, MODERATION_REASONS, "invalid-reason"),
      reportId,
      note: v.freeText(body.note),
    });
    const query = (name: string, fallback: number, max: number): number => {
      const raw = url.searchParams.get(name);
      return raw === null ? fallback : v.integerIn(Number(raw), 0, max, "invalid-query");
    };
    let match: RegExpExecArray | null;

    if (method === "GET" && path === "/api/mod/reports") {
      const status = v.oneOf(url.searchParams.get("status") ?? "open", ["open", "actioned", "dismissed"] as const, "invalid-query");
      return ok({ reports: await storage.reports(status, query("limit", 50, 200), query("after", 0, Number.MAX_SAFE_INTEGER)) });
    }
    if (method === "GET" && path === "/api/mod/audit") {
      const wanted = url.searchParams.get("target");
      return ok({
        events: await storage.auditEvents({
          targetPublicId: wanted === null ? undefined : v.publicId(wanted),
          beforeId: query("before", Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
          limit: query("limit", 50, 200),
        }),
      });
    }
    if (method === "POST" && (match = /^\/api\/mod\/reports\/(\d{1,15})\/resolve$/.exec(path))) {
      const id = Number(match[1]);
      const body = v.record(await readJson(request), ["status", "reasonCode", "note"]);
      const status = v.oneOf(body.status, ["actioned", "dismissed"] as const, "invalid-status");
      if (!(await storage.resolveReport(id, status, now(), audit("resolve-report", null, body, id)))) {
        throw new HttpError(404, "no-open-report");
      }
      return ok();
    }
    if (method === "GET" && (match = /^\/api\/mod\/users\/([^/]+)$/.exec(path))) {
      const user = await existingUser(match[1]!);
      return ok({ user: publicUser(user), restrictions: (await storage.restrictionsFor(user.publicId)).map(publicBan) });
    }
    if (method === "POST" && (match = /^\/api\/mod\/users\/([^/]+)\/ban$/.exec(path))) {
      const user = await existingUser(match[1]!);
      if (user.role === "moderator") throw new HttpError(403, "cannot-ban-moderator");
      const body = v.record(await readJson(request), ["reasonCode", "note", "durationHours", "reportId"]);
      // null means no end date. The field is required so that is never an accident.
      const hours = body.durationHours === null ? null : v.integerIn(body.durationHours, 1, 24 * 365, "invalid-duration");
      const reportId = body.reportId === undefined ? null : v.integerIn(body.reportId, 1, Number.MAX_SAFE_INTEGER, "invalid-id");
      if (reportId !== null && (await storage.report(reportId))?.targetPublicId !== user.publicId) {
        throw new HttpError(400, "invalid-report");
      }
      const event = audit("ban", user.publicId, body, reportId);
      await storage.ban(
        {
          emailHash: user.emailHash,
          userPublicId: user.publicId,
          reasonCode: event.reasonCode!,
          createdAt: event.at,
          expiresAt: hours === null ? null : event.at + hours * 3_600_000,
        },
        event,
      );
      await changed(user.publicId);
      return ok();
    }
    if (method === "DELETE" && (match = /^\/api\/mod\/users\/([^/]+)\/ban$/.exec(path))) {
      // Works after the account is deleted, because the ban row remains.
      const id = v.publicId(match[1]);
      const body = v.record(await readJson(request), ["reasonCode", "note"]);
      if (!(await storage.unban(id, now(), audit("unban", id, body)))) throw new HttpError(404, "not-banned");
      return ok();
    }
    if (method === "POST" && (match = /^\/api\/mod\/users\/([^/]+)\/reset-name$/.exec(path))) {
      const user = await existingUser(match[1]!);
      const body = v.record(await readJson(request), ["reasonCode", "note"]);
      await storage.setDisplayName(user.publicId, `Visitor ${user.publicId.slice(0, 6)}`, audit("reset-name", user.publicId, body));
      await changed(user.publicId);
      return ok();
    }
    throw new HttpError(404, "not-found");
  }

  function analyticsFilter(url: URL): { fromMs: number; toMs: number; country?: string; publicOnly: boolean } {
    const toMs = url.searchParams.get("to") ? Number(url.searchParams.get("to")) : now();
    const fromMs = url.searchParams.get("from") ? Number(url.searchParams.get("from")) : toMs - 7 * 86_400_000;
    if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
      throw new HttpError(400, "invalid-range");
    }
    const country = url.searchParams.get("country") ?? undefined;
    return { fromMs, toMs, country, publicOnly: true };
  }

  async function route(request: IncomingMessage, ip: string): Promise<Reply> {
    const url = requestUrl(request.url ?? "/");
    const path = url.pathname;
    const method = request.method;

    // Health and status answer whether or not social features are on.
    if (method === "GET" && path === "/api/health") {
      await storage.ping();
      return ok({
        ok: true,
        social: config.socialEnabled,
        analytics: config.analyticsEnabled,
        policyVersion: POLICY_VERSION,
      });
    }
    if (method === "GET" && path === "/api/mp/status") {
      const status: MpStatus = { enabled: config.socialEnabled, online: gateway.online(), protocol: PROTOCOL_VERSION };
      return ok(status);
    }
    if (method === "GET" && path === "/api/metrics" && config.metricsToken) {
      const given = Buffer.from(bearer(request) ?? "");
      const wanted = Buffer.from(config.metricsToken);
      if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) throw new HttpError(401, "unauthorized");
      return ok({ online: gateway.online(), uptimeSeconds: Math.round(process.uptime()), responses: Object.fromEntries(responses) });
    }

    // FEAT-308 collect: available when analytics is on, even if social is off.
    if (method === "POST" && path === "/api/analytics/collect") {
      if (!config.analyticsEnabled) throw new HttpError(503, "analytics-disabled");
      limit(limits.analytics, ip);
      const body = await readJson(request);
      const parsed = parseCollectBody(body, now(), coarseGeo(request.headers));
      await analytics.insertBatch(parsed.events);
      await analytics.bumpAreas(parsed.areaSamples);
      for (const touch of parsed.visitorTouches) {
        await analytics.touchVisitor(touch.visitorId, touch.at, touch.newSession);
      }
      return ok({ accepted: parsed.events.length }, 202);
    }

    // Dashboard: SERVER_ADMIN_TOKEN works without social; moderator sessions still need it.
    if (method === "GET" && path === "/api/mod/analytics") {
      await authorizeAnalytics(request);
      return analyticsDashboard(url);
    }

    if (!config.socialEnabled) throw new HttpError(503, "social-disabled");

    // Same-device presence (FEAT-309). Cross-site pages are refused; nothing here needs a session.
    if (method === "POST" && path.startsWith("/api/mp/device/")) {
      if (!originAllowed(request.headers.origin, request, config)) throw new HttpError(403, "bad-origin");
      limit(limits.device, ip);
      if (path === DEVICE_PATHS.challenge) {
        await readJson(request).catch(() => undefined);
        return ok({ challenge: gateway.devices.newChallenge() });
      }
      if (path === DEVICE_PATHS.assert) {
        const body = v.record(await readJson(request), [
          "challenge", "credentialId", "clientDataJSON", "authenticatorData", "signature", "publicKey", "ticket",
        ]);
        const text = (key: string, max: number, optional = false): string => {
          const value = body[key];
          if (optional && value === undefined) return "";
          return typeof value === "string" && value.length > 0 && value.length <= max && /^[A-Za-z0-9_-]+$/.test(value)
            ? value
            : (() => { throw new HttpError(400, "invalid-device"); })();
        };
        const input: AssertionInput = {
          challenge: text("challenge", 43), credentialId: text("credentialId", 256),
          clientDataJSON: text("clientDataJSON", 700), authenticatorData: text("authenticatorData", 200),
          signature: text("signature", 700),
        };
        const publicKey = text("publicKey", 700, true);
        if (publicKey) input.publicKey = publicKey;
        const ticket = text("ticket", 43, true);
        if (ticket) {
          if (!TICKET_PATTERN.test(ticket)) throw new HttpError(400, "invalid-device");
          input.ticket = ticket;
        }
        try {
          return ok({ ticket: await gateway.devices.assert(input, (o) => originAllowed(o, request, config)) });
        } catch (error) {
          if (error instanceof DeviceError) throw new HttpError(401, error.code);
          throw error;
        }
      }
      if (path === DEVICE_PATHS.claim) {
        limit(limits.claim, ip);
        const body = v.record(await readJson(request), ["code"]);
        const ticket = typeof body.code === "string" && body.code.length <= 16 ? gateway.devices.claimPairCode(body.code) : null;
        if (!ticket) throw new HttpError(404, "bad-code");
        return ok({ ticket });
      }
    }

    const origin = request.headers.origin;
    if (origin !== undefined && !config.allowedOrigins.includes(origin)) throw new HttpError(403, "bad-origin");
    if (method === "GET" && path === "/api/notes") return notes.route(request, url, null);

    if (method === "POST" && path === "/api/auth/start") {
      limit(limits.startIp, ip);
      // Public hosts must not print magic links to process logs; SMTP is optional for boot.
      if (config.publicHost && !config.smtpHost) throw new HttpError(503, "sign-in-unavailable");
      const body = v.record(await readJson(request), ["email", "ageAtLeast14", "policyVersion"]);
      const email = v.email(body.email);
      // Self-declared. It is not age verification (docs/policy/age-rules.md).
      if (body.ageAtLeast14 !== true) throw new HttpError(403, "age-requirement");
      if (body.policyVersion !== POLICY_VERSION) throw new HttpError(409, "policy-version");
      limit(limits.startEmail, hashEmail(config.secret, email));
      await startSignIn(deps, email);
      return ok({ ok: true }, 202);
    }
    if (method === "POST" && path === "/api/auth/verify") {
      limit(limits.verify, ip);
      const body = v.record(await readJson(request), ["token"]);
      const result = await finishSignIn(deps, v.secretToken(body.token));
      if (!result) throw new HttpError(401, "invalid-link");
      return ok({ token: result.session, user: publicUser(result.user) });
    }

    // Anonymous hop board reads (FEAT-304).
    if (method === "GET" && path === "/api/hop") return hop.route(request, url, null);

    // Everything past this point needs a session, including unknown paths.
    if (path.startsWith("/api/mod/")) return moderation(request, url);
    const { user, tokenHash } = await signedIn(request);
    if (path.startsWith("/api/notes")) return notes.route(request, url, user);
    if (path === "/api/hop") return hop.route(request, url, user);
    if (path === "/api/chat") return chat.route(request, url, user);

    if (method === "POST" && path === "/api/auth/logout") {
      await storage.deleteSession(tokenHash);
      await changed(user.publicId);
      return ok();
    }
    if (method === "POST" && path === "/api/auth/logout-all") {
      await storage.deleteUserSessions(user.id);
      await changed(user.publicId);
      return ok();
    }
    if (path === "/api/me" && method === "GET") return ok({ user: publicUser(user) });
    if (path === "/api/me" && method === "PATCH") {
      const body = v.record(await readJson(request), ["displayName", "presenceOptIn"]);
      if (body.presenceOptIn !== undefined && typeof body.presenceOptIn !== "boolean") {
        throw new HttpError(400, "invalid-body");
      }
      await storage.updateProfile(user.id, {
        displayName: body.displayName === undefined ? undefined : v.displayName(body.displayName),
        presenceOptIn: body.presenceOptIn,
      });
      await changed(user.publicId);
      return ok({ user: publicUser((await storage.userByPublicId(user.publicId))!) });
    }
    if (path === "/api/me" && method === "DELETE") {
      await storage.deleteUser(user.id);
      await changed(user.publicId);
      return ok();
    }
    if (path === "/api/me/export" && method === "GET") {
      const { policyVersion, ageAttestedAt, createdAt, lastSeenAt } = user;
      return ok({
        account: { ...publicUser(user), policyVersion, ageAttestedAt, createdAt, lastSeenAt },
        blocks: await storage.listed("block", user.id),
        mutes: await storage.listed("mute", user.id),
        reportsFiled: await storage.reportsBy(user.publicId),
        restrictions: (await storage.restrictionsFor(user.publicId)).map(publicBan),
      });
    }
    const list = /^\/api\/me\/(block|mute)s(?:\/([^/]+))?$/.exec(path);
    if (list) {
      const kind = list[1] as ListKind;
      if (!list[2]) {
        if (method === "GET") return ok({ users: await storage.listed(kind, user.id) });
      } else if (method === "PUT" || method === "DELETE") {
        const other = await existingUser(list[2]);
        if (other.id === user.id) throw new HttpError(400, "not-yourself");
        if (method === "DELETE") await storage.unsetListed(kind, user.id, other.id);
        else if ((await storage.setListed(kind, user.id, other.id, now())) === "full") throw new HttpError(409, "list-full");
        if (kind === "block") await gateway.refreshBlocks();
        return ok();
      }
    }
    if (path === "/api/reports" && method === "POST") {
      const body = v.record(await readJson(request), ["targetPublicId", "reasonCode", "detail"]);
      const other = await existingUser(v.publicId(body.targetPublicId));
      if (other.id === user.id) throw new HttpError(400, "not-yourself");
      const reasonCode = v.oneOf(body.reasonCode, REPORT_REASONS, "invalid-reason");
      const detail = v.freeText(body.detail);
      limit(limits.report, user.publicId);
      const { id, created } = await storage.addReport({
        reporterPublicId: user.publicId,
        targetPublicId: other.publicId,
        targetName: other.displayName,
        reasonCode,
        detail,
        createdAt: now(),
      });
      return ok({ id }, created ? 201 : 200);
    }
    throw new HttpError(404, "not-found");
  }

  /**
   * Lets the game, served from an allowed origin, read answers (SEC-302.3). Other origins get no
   * headers, so their preflight fails. Cookies are never allowed: sessions use a bearer header.
   */
  const corsHeaders = (origin: string | undefined): Record<string, string> =>
    origin !== undefined && config.allowedOrigins.includes(origin)
      ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
      : {};

  return {
    async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
      let reply: Reply;
      const cors = corsHeaders(request.headers.origin);
      try {
        const ip = request.socket.remoteAddress ?? "unknown";
        // Forwarding headers are not trusted: any client can set them.
        limit(limits.http, ip);
        const preflight = request.method === "OPTIONS" && cors["Access-Control-Allow-Origin"] !== undefined;
        reply = preflight ? { status: 204, body: null } : await route(request, ip);
        if (preflight) {
          Object.assign(cors, {
            "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE",
            "Access-Control-Allow-Headers": "Authorization, Content-Type",
            "Access-Control-Max-Age": "600",
          });
        }
      } catch (error) {
        if (error instanceof HttpError || error instanceof FeatureError || error instanceof CollectError) {
          reply = { status: error.status, body: { error: error.code } };
        }
        else if (error instanceof v.InputError) reply = { status: 400, body: { error: error.code } };
        else {
          // Only the message is logged; requests can hold tokens and email addresses.
          console.error("request failed:", (error as Error).message);
          reply = { status: 500, body: { error: "server-error" } };
        }
      }
      responses.set(reply.status, (responses.get(reply.status) ?? 0) + 1);
      response.writeHead(reply.status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        ...cors,
        // An unread body (too large or refused early) must not be read as the next request.
        ...(request.complete ? {} : { Connection: "close" }),
      });
      response.end(reply.status === 204 ? undefined : JSON.stringify(reply.body));
      if (!request.complete) request.resume();
    },
    prune(): void {
      for (const l of Object.values(limits)) l.prune();
      gateway.devices.prune();
    },
  };
}
