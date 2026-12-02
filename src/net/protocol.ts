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
 * the client then sends no activity byte (it would count as a strike), no `fight` and no `throw`.
 * Deploy order: server first, then the client.
 */
export const CAPS = {
  /** Pose byte 12 carries an activity code. */
  activity: "activity",
  /** `fight` is understood and acted on (the snow fight flag is on). */
  fight: "fight",
  /** `throw` is relayed to opted-in roommates (the snow fight flag is on). */
  throw: "throw",
  /** `fun` is understood: a peer with Fun Mode on gets the Fun Mode speed limits. */
  fun: "fun",
} as const;
export type Cap = (typeof CAPS)[keyof typeof CAPS];

export const WS_PATH = "/api/mp/ws";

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
  | { t: "hello"; v: number; token: string; room: string; name?: string; look?: string }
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
  /** Snow fight opt-in flag (FEAT-307, docs/multiplayer-snowfight-events.md). Ignored while the server flag is off. */
  | { t: "fight"; on: boolean }
  /** Fun Mode is on for this player (web zip, roll, charge jump speeds). Only sent when the server advertises `fun`. */
  | { t: "fun"; on: boolean }
  /** A thrown snowball, visual only: origin in metres, camera yaw and pitch in radians, power 0..1. */
  | { t: "throw"; x: number; y: number; z: number; yaw: number; pitch: number; p: number };

export interface PeerInfo {
  /** Short id, valid for one connection. */
  id: number;
  publicId: string;
  name: string;
  /** Saved character code. Absent on older messages. */
  look?: string;
  /** Present and true only while the peer has the snow fight on (server flag on). */
  fight?: true;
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

export type ServerControl =
  | { t: "welcome"; v: number; id: number; room: string; peers: PeerInfo[]; caps?: string[] }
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
  /** A peer switched the snow fight on or off. */
  | { t: "fight"; id: number; on: boolean }
  /** A peer's snowball, visual only; sent to opted-in roommates who are not blocked or hidden. */
  | { t: "throw"; from: number; x: number; y: number; z: number; yaw: number; pitch: number; p: number };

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
