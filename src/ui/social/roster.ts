/**
 * SEC-303.1: who is in the room, so that a player can be muted, blocked or reported.
 * It sends no position: avatars, poses and reconnecting belong to FEAT-301.
 */
import { PROTOCOL_VERSION, PUBLIC_ID_PATTERN, WS_PATH, type PeerInfo, type ServerControl } from "../../net/protocol.ts";
import { closeMessage, type SocialMessage } from "./strings.ts";

export const ROOM = "campus";
/** Players who left stay listed, so they can still be reported, up to this many entries. */
const MAX_ENTRIES = 100;

export interface RosterPlayer {
  publicId: string;
  displayName: string;
  here: boolean;
}

export interface SocketLike {
  send(data: string): void;
  close(): void;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export class Roster {
  status: "closed" | "connecting" | "joined" = "closed";
  /** Why the last connection ended, when the player did not end it. */
  problem: SocialMessage | null = null;
  private socket: SocketLike | null = null;
  private readonly entries = new Map<string, RosterPlayer>();
  /** Connection ids to public ids. */
  private readonly ids = new Map<number, string>();
  private readonly changed: () => void;
  private readonly open: (url: string) => SocketLike;

  constructor(changed: () => void, open: (url: string) => SocketLike = (url) => new WebSocket(url) as unknown as SocketLike) {
    this.changed = changed;
    this.open = open;
  }

  /** In the order first seen, so that rows do not move under the pointer. */
  players(): RosterPlayer[] {
    return [...this.entries.values()];
  }

  join(origin: string, token: string): void {
    if (this.socket) return;
    this.entries.clear();
    this.ids.clear();
    this.problem = null;
    let socket: SocketLike;
    try {
      // No token in the URL: it goes in the first message.
      socket = this.open(origin.replace(/^http/, "ws") + WS_PATH);
    } catch {
      this.problem = "socialRoomLost";
      this.changed();
      return;
    }
    this.socket = socket;
    this.status = "connecting";
    socket.onopen = () => {
      if (this.socket === socket) socket.send(JSON.stringify({ t: "hello", v: PROTOCOL_VERSION, token, room: ROOM }));
    };
    socket.onmessage = (event) => {
      if (this.socket === socket) this.message(event.data);
    };
    // A close event always follows and reports the problem.
    socket.onerror = () => {};
    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.status = "closed";
      this.problem = closeMessage(event.code);
      for (const player of this.entries.values()) player.here = false;
      this.changed();
    };
    this.changed();
  }

  /** Leaves the room and forgets the list. */
  leave(): void {
    const socket = this.socket;
    if (!socket && !this.entries.size && !this.problem) return;
    this.socket = null;
    this.status = "closed";
    this.problem = null;
    this.entries.clear();
    this.ids.clear();
    socket?.close();
    this.changed();
  }

  private message(data: unknown): void {
    // Binary frames are other players' poses, which nothing draws yet.
    if (typeof data !== "string") return;
    let message: ServerControl;
    try {
      message = JSON.parse(data) as ServerControl;
    } catch {
      return;
    }
    if (message?.t === "welcome" && Array.isArray(message.peers)) {
      this.status = "joined";
      for (const peer of message.peers) this.add(peer);
    } else if (message?.t === "join") {
      this.add(message.peer);
    } else if (message?.t === "leave") {
      const publicId = this.ids.get(message.id);
      this.ids.delete(message.id);
      const player = publicId === undefined ? undefined : this.entries.get(publicId);
      if (player && ![...this.ids.values()].includes(player.publicId)) player.here = false;
    } else return;
    this.changed();
  }

  private add(peer: PeerInfo | undefined): void {
    if (
      !peer || typeof peer.id !== "number" || typeof peer.name !== "string" ||
      typeof peer.publicId !== "string" || !PUBLIC_ID_PATTERN.test(peer.publicId)
    ) return;
    if (!this.entries.has(peer.publicId) && this.entries.size >= MAX_ENTRIES) {
      const gone = this.players().find((p) => !p.here);
      if (!gone) return;
      this.entries.delete(gone.publicId);
    }
    this.ids.set(peer.id, peer.publicId);
    const known = this.entries.get(peer.publicId);
    if (known) Object.assign(known, { displayName: peer.name, here: true });
    else this.entries.set(peer.publicId, { publicId: peer.publicId, displayName: peer.name, here: true });
  }
}
