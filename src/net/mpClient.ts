/**
 * FEAT-301.1: rooms, capacity, ping and reconnect for the multiplayer WebSocket.
 * Social stays off until the caller supplies a live loopback session token.
 */
import type { Bounds } from "../core/coords.ts";
import type { PlayerState } from "../player/controller.ts";
import { encodePose, POSE_BYTES } from "../player/poseCodec.ts";
import {
  CAPS,
  PEER_ID_BYTES,
  PROTOCOL_VERSION,
  ROOM_PATTERN,
  WS_CLOSE,
  WS_PATH,
  type PeerInfo,
  type ServerControl,
  type WsErrorCode,
} from "./protocol.ts";

export const DEFAULT_ROOM = "campus";
const PING_MS = 30_000;
const MAX_BACKOFF_MS = 30_000;
const MAX_ROOM_ATTEMPTS = 8;

export type MpStatus = "closed" | "connecting" | "joined";

export interface MpPeer extends PeerInfo {
  lastPose: Uint8Array | null;
  lastPoseAt: number;
}

/** The snow fight match this connection is in (FEAT-307), kept from the server's messages. Null in free roam. */
export interface MpMatch {
  arena: string;
  team: "A" | "B";
  /** Everyone in the match by connection id, with their team. */
  members: Map<number, "A" | "B">;
}

export interface SocketLike {
  binaryType: BinaryType;
  send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void;
  close(code?: number, reason?: string): void;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface MpClientOptions {
  open?: (url: string) => SocketLike;
  now?: () => number;
  rooms?: readonly string[];
}

export class MpClient {
  status: MpStatus = "closed";
  room = DEFAULT_ROOM;
  selfId = 0;
  lastError: WsErrorCode | "closed" | null = null;
  readonly peers = new Map<number, MpPeer>();
  /** Players connected to the server in all rooms (yourself included), as the server last said; 0 when unknown (older server). Read it through `onlineCount()`. */
  private online = 0;
  /** Null in free roam: nothing that counts as a hit can reach this player outside a match. */
  match: MpMatch | null = null;
  /** Another window or browser of the same person took over this connection (FEAT-309). It stays closed until the caller connects again. */
  replaced = false;
  /** The latest pairing code from the server, for showing to the person. */
  pairCode: { code: string; expiresAt: number } | null = null;
  /** Called with each new device ticket from a welcome; the caller keeps it for the next connection. */
  onTicket: ((ticket: string) => void) | null = null;
  /** Called when the server refused the device ticket (expired, used or unknown). The caller may fetch a new one. */
  onTicketRejected: (() => void) | null = null;
  /** Single-use device ticket for the next hello (guests only). Empty: an ordinary ephemeral guest. */
  private deviceTicket = "";
  /** Mute all fights (remembered by the caller, sent again after a reconnect). */
  private fightMuted = false;
  /** What the server said it understands in its welcome. Empty for an older server (no `caps`). */
  private caps = new Set<string>();
  private fun = false;
  private funSent = false;
  private socket: SocketLike | null = null;
  private token = "";
  private origin = "";
  private roomIndex = 0;
  private backoffMs = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private intentionalClose = false;
  private profileName = "";
  private profileLook = "";
  private readonly rooms: string[];
  private readonly open: (url: string) => SocketLike;
  private readonly now: () => number;
  private readonly listeners = new Set<() => void>();

  constructor(opts: MpClientOptions = {}) {
    this.open = opts.open ?? ((url) => new WebSocket(url) as unknown as SocketLike);
    this.now = opts.now ?? (() => performance.now());
    this.rooms = [...(opts.rooms ?? roomCandidates(DEFAULT_ROOM))];
  }

  onChange(listener: () => void): void {
    this.listeners.add(listener);
  }

  /** Whether the connected server advertised a capability (src/net/protocol.ts CAPS). */
  has(cap: string): boolean {
    return this.caps.has(cap);
  }

  /** A device ticket (src/net/deviceIdentity.ts) for the next hello. Ignored when signed in. */
  setDeviceTicket(ticket: string): void {
    this.deviceTicket = ticket;
  }

  /** Reconnect now, for example after a new device ticket arrived while joined as an ordinary guest. */
  reconnect(): void {
    if (!this.origin) return;
    this.intentionalClose = false;
    this.replaced = false;
    this.openSocket();
  }

  /** Players connected to the server, or 0 when not joined or the server does not say. Count only. */
  onlineCount(): number {
    return this.status === "joined" ? this.online : 0;
  }

  /** The pairing code while it is still valid, else null. */
  livePairCode(): string | null {
    return this.pairCode && this.pairCode.expiresAt > this.now() ? this.pairCode.code : null;
  }

  /** Ask for a pairing code another browser on this device can enter. Needs a server with `device` and a device guest. */
  requestPairCode(): void {
    if (this.status !== "joined" || !this.socket || !this.caps.has(CAPS.device)) return;
    this.socket.send(JSON.stringify({ t: "pair" }));
  }

  /** Start (or restart) presence for an authenticated loopback session. */
  connect(origin: string, token: string): void {
    this.origin = origin.replace(/\/$/, "");
    this.token = token;
    this.intentionalClose = false;
    this.replaced = false;
    this.roomIndex = 0;
    this.backoffMs = 1000;
    this.openSocket();
  }

  disconnect(): void {
    this.intentionalClose = true;
    this.clearTimers();
    const socket = this.socket;
    this.socket = null;
    this.status = "closed";
    this.peers.clear();
    this.match = null;
    this.caps = new Set();
    this.selfId = 0;
    this.replaced = false;
    this.pairCode = null;
    socket?.close();
    this.emit();
  }

  /** Upload a quantized pose while joined. */
  sendPose(state: PlayerState, bounds: Bounds, activity = 0): void {
    if (this.status !== "joined" || !this.socket) return;
    // An older server counts a nonzero activity byte as a malformed frame (a strike): send 0 to it.
    const bytes = encodePose(state, bounds, this.caps.has(CAPS.activity) ? activity : 0);
    this.socket.send(bytes);
  }

  sendTeleport(): void {
    if (this.status !== "joined" || !this.socket) return;
    this.socket.send(JSON.stringify({ t: "teleport" }));
  }

  sendChat(scope: "nearby" | "campus", text: string): void {
    if (this.status !== "joined" || !this.socket) return;
    this.socket.send(JSON.stringify({ t: scope === "nearby" ? "say" : "g", text }));
  }

  /** Saved character name and look. Sent with hello, and again while joined when they change. */
  setProfile(name: string, look: string): void {
    this.profileName = name.trim().slice(0, 24);
    this.profileLook = look;
    if (this.status !== "joined" || !this.socket) return;
    this.socket.send(JSON.stringify({ t: "profile", name: this.profileName, look: this.profileLook }));
  }

  sendTag(message: { t: "tagask"; to: number } | { t: "tagyes" | "tagno"; from: number } | { t: "tagquit" }): void {
    if (this.status !== "joined" || !this.socket) return;
    this.socket.send(JSON.stringify(message.t === "tagask" ? { ...message, fun: false } : message));
  }

  /** Fun Mode on or off, for the server's speed limits. Remembered and sent again after a (re)connect. */
  setFun(on: boolean): void {
    this.fun = on;
    this.sendFun();
  }

  private sendFun(): void {
    if (this.status !== "joined" || !this.socket || !this.caps.has(CAPS.fun)) return;
    if (this.fun || this.funSent) this.socket.send(JSON.stringify({ t: "fun", on: this.fun }));
    this.funSent = this.fun;
  }

  /** Ask someone nearby to a snow fight. Nothing starts until they accept. */
  askFight(to: number): void { this.sendFightMessage({ t: "fightask", to }); }

  /** Answer an invite from `from`. Only a yes starts a match. */
  answerFight(from: number, yes: boolean): void { this.sendFightMessage({ t: yes ? "fightyes" : "fightno", from }); }

  /** Join an open match (the named arena, or the one with the most room). The server picks the team. */
  joinFight(arena?: string): void { this.sendFightMessage(arena ? { t: "fightjoin", arena } : { t: "fightjoin" }); }

  /** Leave the match: free roam again. */
  leaveFight(): void { this.sendFightMessage({ t: "fightleave" }); }

  /** Mute all fights: no invites either way; a running match is left. */
  setFightMute(on: boolean): void {
    this.fightMuted = on;
    if (on) this.match = null;
    this.sendFightMessage({ t: "fightmute", on });
  }

  /** A snowball thrown inside a match. Free-roam throws are never sent: they could not count. */
  sendThrow(ball: { x: number; y: number; z: number; yaw: number; pitch: number; p: number }): void {
    if (!this.match) return;
    const r = (v: number, k: number): number => Math.round(v * k) / k;
    this.sendFightMessage({
      t: "throw", x: r(ball.x, 10), y: r(ball.y, 10), z: r(ball.z, 10), yaw: r(ball.yaw, 100), pitch: r(ball.pitch, 100), p: r(ball.p, 100),
    });
  }

  /** Fight messages go only to a server that advertises matches; an older server never sees them. */
  private sendFightMessage(message: Record<string, unknown>): void {
    if (this.status !== "joined" || !this.socket || !this.caps.has(CAPS.match)) return;
    this.socket.send(JSON.stringify(message));
  }

  /** Latest social events for UI (chat/tag, snow fight throws). Cleared by the consumer. */
  readonly inbox: ServerControl[] = [];

  private openSocket(): void {
    this.clearTimers();
    if (this.socket) {
      const prev = this.socket;
      this.socket = null;
      prev.close();
    }
    const room = this.rooms[Math.min(this.roomIndex, this.rooms.length - 1)] ?? DEFAULT_ROOM;
    this.room = room;
    this.status = "connecting";
    this.lastError = null;
    this.caps = new Set();
    this.peers.clear();
    this.match = null;
    this.emit();
    let socket: SocketLike;
    try {
      socket = this.open(this.origin.replace(/^http/, "ws") + WS_PATH);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;
    socket.binaryType = "arraybuffer";
    socket.onopen = () => {
      if (this.socket !== socket) return;
      const hello: { t: "hello"; v: number; token: string; room: string; name?: string; look?: string; dev?: string } = {
        t: "hello", v: PROTOCOL_VERSION, token: this.token, room,
      };
      // Only a server that handed out a ticket can understand one, so an older server never sees this field.
      if (this.token === "" && this.deviceTicket) hello.dev = this.deviceTicket;
      if (this.profileName) hello.name = this.profileName;
      if (this.profileLook) hello.look = this.profileLook;
      socket.send(JSON.stringify(hello));
      this.pingTimer = setInterval(() => {
        if (this.socket === socket && this.status === "joined") socket.send(JSON.stringify({ t: "ping" }));
      }, PING_MS);
    };
    socket.onmessage = (event) => {
      if (this.socket === socket) this.onMessage(event.data);
    };
    socket.onerror = () => {};
    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.clearPing();
      this.status = "closed";
      this.match = null;
      if (event.code === WS_CLOSE.replaced) {
        // Reconnecting would only take the body back from the other window, over and over.
        this.replaced = true;
        this.lastError = "closed";
        this.emit();
        return;
      }
      if (event.code === WS_CLOSE.unauthorized && this.deviceTicket) {
        this.deviceTicket = "";
        this.onTicketRejected?.();
      }
      if (event.code === WS_CLOSE.roomFull && this.roomIndex + 1 < this.rooms.length && this.roomIndex + 1 < MAX_ROOM_ATTEMPTS) {
        this.roomIndex += 1;
        this.openSocket();
        return;
      }
      if (!this.intentionalClose) {
        this.lastError = "closed";
        this.scheduleReconnect();
      }
      this.emit();
    };
  }

  private onMessage(data: unknown): void {
    if (typeof data !== "string") {
      this.onPoseFrame(data);
      return;
    }
    let message: ServerControl;
    try {
      message = JSON.parse(data) as ServerControl;
    } catch {
      return;
    }
    if (message.t === "welcome") {
      this.status = "joined";
      this.selfId = message.id;
      this.caps = new Set(Array.isArray(message.caps) ? message.caps.filter((c) => typeof c === "string") : []);
      this.room = message.room;
      this.online = validOnline(message.online);
      this.backoffMs = 1000;
      this.peers.clear();
      this.match = null;
      this.deviceTicket = "";
      if (typeof message.ticket === "string") {
        this.deviceTicket = message.ticket;
        this.onTicket?.(message.ticket);
      }
      this.funSent = false;
      this.sendFun();
      if (this.fightMuted) this.sendFightMessage({ t: "fightmute", on: true });
      for (const peer of message.peers) this.peers.set(peer.id, { ...peer, lastPose: null, lastPoseAt: 0 });
      this.emit();
      return;
    }
    if (message.t === "online") {
      const n = validOnline(message.n);
      if (n !== this.online) {
        this.online = n;
        this.emit();
      }
      return;
    }
    if (message.t === "paircode") {
      this.pairCode = { code: message.code, expiresAt: this.now() + message.ttl * 1000 };
      this.emit();
      return;
    }
    if (message.t === "join") {
      const prev = this.peers.get(message.peer.id);
      this.peers.set(message.peer.id, {
        ...message.peer,
        look: message.peer.look ?? prev?.look ?? "",
        lastPose: prev?.lastPose ?? null,
        lastPoseAt: prev?.lastPoseAt ?? 0,
      });
      this.emit();
      return;
    }
    if (message.t === "fightstart") {
      this.match = { arena: message.arena, team: message.team, members: new Map(message.roster.map((m) => [m.id, m.team])) };
      this.inbox.push(message);
      this.emit();
      return;
    }
    if (message.t === "fightteam") {
      this.match?.members.set(message.id, message.team);
      this.emit();
      return;
    }
    if (message.t === "fightleft") {
      this.match?.members.delete(message.id);
      this.emit();
      return;
    }
    if (message.t === "fightend") {
      this.match = null;
      this.inbox.push(message);
      this.emit();
      return;
    }
    if (message.t === "leave") {
      this.peers.delete(message.id);
      this.match?.members.delete(message.id);
      this.emit();
      return;
    }
    if (message.t === "error") {
      this.lastError = message.code;
      if (message.code === "room-full" && this.roomIndex + 1 < this.rooms.length) {
        this.roomIndex += 1;
        this.socket?.close();
      }
      this.emit();
      return;
    }
    if (
      message.t === "say" || message.t === "g" || message.t === "tagask" ||
      message.t === "tagstart" || message.t === "tagit" || message.t === "tagover" || message.t === "throw" ||
      message.t === "fightask" || message.t === "fightnote" || message.t === "hit" || message.t === "knockout" ||
      message.t === "respawn"
    ) {
      this.inbox.push(message);
      this.emit();
    }
  }

  private onPoseFrame(data: unknown): void {
    let bytes: Uint8Array | null = null;
    if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
    else if (ArrayBuffer.isView(data)) bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (!bytes || bytes.byteLength < PEER_ID_BYTES + POSE_BYTES) return;
    const id = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true);
    const peer = this.peers.get(id);
    if (!peer) return;
    peer.lastPose = bytes.slice(PEER_ID_BYTES, PEER_ID_BYTES + POSE_BYTES);
    peer.lastPoseAt = this.now();
  }

  private scheduleReconnect(): void {
    if (this.intentionalClose || this.reconnectTimer) return;
    const wait = this.backoffMs;
    this.backoffMs = Math.min(MAX_BACKOFF_MS, this.backoffMs * 2);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      // Guests hello with an empty token, so a dropped socket still has to come back.
      if (!this.intentionalClose && this.origin) this.openSocket();
    }, wait);
  }

  private clearPing(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  private clearTimers(): void {
    this.clearPing();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}

/** A count from the server, or 0 (unknown) for anything that is not a sane whole number. */
function validOnline(n: unknown): number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 1_000_000 ? n : 0;
}

/** Prefer campus, then campus-2… when a room is full (SPEC §8.1). */
export function roomCandidates(base = DEFAULT_ROOM): string[] {
  const out = [base];
  for (let i = 2; i <= MAX_ROOM_ATTEMPTS; i++) {
    const name = `${base}-${i}`;
    if (ROOM_PATTERN.test(name)) out.push(name);
  }
  return out;
}
