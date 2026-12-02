/** A real server on a loopback port with in-memory storage, a test mailer and a controllable clock. */
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join as joinPath } from "node:path";
import { WebSocket } from "ws";
import { SqliteAnalyticsStore } from "../server/analytics/sqlite.ts";
import { createApp } from "../server/app.ts";
import { setModerator } from "../server/cli.ts";
import { loadConfig } from "../server/config.ts";
import { MemoryMailer } from "../server/mailer.ts";
import { SqliteStorage } from "../server/storage/sqlite.ts";
import { campusBounds } from "../src/core/coords.ts";
import { POLICY_VERSION, WS_PATH, type Me, type ServerControl } from "../src/net/protocol.ts";
import type { PlayerState } from "../src/player/controller.ts";
import { encodePose } from "../src/player/poseCodec.ts";

export const TEST_SECRET = "test-only-secret-".padEnd(40, "x");
export const ORIGIN = "http://localhost:5173";

export interface Client {
  token: string;
  user: Me;
  email: string;
}

export interface HttpResult {
  status: number;
  // Test responses are inspected loosely.
  body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  headers: Headers;
}

export async function startServer(
  env: Record<string, string> = {},
  options: { authTimeoutMs?: number; heartbeatMs?: number; matchCap?: { total: number; perTeam: number }; now?: () => number } = {},
) {
  const config = loadConfig({
    SERVER_SOCIAL_ENABLED: "true",
    SERVER_SECRET: TEST_SECRET,
    SERVER_PORT: "0",
    SERVER_BACKUP_DIR: joinPath(tmpdir(), "mcgill-server-test-no-backups"),
    ...env,
  });
  const storage = new SqliteStorage(":memory:");
  const analytics = new SqliteAnalyticsStore(":memory:");
  const mailer = new MemoryMailer();
  const clock = { now: Date.UTC(2026, 11, 1) };
  const { now: nowOpt, ...appOptions } = options;
  const app = await createApp({
    config,
    storage,
    analytics,
    mailer,
    now: nowOpt ?? (() => clock.now),
    ...appOptions,
  });
  const port = await app.listen();
  const base = `http://127.0.0.1:${port}`;
  const sockets: TestSocket[] = [];
  let emails = 0;

  async function request(
    method: string,
    path: string,
    init: { token?: string; body?: unknown; raw?: string; headers?: Record<string, string> } = {},
  ): Promise<HttpResult> {
    const body = init.raw ?? (init.body === undefined ? undefined : JSON.stringify(init.body));
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        ...init.headers,
      },
      body,
    });
    return { status: response.status, body: await response.json(), headers: response.headers };
  }

  const startBody = (email: string) => ({ email, ageAtLeast14: true, policyVersion: POLICY_VERSION });
  const linkToken = (): string => mailer.sent.at(-1)!.link.split("#signin=")[1]!;

  /** Moves the clock past every rate limit window, without reaching the session idle limit. */
  const rest = (): void => {
    clock.now += 60 * 60_000;
  };

  async function signIn(email = `person${++emails}@example.test`): Promise<Client> {
    rest();
    const started = await request("POST", "/api/auth/start", { body: startBody(email) });
    if (started.status !== 202) throw new Error(`start failed: ${started.status}`);
    const verified = await request("POST", "/api/auth/verify", { body: { token: linkToken() } });
    if (verified.status !== 200) throw new Error(`verify failed: ${verified.status}`);
    return { token: verified.body.token, user: verified.body.user, email };
  }

  async function present(): Promise<Client> {
    const client = await signIn();
    await request("PATCH", "/api/me", { token: client.token, body: { presenceOptIn: true } });
    return client;
  }

  async function moderator(): Promise<Client> {
    const client = await signIn();
    await setModerator(config, storage, client.email, true);
    return client;
  }

  async function socket(headers: Record<string, string> = {}, path = WS_PATH): Promise<TestSocket> {
    const s = new TestSocket(new WebSocket(`ws://127.0.0.1:${port}${path}`, { headers }));
    sockets.push(s);
    await once(s.ws, "open");
    return s;
  }

  async function join(client: Client, room = "campus"): Promise<TestSocket> {
    const s = await socket({ Origin: ORIGIN });
    s.sendJson({ t: "hello", v: 1, token: client.token, room });
    const welcome = await s.next();
    if (welcome.t !== "welcome") throw new Error(`not welcomed: ${JSON.stringify(welcome)}`);
    s.welcome = welcome;
    return s;
  }

  async function close(): Promise<void> {
    for (const s of sockets) s.ws.terminate();
    await app.close();
  }

  return { config, storage, mailer, clock, app, port, base, request, startBody, linkToken, rest, signIn, present, moderator, socket, join, close };
}

export type TestServer = Awaited<ReturnType<typeof startServer>>;

export class TestSocket {
  readonly ws: WebSocket;
  welcome!: Extract<ServerControl, { t: "welcome" }>;
  readonly frames: Buffer[] = [];
  readonly closed: Promise<number>;
  private readonly inbox: ServerControl[] = [];
  private waiting: ((message: ServerControl) => void) | null = null;

  constructor(ws: WebSocket) {
    this.ws = ws;
    this.closed = new Promise((resolve) => ws.once("close", (code) => resolve(code)));
    ws.on("error", () => {});
    ws.on("message", (data, isBinary) => {
      if (isBinary) this.frames.push(data as Buffer);
      else {
        this.inbox.push(JSON.parse(String(data)) as ServerControl);
        this.deliver();
      }
    });
  }

  private deliver(): void {
    if (this.waiting && this.inbox.length) {
      const resolve = this.waiting;
      this.waiting = null;
      resolve(this.inbox.shift()!);
    }
  }

  next(): Promise<ServerControl> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("no message")), 2000);
      this.waiting = (message) => {
        clearTimeout(timer);
        resolve(message);
      };
      this.deliver();
    });
  }

  sendJson(value: unknown): void {
    this.ws.send(JSON.stringify(value));
  }

  /** Waits until the server has handled everything sent so far; later messages stay queued behind the pong. */
  async sync(): Promise<ServerControl[]> {
    this.sendJson({ t: "ping" });
    const before: ServerControl[] = [];
    for (let message = await this.next(); message.t !== "pong"; message = await this.next()) before.push(message);
    return before;
  }
}

export function pose(x: number, z: number, extra: Partial<PlayerState> = {}, activity = 0): Uint8Array {
  const state: PlayerState = {
    position: { x, y: 10, z },
    verticalSpeed: 0,
    mode: "ground",
    facing: 0,
    anim: "walk",
    rideAvailable: false,
    mounted: false,
    airJumps: 0,
    ...extra,
  };
  return encodePose(state, campusBounds(), activity);
}
