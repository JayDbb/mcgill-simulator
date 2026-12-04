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
  type FightNote,
  type PeerInfo,
  type ClientControl,
  type ServerControl,
  type WsErrorCode,
  CAPS,
} from "../src/net/protocol.ts";
import { decodeActivity } from "../src/player/poseCodec.ts";
import { checkMovementPlausibility, type PoseSample } from "../src/player/plausibility.ts";
import { hashToken, sessionUser } from "./auth.ts";
import { DeviceService, guestLabel } from "./device.ts";
import type { Config } from "./config.ts";
import { RateLimiter, RATES, TokenBucket } from "./rateLimit.ts";
import type { Storage, User } from "./storage/types.ts";
import { TagArena } from "./tag.ts";
import type { MatchCap } from "../src/snowfight/arenas.ts";
import { InviteBook, MatchBook, type Match, type MatchEvent, type Placement } from "../src/snowfight/match.ts";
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
  /** A guest whose id comes from a device credential (FEAT-309): one body per id, and it may ask for a pairing code. */
  device: boolean;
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
  /** Mute all fights (FEAT-307.6): no invites either way, and no match. Per connection, never stored. */
  fightMute: boolean;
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
  /** Soft cap per snow fight match; tests lower it. Default: 8 in all, 4 a side (src/snowfight/arenas.ts). */
  matchCap?: MatchCap;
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
  /** Device credentials, tickets and pairing codes (FEAT-309). Shared with the HTTP API. */
  readonly devices: DeviceService;
  private readonly tags = new TagArena();
  private readonly invites = new InviteBook();
  private readonly fights: MatchBook;
  private fightTimer: NodeJS.Timeout | undefined;
  private fightClock = 0;
  private nextId = 1;

  constructor(deps: GatewayDeps) {
    this.deps = deps;
    this.devices = new DeviceService(deps.storage, deps.now);
    this.fights = new MatchBook(undefined, deps.matchCap);
    this.connectRate = new RateLimiter(RATES.wsConnectPerIp, deps.now);
    this.heartbeat = setInterval(() => {
      this.tick().catch((error: unknown) => console.error("gateway heartbeat failed:", (error as Error).message));
    }, deps.heartbeatMs ?? HEARTBEAT_MS);
    this.heartbeat.unref();
  }

  /** The count last sent in an `online` message. A welcome carries the current one, so it is also what a new peer knows. */
  private lastOnline = 0;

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
      device: false,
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
      fightMute: false,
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
      return this.hello(peer, control.token, control.room, control.name ?? "", control.look ?? "", control.dev);
    }
    // Nothing but hello is allowed before authentication.
    if (peer.state !== "joined") return this.reject(peer, "unauthorized", WS_CLOSE.unauthorized);
    if (control.t === "ping") return this.send(peer, { t: "pong" });
    if (control.t === "teleport") {
      if (!peer.teleport.take(now)) return this.send(peer, { t: "error", code: "teleport-too-soon" });
      peer.history = [];
      return;
    }
    if (control.t === "pair") {
      if (!peer.device) return this.send(peer, { t: "error", code: "bad-message" });
      const { code, ttl } = this.devices.newPairCode(peer.publicId);
      return this.send(peer, { t: "paircode", code, ttl });
    }
    if (control.t === "fun") {
      peer.fun = control.on;
      return;
    }
    if (control.t === "fight") return; // the old opt-in: a fight needs an accepted invite now
    if (control.t.startsWith("fight") || control.t === "throw") return this.fightMessage(peer, control, now);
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

  // ---- snow fight (FEAT-307): invites, matches, throws and hits only inside a match ------------------------

  private note(peer: Peer, code: FightNote, open?: string[]): void {
    this.send(peer, open && open.length ? { t: "fightnote", code, open } : { t: "fightnote", code });
  }

  /** Two players may fight together: same room, no block either way, neither has fights muted. */
  private canFight(a: Peer, b: Peer): boolean {
    return a !== b && a.room === b.room && this.sees(a, b) && !a.fightMute && !b.fightMute;
  }

  private fightMessage(peer: Peer, control: ClientControl, now: number): void {
    // Off unless the server flag is on: the messages are accepted and ignored, never an error or a strike.
    if (!this.deps.config.snowFightEnabled) return;
    if (control.t === "fightmute") {
      peer.fightMute = control.on;
      if (control.on) this.leaveFights(peer, true);
      return;
    }
    if (control.t === "fightleave") {
      if (!this.fights.matchOf(peer.id)) return this.note(peer, "not-in-match");
      return this.leaveFights(peer, true);
    }
    if (control.t === "fightask") {
      const target = this.peersById(control.to);
      if (peer.fightMute) return this.note(peer, "muted");
      if (this.fights.matchOf(peer.id)) return this.note(peer, "in-match");
      if (!target || !this.canFight(peer, target)) return this.note(peer, "unavailable");
      if (this.fights.matchOf(target.id)) return this.note(peer, "in-match", this.fights.openIds());
      const here = peer.history.at(-1)?.state.position;
      const there = target.history.at(-1)?.state.position;
      const distance = here && there ? Math.hypot(here.x - there.x, here.z - there.z) : Infinity;
      const result = this.invites.ask(peer.id, target.id, distance, now);
      if (!result.ok) return this.note(peer, result.code === "self" ? "unavailable" : result.code);
      this.send(target, { t: "fightask", from: peer.id, name: peer.name });
      this.ensureFightTimer();
      return;
    }
    if (control.t === "fightyes" || control.t === "fightno") {
      const answered = this.invites.answer(peer.id, control.from, now);
      const from = this.peersById(control.from);
      if (!answered.ok) return this.note(peer, answered.code === "expired" ? "timeout" : "unavailable");
      if (control.t === "fightno") {
        if (from) this.note(from, "refused");
        return;
      }
      if (!from || !this.canFight(from, peer)) {
        if (from) this.note(from, "unavailable");
        return this.note(peer, "unavailable");
      }
      const opened = this.fights.open(from.id, peer.id);
      if (!opened.ok) {
        this.note(from, opened.code);
        return this.note(peer, opened.code);
      }
      for (const placed of opened.placed) {
        const member = this.peersById(placed.id);
        if (member) this.start(member, opened.match, placed);
        // Anything else pending for someone who is now fighting is spent.
        this.cancelInvites(placed.id);
      }
      this.ensureFightTimer();
      return;
    }
    if (control.t === "fightjoin") {
      if (peer.fightMute) return this.note(peer, "muted");
      const allowed = (match: Match): boolean =>
        [...match.members.keys()].every((id) => {
          const other = this.peersById(id);
          return other !== undefined && this.canFight(peer, other);
        });
      const joined = this.fights.join(peer.id, control.arena, allowed);
      if (!joined.ok) return this.note(peer, joined.code, joined.open);
      this.cancelInvites(peer.id);
      this.start(peer, joined.match, joined.placed);
      for (const member of joined.match.members.values()) {
        if (member.id !== peer.id) this.sendId(member.id, { t: "fightteam", id: peer.id, team: joined.placed.team });
      }
      this.ensureFightTimer();
      return;
    }
    if (control.t === "throw") {
      // Only a member of a match throws anything that counts; a free-roam throw is dropped without a word.
      const match = this.fights.matchOf(peer.id);
      if (!match || !peer.throws.take(now)) return;
      const at = peer.history.at(-1)?.state.position;
      if (!at || Math.hypot(at.x - control.x, at.z - control.z) > 4 || Math.abs(at.y - control.y) > 6) return;
      if (!this.fights.throw(peer.id, control.yaw, control.pitch, control.p)) return;
      const ball = { x: control.x, y: control.y, z: control.z, yaw: control.yaw, pitch: control.pitch, p: control.p };
      for (const id of match.members.keys()) if (id !== peer.id) this.sendId(id, { t: "throw", from: peer.id, ...ball });
      return;
    }
    this.send(peer, { t: "error", code: "bad-message" });
  }

  /** Tells a player they are in the match, on a team, and where to stand; the server will accept any pose after it. */
  private start(peer: Peer, match: Match, placed: Placement): void {
    peer.history = [];
    this.send(peer, {
      t: "fightstart", arena: match.arena.id, team: placed.team, x: placed.pad.x, z: placed.pad.z, yaw: placed.pad.yaw,
      roster: this.fights.roster(match),
    });
  }

  private sendId(id: number, message: ServerControl): void {
    const peer = this.peersById(id);
    if (peer) this.send(peer, message);
  }

  /** Spends the invites a peer sent or was sent and tells the other side. */
  private cancelInvites(id: number): void {
    for (const invite of this.invites.drop(id)) {
      const other = invite.from === id ? invite.to : invite.from;
      this.sendId(other, { t: "fightnote", code: "unavailable" });
    }
  }

  /** Takes a peer out of any match (and spends their invites). Everyone else in the match hears; the match ends with its last member. */
  private leaveFights(peer: Peer, tellPeer: boolean): void {
    this.cancelInvites(peer.id);
    const out = this.fights.leave(peer.id);
    if (!out) return;
    if (tellPeer) this.send(peer, { t: "fightend" });
    for (const id of out.match.members.keys()) this.sendId(id, { t: "fightleft", id: peer.id });
    // A match with nobody left has nothing to tell.
  }

  /** After a block changes, two members who are now blocked cannot stay in the same match: the later joiner goes home. */
  private enforceFightBlocks(): void {
    for (const match of this.fights.all()) {
      const ids = [...match.members.keys()];
      const gone = new Set<number>();
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const a = this.peersById(ids[i]!);
          const b = this.peersById(ids[j]!);
          if (a && b && !gone.has(a.id) && !gone.has(b.id) && !this.sees(a, b)) gone.add(b.id);
        }
      }
      for (const id of gone) {
        const peer = this.peersById(id);
        if (peer) this.leaveFights(peer, true);
      }
    }
    // An invite between two people who have blocked each other is void.
    for (const peer of this.joined()) {
      for (const other of this.joined()) {
        if (peer.id >= other.id || this.sees(peer, other)) continue;
        for (const invite of this.invites.dropBetween(peer.id, other.id)) {
          this.sendId(invite.from, { t: "fightnote", code: "unavailable" });
          this.sendId(invite.to, { t: "fightnote", code: "unavailable" });
        }
      }
    }
  }

  private ensureFightTimer(): void {
    if (this.fightTimer) return;
    this.fightClock = performance.now();
    this.fightTimer = setInterval(() => this.fightTick(), 50);
    this.fightTimer.unref();
  }

  /** The server's fight clock: balls fly, hits are decided, the fallen get up, unanswered invites run out. */
  private fightTick(): void {
    const t = performance.now();
    const dt = Math.min(0.1, Math.max(0, (t - this.fightClock) / 1000));
    this.fightClock = t;
    for (const invite of this.invites.expire(this.deps.now())) {
      this.sendId(invite.from, { t: "fightnote", code: "timeout" });
      this.sendId(invite.to, { t: "fightnote", code: "timeout" });
    }
    for (const { match, event } of this.fights.step(dt)) this.deliver(match, event);
    if (this.fights.live() === 0 && this.invites.pending() === 0) {
      clearInterval(this.fightTimer);
      this.fightTimer = undefined;
    }
  }

  private deliver(match: Match, event: MatchEvent): void {
    const message: ServerControl = event.type === "hit"
      ? { t: "hit", eid: event.eid, by: event.by, target: event.target, dmg: event.dmg, hp: event.hp, from: Math.round(event.from * 100) / 100 }
      : event.type === "knockout"
        ? { t: "knockout", eid: event.eid, by: event.by, target: event.target }
        : { t: "respawn", eid: event.eid, target: event.target, x: Math.round(event.x * 10) / 10, z: Math.round(event.z * 10) / 10 };
    for (const id of match.members.keys()) this.sendId(id, message);
    if (event.type === "respawn") {
      // The server moved them: their next pose is not a jump.
      const peer = this.peersById(event.target);
      if (peer) peer.history = [];
      const member = match.members.get(event.target);
      if (member) member.pos = null;
    }
  }

  private peersById(id: number): Peer | undefined {
    for (const peer of this.peers) if (peer.state === "joined" && peer.id === id) return peer;
    return undefined;
  }

  private async hello(peer: Peer, token: string, room: string, savedName: string, look: string, dev?: string): Promise<void> {
    peer.state = "authenticating";
    // Guest presence: empty token, ephemeral id, visible, and able to talk in the room (FEAT-306.2).
    if (token === "") {
      if ((peer.state as Peer["state"]) === "closed") return;
      // A device ticket gives a stable guest id. It is checked first and used up only once the join cannot fail.
      const deviceGuest = dev === undefined ? null : this.devices.peekTicket(dev);
      if (dev !== undefined && deviceGuest === null) return this.reject(peer, "unauthorized", WS_CLOSE.unauthorized);
      // One body per person: a second join with the same device identity takes over from the first.
      if (deviceGuest !== null) for (const other of this.joined()) if (other.publicId === deviceGuest) this.drop(other, WS_CLOSE.replaced);
      const members = this.joined().filter((p) => p.room === room);
      if (members.length >= this.deps.config.roomCapacity) return this.reject(peer, "room-full", WS_CLOSE.roomFull);
      clearTimeout(peer.authTimer);
      const guestId = deviceGuest ?? randomBytes(16).toString("base64url");
      if (dev !== undefined) this.devices.redeemTicket(dev);
      const guestLabelText = deviceGuest === null ? `Guest ${randomBytes(2).toString("hex")}` : guestLabel(guestId);
      Object.assign(peer, {
        state: "joined",
        id: this.nextId++,
        room,
        tokenHash: "",
        userId: 0,
        publicId: guestId,
        device: deviceGuest !== null,
        name: savedName || guestLabelText,
        fallbackName: guestLabelText,
        characterName: savedName,
        look,
        chatEligible: false,
        hidden: new Set<string>(),
      } satisfies Partial<Peer>);
      const visible = members.filter((other) => this.sees(peer, other));
      // A device guest gets the next ticket, so a dropped connection comes back as the same guest without asking the authenticator again.
      const ticket = peer.device ? this.devices.issueTicket(guestId) : undefined;
      this.send(peer, {
        t: "welcome", v: PROTOCOL_VERSION, id: peer.id, room, peers: visible.map(info), caps: this.caps(), online: this.online(),
        ...(ticket ? { ticket } : {}),
      });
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
    this.send(peer, { t: "welcome", v: PROTOCOL_VERSION, id: peer.id, room, peers: visible.map(info), caps: this.caps(), online: this.online() });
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
    this.fights.setPosition(peer.id, { ...state.position });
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
    this.enforceFightBlocks();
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
    this.announceOnline();
    // Catches expiry and changes made outside this process, such as by the command line.
    await this.revalidate();
  }

  close(): void {
    clearInterval(this.heartbeat);
    clearInterval(this.fightTimer);
    for (const peer of this.peers) {
      this.forget(peer);
      peer.socket.terminate();
    }
    this.wss.close();
  }

  /** Tells everyone the number of connected players when it changed since the last time. Count only, no names. */
  private announceOnline(): void {
    const n = this.online();
    if (n === this.lastOnline) return;
    this.lastOnline = n;
    for (const peer of this.joined()) this.send(peer, { t: "online", n });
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
    return this.deps.config.snowFightEnabled
      ? [CAPS.activity, CAPS.fun, CAPS.match, CAPS.device]
      : [CAPS.activity, CAPS.fun, CAPS.device];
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
    const wasJoined = peer.state === "joined";
    const others = wasJoined ? this.roommates(peer) : [];
    if (wasJoined) this.leaveFights(peer, false);
    peer.state = "closed";
    this.peers.delete(peer);
    for (const other of others) this.send(other, { t: "leave", id: peer.id });
  }
}

function info(peer: Peer): PeerInfo {
  return { id: peer.id, publicId: peer.publicId, name: peer.name, look: peer.look };
}
