/**
 * WebSocket gateway (INF-301.3): authenticated rooms that relay presence.
 * Foundation only. Reconnect, interest management and interpolation belong to FEAT-301.
 * Positions are checked for plausibility but are still client claims: tag, leaderboards
 * and moderation must not trust them. Poses are never stored.
 * FEAT-306.2: an empty hello token joins as a guest (poses only; no chat).
 */
import { randomBytes } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer, type RawData } from "ws";
import { campusBounds } from "../src/core/coords.ts";
import {
  MAX_WS_MESSAGE_BYTES,
  PEER_ID_BYTES,
  PROTOCOL_VERSION,
  WS_CLOSE,
  WS_PATH,
  type PeerInfo,
  type ServerControl,
  type WsErrorCode,
  CAPS,
} from "../src/net/protocol.ts";
import { decodeActivity } from "../src/player/poseCodec.ts";
import { checkMovementPlausibility, type PoseSample } from "../src/player/plausibility.ts";
import { hashToken, sessionUser } from "./auth.ts";
import type { Config } from "./config.ts";
import { RateLimiter, RATES, TokenBucket } from "./rateLimit.ts";
import type { Storage, User } from "./storage/types.ts";
import { TagArena } from "./tag.ts";
import { clientControl, clientPose } from "./validate.ts";

export const AUTH_TIMEOUT_MS = 5000;
export const HEARTBEAT_MS = 30_000;
export const MAX_CONNECTIONS_PER_IP = 8;
const MAX_STRIKES = 10;
/** Poses are dropped for a slow reader past the first limit; the connection ends past the second. */
const SKIP_POSE_BUFFER = 64 * 1024;
const MAX_BUFFER = 1024 * 1024;
/** Longest silence counted as travel time, so waiting cannot buy an arbitrary jump. */
const MAX_GAP_S = 2;
/** Movement is also checked against a sample about this old, so many small hops cannot add up. */
const WINDOW_S = 1;

interface Peer {
  socket: WebSocket;
  ip: string;
  alive: boolean;
  state: "new" | "authenticating" | "joined" | "closed";
  id: number;
  room: string;
  tokenHash: string;
  userId: number;
  publicId: string;
  name: string;
  /** Name to use when the saved character name is blank. */
  fallbackName: string;
  /** Saved character name. Blank keeps the fallback. */
  characterName: string;
  /** Saved look code. Blank draws the default outfit. */
  look: string;
  /** True for McGill-eligible accounts. Stored chat stays gated; room speech does not. */
  chatEligible: boolean;
  /** Public ids this peer must not see or be seen by. */
  hidden: Set<string>;
  history: PoseSample[];
  control: TokenBucket;
  pose: TokenBucket;
  teleport: TokenBucket;
  throws: TokenBucket;
  /** Snow fight opt-in (FEAT-307); only ever true while the server flag is on. */
  fight: boolean;
  /** The player has Fun Mode on (the client says so): Fun Mode speed limits apply to this peer only. */
  fun: boolean;
  warned: TokenBucket;
  strikes: number;
  authTimer: NodeJS.Timeout | undefined;
}

/** True when this sample could follow the peer's recent samples. */
export function plausible(history: readonly PoseSample[], next: PoseSample, fun = false): boolean {
  const last = history.at(-1);
  if (!last) return true;
  const anchor = history.findLast((s) => next.time - s.time >= WINDOW_S) ?? history[0]!;
  return [last, anchor].every((from) => {
    // Packets can arrive bunched, so a gap has a floor as well as a ceiling.
    const dt = Math.min(MAX_GAP_S, Math.max(1 / 30, next.time - from.time));
    return checkMovementPlausibility({ ...from, time: next.time - dt }, next, { fun }).ok;
  });
}

export interface GatewayDeps {
  config: Config;
  storage: Storage;
  now: () => number;
  authTimeoutMs?: number;
  heartbeatMs?: number;
}

/** Hostnames the browser connected to: the Host header, then the proxy's forwarded host. */
function connectedHosts(request: IncomingMessage): string[] {
  const raw = [request.headers.host, request.headers["x-forwarded-host"]];
  const names: string[] = [];
  for (const value of raw) {
    const text = Array.isArray(value) ? value.join(",") : value;
    if (!text) continue;
    for (const part of text.split(",")) {
      const host = part.trim().replace(/:\d+$/, "").toLowerCase();
      if (host) names.push(host);
    }
  }
  return names;
}

/**
 * Listed origins are allowed. On a public host the https address the browser actually opened is too.
 * A page on another site still does not match.
 */
export function originAllowed(
  origin: string | undefined,
  request: IncomingMessage,
  config: Pick<Config, "allowedOrigins" | "publicHost">,
): boolean {
  if (origin === undefined || config.allowedOrigins.includes(origin)) return true;
  if (!config.publicHost) return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  return connectedHosts(request).includes(parsed.hostname.toLowerCase());
}

export class Gateway {
  private readonly wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_WS_MESSAGE_BYTES,
    perMessageDeflate: false,
  });
  private readonly peers = new Set<Peer>();
  private readonly connectRate: RateLimiter;
  private readonly deps: GatewayDeps;
  private readonly bounds = campusBounds();
  private readonly heartbeat: NodeJS.Timeout;
  private readonly tags = new TagArena();
  private nextId = 1;

  constructor(deps: GatewayDeps) {
    this.deps = deps;
    this.connectRate = new RateLimiter(RATES.wsConnectPerIp, deps.now);
    this.heartbeat = setInterval(() => {
      this.tick().catch((error: unknown) => console.error("gateway heartbeat failed:", (error as Error).message));
    }, deps.heartbeatMs ?? HEARTBEAT_MS);
    this.heartbeat.unref();
  }

  online(): number {
    return this.joined().length;
  }

  upgrade(request: IncomingMessage, socket: Duplex, head: Buffer): void {
    const ip = request.socket.remoteAddress ?? "unknown";
    const refuse = (status: string): void => {
      // end() alone only half-closes: a client that never closes its side would keep the socket,
      // filling the server's connection limit and stalling shutdown. Destroy once flushed.
      socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy());
      // For a peer that never lets the response flush.
      setTimeout(() => socket.destroy(), 1000).unref();
    };
    socket.on("error", () => socket.destroy());
    const origin = request.headers.origin;
    if (!this.deps.config.socialEnabled) return refuse("503 Service Unavailable");
    // No query string: tokens belong in the hello message, not in URLs.
    if (request.url !== WS_PATH) return refuse("404 Not Found");
    if (!originAllowed(origin, request, this.deps.config)) return refuse("403 Forbidden");
    if (!this.connectRate.take(ip)) return refuse("429 Too Many Requests");
    const fromIp = [...this.peers].filter((p) => p.ip === ip).length;
    if (this.peers.size >= this.deps.config.maxConnections || fromIp >= MAX_CONNECTIONS_PER_IP) {
      return refuse("503 Service Unavailable");
    }
    this.wss.handleUpgrade(request, socket, head, (ws) => this.accept(ws, ip));
  }

  private accept(socket: WebSocket, ip: string): void {
    const now = this.deps.now();
    const peer: Peer = {
      socket,
      ip,
      alive: true,
      state: "new",
      id: 0,
      room: "",
      tokenHash: "",
      userId: 0,
      publicId: "",
      name: "",
      fallbackName: "",
      characterName: "",
      look: "",
      chatEligible: false,
      hidden: new Set(),
      history: [],
      control: new TokenBucket(RATES.wsControl, now),
      pose: new TokenBucket(RATES.wsPose, now),
      teleport: new TokenBucket(RATES.wsTeleport, now),
      throws: new TokenBucket(RATES.wsThrow, now),
      fight: false,
      fun: false,
      warned: new TokenBucket({ burst: 1, windowMs: 1000 }, now),
      strikes: 0,
      authTimer: undefined,
    };
    peer.authTimer = setTimeout(() => this.drop(peer, WS_CLOSE.authTimeout), this.deps.authTimeoutMs ?? AUTH_TIMEOUT_MS);
    this.peers.add(peer);
    socket.on("error", () => this.drop(peer, WS_CLOSE.policy));
    socket.on("close", () => this.forget(peer));
    socket.on("pong", () => {
      peer.alive = true;
    });
    // Protocol pings share the control budget; ws itself caps unanswered automatic pongs.
    socket.on("ping", () => {
      if (!peer.control.take(this.deps.now())) this.drop(peer, WS_CLOSE.policy);
    });
    socket.on("message", (data, isBinary) => {
      this.message(peer, data, isBinary).catch((error: unknown) => {
        console.error("gateway message failed:", (error as Error).message);
        this.drop(peer, 1011);
      });
    });
  }

  private async message(peer: Peer, data: RawData, isBinary: boolean): Promise<void> {
    if (peer.state === "closed") return;
    const now = this.deps.now();
    if (!(isBinary ? peer.pose : peer.control).take(now)) {
      this.warn(peer, "rate-limited");
      return this.strike(peer);
    }
    if (isBinary) return this.pose(peer, data as Buffer);
    let control;
    try {
      control = clientControl((data as Buffer).toString("utf8"));
    } catch {
      this.send(peer, { t: "error", code: "bad-message" });
      return peer.state === "joined" ? this.strike(peer) : this.drop(peer, WS_CLOSE.policy);
    }
    if (control.t === "hello") {
      if (peer.state !== "new") return this.strike(peer);
      if (control.v !== PROTOCOL_VERSION) return this.drop(peer, WS_CLOSE.policy);
      return this.hello(peer, control.token, control.room, control.name ?? "", control.look ?? "");
    }
    // Nothing but hello is allowed before authentication.
    if (peer.state !== "joined") return this.reject(peer, "unauthorized", WS_CLOSE.unauthorized);
    if (control.t === "ping") return this.send(peer, { t: "pong" });
    if (control.t === "teleport") {
      if (!peer.teleport.take(now)) return this.send(peer, { t: "error", code: "teleport-too-soon" });
      peer.history = [];
      return;
    }
    if (control.t === "fun") {
      peer.fun = control.on;
      return;
    }
    if (control.t === "fight") {
      // Off by default on the server: accepted, and nothing happens.
      if (!this.deps.config.snowFightEnabled || peer.fight === control.on) return;
      peer.fight = control.on;
      for (const other of this.roommates(peer)) this.send(other, { t: "fight", id: peer.id, on: control.on });
      return;
    }
    if (control.t === "throw") {
      if (!this.deps.config.snowFightEnabled || !peer.fight || !peer.throws.take(now)) return;
      // Visual only: the origin must be where the thrower is, and nothing is decided here.
      const at = peer.history.at(-1)?.state.position;
      if (!at || Math.hypot(at.x - control.x, at.z - control.z) > 4 || Math.abs(at.y - control.y) > 6) return;
      const ball = { x: control.x, y: control.y, z: control.z, yaw: control.yaw, pitch: control.pitch, p: control.p };
      for (const other of this.roommates(peer)) if (other.fight) this.send(other, { t: "throw", from: peer.id, ...ball });
      return;
    }
    if (control.t === "profile") {
      if (peer.state !== "joined") return;
      peer.characterName = control.name;
      peer.look = control.look;
      peer.name = control.name || peer.fallbackName || peer.name;
      const notice = { t: "join" as const, peer: info(peer) };
      for (const other of this.roommates(peer)) this.send(other, notice);
      return;
    }
    if (control.t === "say" || control.t === "g") {
      const message = { t: control.t, from: peer.id, name: peer.name, text: control.text } as const;
      if (control.t === "g") {
        for (const other of this.roommates(peer)) this.send(other, message);
      } else {
        const here = peer.history.at(-1)?.state.position;
        for (const other of this.roommates(peer)) {
          const there = other.history.at(-1)?.state.position;
          if (here && there && Math.hypot(here.x - there.x, here.z - there.z) > 40) continue;
          this.send(other, message);
        }
      }
      this.send(peer, message);
      return;
    }
    if (control.t === "tagask") {
      const target = this.peersById(control.to);
      if (!target || target.room !== peer.room || !this.sees(peer, target)) {
        return this.send(peer, { t: "error", code: "bad-message" });
      }
      const fromPos = peer.history.at(-1)?.state.position ?? { x: 0, z: 0 };
      const toPos = target.history.at(-1)?.state.position ?? { x: 0, z: 0 };
      const result = this.tags.ask(
        peer.room,
        { id: peer.id, publicId: peer.publicId, name: peer.name, x: fromPos.x, z: fromPos.z, itMs: 0, immuneUntil: 0 },
        target.id,
        toPos,
        now,
      );
      if (!result.ok) return this.send(peer, { t: "error", code: "bad-message" });
      this.send(target, { t: "tagask", from: peer.id, name: peer.name, fun: false });
      return;
    }
    if (control.t === "tagyes" || control.t === "tagno") {
      const pos = peer.history.at(-1)?.state.position ?? { x: 0, z: 0 };
      const result = this.tags.answer(
        peer.room,
        peer.id,
        control.t === "tagyes",
        control.t === "tagyes"
          ? { id: peer.id, publicId: peer.publicId, name: peer.name, x: pos.x, z: pos.z, itMs: 0, immuneUntil: 0 }
          : null,
        now,
      );
      if (!result.ok) return this.send(peer, { t: "error", code: "bad-message" });
      if (result.game.phase === "countdown" && result.game.itId != null) {
        for (const other of this.joined().filter((p) => p.room === peer.room)) {
          this.send(other, { t: "tagstart", it: result.game.itId, endsAt: result.game.phaseEndsAt });
        }
      }
      return;
    }
    if (control.t === "tagquit") {
      this.tags.quit(peer.room, peer.id);
      return;
    }
    this.send(peer, { t: "error", code: "bad-message" });
  }

  private peersById(id: number): Peer | undefined {
    for (const peer of this.peers) if (peer.state === "joined" && peer.id === id) return peer;
    return undefined;
  }

  private async hello(peer: Peer, token: string, room: string, savedName: string, look: string): Promise<void> {
    peer.state = "authenticating";
    // Guest presence: empty token, ephemeral id, visible, and able to talk in the room (FEAT-306.2).
    if (token === "") {
      if ((peer.state as Peer["state"]) === "closed") return;
      const members = this.joined().filter((p) => p.room === room);
      if (members.length >= this.deps.config.roomCapacity) return this.reject(peer, "room-full", WS_CLOSE.roomFull);
      clearTimeout(peer.authTimer);
      const guestLabel = `Guest ${randomBytes(2).toString("hex")}`;
      Object.assign(peer, {
        state: "joined",
        id: this.nextId++,
        room,
        tokenHash: "",
        userId: 0,
        publicId: randomBytes(16).toString("base64url"),
        name: savedName || guestLabel,
        fallbackName: guestLabel,
        characterName: savedName,
        look,
        chatEligible: false,
        hidden: new Set<string>(),
      } satisfies Partial<Peer>);
      const visible = members.filter((other) => this.sees(peer, other));
      this.send(peer, { t: "welcome", v: PROTOCOL_VERSION, id: peer.id, room, peers: visible.map(info), caps: this.caps() });
      for (const other of visible) this.send(other, { t: "join", peer: info(peer) });
      return;
    }
    const tokenHash = hashToken(token);
    const user = await sessionUser(this.deps, tokenHash);
    const hidden = user ? await this.deps.storage.hiddenFrom(user.id) : [];
    // The socket may have closed while storage was answering.
    if ((peer.state as Peer["state"]) === "closed") return;
    if (!user) return this.reject(peer, "unauthorized", WS_CLOSE.unauthorized);
    if (!user.presenceOptIn) return this.reject(peer, "presence-off", WS_CLOSE.presenceOff);
    // One live connection per account.
    for (const other of this.joined()) if (other.userId === user.id) this.drop(other, WS_CLOSE.replaced);
    const members = this.joined().filter((p) => p.room === room);
    if (members.length >= this.deps.config.roomCapacity) return this.reject(peer, "room-full", WS_CLOSE.roomFull);
    clearTimeout(peer.authTimer);
    Object.assign(peer, {
      state: "joined",
      id: this.nextId++,
      room,
      tokenHash,
      userId: user.id,
      publicId: user.publicId,
      name: savedName || user.displayName,
      fallbackName: user.displayName,
      characterName: savedName,
      look,
      chatEligible: user.mcgillEligibility === "verified",
      hidden: new Set(hidden),
    } satisfies Partial<Peer>);
    const visible = members.filter((other) => this.sees(peer, other));
    this.send(peer, { t: "welcome", v: PROTOCOL_VERSION, id: peer.id, room, peers: visible.map(info), caps: this.caps() });
    for (const other of visible) this.send(other, { t: "join", peer: info(peer) });
  }

  private pose(peer: Peer, data: Buffer): void {
    if (peer.state !== "joined") return this.reject(peer, "unauthorized", WS_CLOSE.unauthorized);
    const state = clientPose(data, this.bounds);
    if (!state) {
      this.warn(peer, "bad-message");
      return this.strike(peer);
    }
    const activity = decodeActivity(data);
    const sample = { state, time: this.deps.now() / 1000, activity };
    // Implausible poses are not relayed, but earn no strike: lag can cause them.
    if (!plausible(peer.history, sample, peer.fun)) return this.warn(peer, "implausible-movement");
    peer.history.push(sample);
    while (peer.history.length > 1 && sample.time - peer.history[1]!.time >= WINDOW_S) peer.history.shift();
    const frame = Buffer.allocUnsafe(PEER_ID_BYTES + data.length);
    frame.writeUInt32LE(peer.id, 0);
    data.copy(frame, PEER_ID_BYTES);
    // Unknown activity codes are dropped, not relayed.
    frame[PEER_ID_BYTES + 12] = activity;
    for (const other of this.roommates(peer)) {
      if (other.socket.bufferedAmount > MAX_BUFFER) this.drop(other, WS_CLOSE.policy);
      else if (other.socket.bufferedAmount <= SKIP_POSE_BUFFER) other.socket.send(frame);
    }
  }

  /** Ends connections whose session, ban state or opt-in no longer allows them. Call after any such change. */
  async revalidate(only?: (publicId: string) => boolean): Promise<void> {
    for (const peer of this.joined()) {
      if (only && !only(peer.publicId)) continue;
      // Guests have no session to revoke.
      if (peer.userId === 0 || peer.tokenHash === "") continue;
      const user = await sessionUser(this.deps, peer.tokenHash);
      if (!user || !user.presenceOptIn) this.drop(peer, WS_CLOSE.revoked);
      else this.rename(peer, user);
    }
  }

  private rename(peer: Peer, user: User): void {
    if (peer.state !== "joined") return;
    peer.fallbackName = user.displayName;
    peer.chatEligible = user.mcgillEligibility === "verified";
    const shown = peer.characterName || user.displayName;
    if (peer.name === shown) return;
    peer.name = shown;
    for (const other of this.roommates(peer)) this.send(other, { t: "join", peer: info(peer) });
  }

  /** Applies changed block lists to everyone connected. */
  async refreshBlocks(): Promise<void> {
    const lists = new Map<Peer, Set<string>>();
    for (const peer of this.joined()) {
      lists.set(peer, peer.userId === 0 ? new Set() : new Set(await this.deps.storage.hiddenFrom(peer.userId)));
    }
    const peers = this.joined().filter((p) => lists.has(p));
    for (const a of peers) {
      for (const b of peers) {
        if (a === b || a.room !== b.room) continue;
        const was = this.sees(a, b);
        const is = !lists.get(a)!.has(b.publicId) && !lists.get(b)!.has(a.publicId);
        if (was && !is) this.send(a, { t: "leave", id: b.id });
        if (!was && is) this.send(a, { t: "join", peer: info(b) });
      }
    }
    for (const peer of peers) peer.hidden = lists.get(peer)!;
  }

  private async tick(): Promise<void> {
    for (const peer of this.peers) {
      if (!peer.alive) {
        this.forget(peer);
        peer.socket.terminate();
        continue;
      }
      peer.alive = false;
      if (peer.socket.readyState === WebSocket.OPEN) peer.socket.ping();
    }
    this.connectRate.prune();
    // Catches expiry and changes made outside this process, such as by the command line.
    await this.revalidate();
  }

  close(): void {
    clearInterval(this.heartbeat);
    for (const peer of this.peers) {
      this.forget(peer);
      peer.socket.terminate();
    }
    this.wss.close();
  }

  private joined(): Peer[] {
    return [...this.peers].filter((p) => p.state === "joined");
  }

  private sees(a: Peer, b: Peer): boolean {
    return !a.hidden.has(b.publicId) && !b.hidden.has(a.publicId);
  }

  /** Others in the same room with no block in either direction. */
  private roommates(peer: Peer): Peer[] {
    return this.joined().filter((other) => other !== peer && other.room === peer.room && this.sees(peer, other));
  }

  /** What this server understands, for the welcome (src/net/protocol.ts CAPS); old servers send none. */
  private caps(): string[] {
    return this.deps.config.snowFightEnabled ? [CAPS.activity, CAPS.fun, CAPS.fight, CAPS.throw] : [CAPS.activity, CAPS.fun];
  }

  private send(peer: Peer, message: ServerControl): void {
    if (peer.socket.readyState !== WebSocket.OPEN) return;
    if (peer.socket.bufferedAmount > MAX_BUFFER) return this.drop(peer, WS_CLOSE.policy);
    peer.socket.send(JSON.stringify(message));
  }

  private warn(peer: Peer, code: WsErrorCode): void {
    if (peer.warned.take(this.deps.now())) this.send(peer, { t: "error", code });
  }

  private strike(peer: Peer): void {
    peer.strikes += 1;
    if (peer.strikes >= MAX_STRIKES) this.drop(peer, WS_CLOSE.policy);
  }

  private reject(peer: Peer, code: WsErrorCode, closeCode: number): void {
    this.send(peer, { t: "error", code });
    this.drop(peer, closeCode);
  }

  private drop(peer: Peer, code: number): void {
    if (peer.state === "closed") return;
    this.forget(peer);
    peer.socket.close(code);
    // Do not wait long for a client that ignores the close handshake.
    setTimeout(() => peer.socket.terminate(), 1000).unref();
  }

  private forget(peer: Peer): void {
    clearTimeout(peer.authTimer);
    const others = peer.state === "joined" ? this.roommates(peer) : [];
    peer.state = "closed";
    this.peers.delete(peer);
    for (const other of others) this.send(other, { t: "leave", id: peer.id });
  }
}

function info(peer: Peer): PeerInfo {
  return { id: peer.id, publicId: peer.publicId, name: peer.name, look: peer.look, ...(peer.fight ? { fight: true as const } : {}) };
}
