/**
 * Wire types shared by the server (`server/`) and a future client (INF-301.1).
 * Only what the server implements is listed. Chat, notes, leaderboard and tag
 * messages belong to FEAT-302..305 and are added with those features.
 * Types and constants only, so Node can import this file directly.
 */
export const PROTOCOL_VERSION = 1;

/** Version of the draft policies (docs/policy/) a person acknowledges at sign-up. */
export const POLICY_VERSION = "draft-2026-12-01";

/**
 * Capabilities a server advertises in `welcome.caps`. A welcome without `caps` is an older server:
 * the client then sends no activity byte (it would count as a strike) and no snow fight messages.
 * Deploy order: server first, then the client.
 */
export const CAPS = {
  /** Pose byte 12 carries an activity code. */
  activity: "activity",
  /** Snow fight matches (FEAT-307): invite, join, leave, throws and hits inside a match (the snow fight flag is on). */
  match: "match",
  /** `fun` is understood: a peer with Fun Mode on gets the Fun Mode speed limits. */
  fun: "fun",
  /** Same-device presence (FEAT-309): `welcome.ticket`, `hello.dev`, and the `pair` / `paircode` messages are understood. */
  device: "device",
} as const;
export type Cap = (typeof CAPS)[keyof typeof CAPS];

export const WS_PATH = "/api/mp/ws";

/** Same-device presence (FEAT-309). A device ticket is 32 random bytes in base64url, used once, never in a URL. */
export const DEVICE_PATHS = {
  challenge: "/api/mp/device/challenge",
  assert: "/api/mp/device/assert",
  claim: "/api/mp/device/claim",
} as const;
export const TICKET_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** A pairing code: 8 characters without 0, 1, I, O, shown as XXXX-XXXX. */
export const PAIR_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

/** Largest WebSocket message the server accepts, in bytes. */
export const MAX_WS_MESSAGE_BYTES = 1024;

/** Largest HTTP request body the server accepts, in bytes. */
export const MAX_HTTP_BODY_BYTES = 4096;

export const LIMITS = {
  displayNameMin: 2,
  displayNameMax: 24,
  reportDetailMax: 500,
} as const;

export const ROOM_PATTERN = /^[a-z0-9-]{1,32}$/;
/** Account identifiers are random and carry no personal information. */
export const PUBLIC_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

/** Server to client pose frame: u32 little-endian peer id, then the sender's POSE_BYTES from poseCodec. */
export const PEER_ID_BYTES = 4;

export const REPORT_REASONS = [
  "harassment",
  "hate",
  "sexual",
  "threat",
  "impersonation",
  "cheating",
  "spam",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Reason codes a moderator must give with every action. */
export const MODERATION_REASONS = [...REPORT_REASONS, "no-violation", "appeal-upheld", "mistake"] as const;
export type ModerationReason = (typeof MODERATION_REASONS)[number];

export type ClientControl =
  /** Must be the first message. The token travels here, never in the URL. */
  | { t: "hello"; v: number; token: string; room: string; name?: string; look?: string; dev?: string }
  /** Ask for a pairing code that lets another browser on this device become this same guest (needs `device`). */
  | { t: "pair" }
  | { t: "profile"; name: string; look: string }
  | { t: "ping" }
  /** Sent before the first pose after a map teleport. Rate limited. */
  | { t: "teleport" }
  /** Nearby speech (FEAT-302.1). */
  | { t: "say"; text: string }
  /** Campus-wide chat (FEAT-302.2). */
  | { t: "g"; text: string }
  /** Tag invite / response / quit (FEAT-305). Phase 3 Regular only (`fun` stays false). */
  | { t: "tagask"; to: number; fun: false }
  | { t: "tagyes"; from: number }
  | { t: "tagno"; from: number }
  | { t: "tagquit" }
  /** Old opt-in flag. Still parsed so an old client is never struck; the server ignores it (fights need an accepted invite). */
  | { t: "fight"; on: boolean }
  /** Snow fight (FEAT-307, docs/multiplayer-snowfight-events.md): ask someone nearby, answer, join an open match, leave. */
  | { t: "fightask"; to: number }
  | { t: "fightyes"; from: number }
  | { t: "fightno"; from: number }
  | { t: "fightjoin"; arena?: string }
  | { t: "fightleave" }
  /** Mute all fights: no invites in either direction, and a running match is left. Per connection, never stored. */
  | { t: "fightmute"; on: boolean }
  /** Fun Mode is on for this player (web zip, roll, charge jump speeds). Only sent when the server advertises `fun`. */
  | { t: "fun"; on: boolean }
  /** A thrown snowball inside a match: camera yaw and pitch in radians, power 0..1; x, y, z (metres) must be where the server last saw the thrower. */
  | { t: "throw"; x: number; y: number; z: number; yaw: number; pitch: number; p: number };

export interface PeerInfo {
  /** Short id, valid for one connection. */
  id: number;
  publicId: string;
  name: string;
  /** Saved character code. Absent on older messages. */
  look?: string;
}

export type WsErrorCode =
  | "bad-message"
  | "unauthorized"
  | "presence-off"
  | "room-full"
  | "rate-limited"
  | "implausible-movement"
  | "teleport-too-soon"
  | "eligibility-required";

/** Same list as src/snowfight/notes.ts (this file may not import; tests/snowfight-online-client.test.ts checks they agree). Why a snow fight request or invite did not lead to a match. Plain words are the client's job. */
export type FightNote =
  | "refused"
  | "timeout"
  | "not-nearby"
  | "busy"
  | "unavailable"
  | "muted"
  | "arenas-full"
  | "match-full"
  | "no-match"
  | "no-open-match"
  | "in-match"
  | "not-in-match";

export type ServerControl =
  | { t: "welcome"; v: number; id: number; room: string; peers: PeerInfo[]; caps?: string[]; ticket?: string; online?: number }
  /** How many players are connected to the server, in every room, yourself included. Only the count; sent with the heartbeat when it changed. */
  | { t: "online"; n: number }
  /** A pairing code for `pair`: valid `ttl` seconds, once. */
  | { t: "paircode"; code: string; ttl: number }
  /** Also sent again for a known id when that peer's name changes. */
  | { t: "join"; peer: PeerInfo }
  | { t: "leave"; id: number }
  | { t: "pong" }
  | { t: "error"; code: WsErrorCode }
  | { t: "say"; from: number; name: string; text: string }
  | { t: "g"; from: number; name: string; text: string }
  | { t: "tagask"; from: number; name: string; fun: false }
  | { t: "tagstart"; it: number; endsAt: number }
  | { t: "tagit"; id: number }
  | { t: "tagover"; results: { id: number; name: string; itMs: number }[] }
  /** Someone nearby invites this player to a snow fight. Answer with `fightyes` or `fightno`. */
  | { t: "fightask"; from: number; name: string }
  /** The invite or request did not lead to a match (`refused`, `timeout`, `arenas-full`, `match-full`...). `open` lists arenas that can take a joiner. */
  | { t: "fightnote"; code: FightNote; open?: string[] }
  /** This player is now in a match: the arena id (src/snowfight/arenas.ts), the team, the pad to appear on and who is there. */
  | { t: "fightstart"; arena: string; team: "A" | "B"; x: number; z: number; yaw: number; roster: { id: number; team: "A" | "B" }[] }
  /** Someone joined the match this player is in. */
  | { t: "fightteam"; id: number; team: "A" | "B" }
  /** Someone left the match this player is in. */
  | { t: "fightleft"; id: number }
  /** This player's match is over or they were removed from it: free roam again, nobody can hurt them. */
  | { t: "fightend" }
  /** A match snowball: sent only to members of that match (and to nobody in free roam). */
  | { t: "throw"; from: number; x: number; y: number; z: number; yaw: number; pitch: number; p: number }
  /** The server decided a hit inside a match. `hp` is health 0..100 for a bar (no numbers on screen), `from` the yaw the ball came from. */
  | { t: "hit"; eid: number; by: number; target: number; dmg: number; hp: number; from: number }
  /** Snowed under: the target sits in the snow for a few seconds. Cartoon, no text. */
  | { t: "knockout"; eid: number; by: number; target: number }
  /** Back up at a safe spot of their own team's side, with protection. */
  | { t: "respawn"; eid: number; target: number; x: number; z: number };

export const WS_CLOSE = {
  unauthorized: 4001,
  revoked: 4003,
  policy: 4008,
  replaced: 4009,
  roomFull: 4010,
  presenceOff: 4011,
  authTimeout: 4012,
} as const;

export interface MpStatus {
  enabled: boolean;
  online: number;
  protocol: number;
}

export interface Me {
  publicId: string;
  displayName: string;
  role: "user" | "moderator";
  /** Kept apart from identity. Set at sign-in from the address domain (FEAT-306.1). */
  mcgillEligibility: "unverified" | "verified";
  /** Opt-in (SEC-301.6): false until the person turns it on. */
  presenceOptIn: boolean;
}
