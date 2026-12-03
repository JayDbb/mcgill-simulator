/**
 * Storage contract. Implementations: `SqliteStorage` (local/CI) and `PostgresStorage`
 * (DATABASE_URL / Railway Postgres). Methods that must be atomic are single calls.
 * Times are milliseconds since the Unix epoch.
 */
import type { Me, ModerationReason, ReportReason } from "../../src/net/protocol.ts";

export interface User extends Me {
  id: number;
  emailHash: string;
  policyVersion: string;
  ageAttestedAt: number;
  createdAt: number;
  lastSeenAt: number;
}

export interface Session {
  tokenHash: string;
  userId: number;
  createdAt: number;
  lastUsedAt: number;
  expiresAt: number;
}

export interface LoginToken {
  tokenHash: string;
  emailHash: string;
  /** Set at start-sign-in from the raw address; the address itself is not kept. */
  mcgillEligibility: "unverified" | "verified";
  policyVersion: string;
  createdAt: number;
  expiresAt: number;
}

export interface Ban {
  id: number;
  emailHash: string;
  userPublicId: string;
  reasonCode: ModerationReason;
  createdAt: number;
  /** null means no end date. */
  expiresAt: number | null;
  liftedAt: number | null;
}

export interface Report {
  id: number;
  /** null once the reporter deletes their account. */
  reporterPublicId: string | null;
  targetPublicId: string;
  /** The reported name at the time of the report. */
  targetName: string;
  reasonCode: ReportReason;
  detail: string;
  status: "open" | "actioned" | "dismissed";
  createdAt: number;
  closedAt: number | null;
}

export interface AuditEvent {
  id: number;
  at: number;
  /** A moderator's public id, or "cli". */
  actor: string;
  action: "ban" | "unban" | "reset-name" | "resolve-report" | "grant-moderator" | "revoke-moderator";
  targetPublicId: string | null;
  reasonCode: ModerationReason | null;
  reportId: number | null;
  note: string;
}

export type NewAudit = Omit<AuditEvent, "id">;

export type ListKind = "block" | "mute";

export interface RetentionPolicy {
  sessionIdleMs: number;
  closedReportMs: number;
  openReportMs: number;
  auditMs: number;
  endedBanMs: number;
  inactiveAccountMs: number;
  /** A device credential not used for this long is deleted (FEAT-309). */
  deviceIdleMs?: number;
}

export type RetentionCounts = Record<
  "loginTokens" | "sessions" | "reports" | "auditEvents" | "bans" | "accounts",
  number
>;

/** A WebAuthn credential: its id and public key (base64url), never a secret. */
export interface Device {
  credentialId: string;
  /** SubjectPublicKeyInfo, base64url. */
  publicKey: string;
  /** The guest publicId this credential stands for. */
  guestId: string;
  signCount: number;
  createdAt: number;
  lastSeenAt: number;
}

export interface Storage {
  putLoginToken(token: LoginToken): Promise<void>;
  /** Removes the token and returns it, only if unexpired. A token can be taken once. */
  takeLoginToken(tokenHash: string, now: number): Promise<LoginToken | null>;

  /** Returns the existing account for the email hash, or creates the given one. */
  findOrCreateUser(user: Omit<User, "id">): Promise<User>;
  userByEmailHash(emailHash: string): Promise<User | null>;
  userByPublicId(publicId: string): Promise<User | null>;
  updateProfile(userId: number, change: { displayName?: string; presenceOptIn?: boolean }): Promise<void>;
  /** Deletes the account, its sessions and lists, and unlinks it from reports it filed. Bans stay. */
  deleteUser(userId: number): Promise<void>;

  createSession(session: Session): Promise<void>;
  /** The session's user, if the session is within both its lifetime and idle limit. Refreshes last use. */
  useSession(tokenHash: string, now: number, idleMs: number): Promise<User | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteUserSessions(userId: number): Promise<void>;

  activeBan(emailHash: string, now: number): Promise<Ban | null>;
  /** Replaces any active ban, ends all sessions and writes the audit event, atomically. */
  ban(ban: Omit<Ban, "id" | "liftedAt">, audit: NewAudit): Promise<void>;
  /** False when there was no active ban; nothing is written then. */
  unban(userPublicId: string, now: number, audit: NewAudit): Promise<boolean>;
  restrictionsFor(userPublicId: string): Promise<Ban[]>;

  setListed(kind: ListKind, userId: number, targetId: number, now: number): Promise<"ok" | "full">;
  unsetListed(kind: ListKind, userId: number, targetId: number): Promise<void>;
  listed(kind: ListKind, userId: number): Promise<{ publicId: string; displayName: string }[]>;
  /** Public ids hidden from this user by a block in either direction. */
  hiddenFrom(userId: number): Promise<string[]>;

  /** Returns the open report with the same reporter, target and reason instead of adding another. */
  addReport(report: Omit<Report, "id" | "status" | "closedAt">): Promise<{ id: number; created: boolean }>;
  report(id: number): Promise<Report | null>;
  /** Oldest first. */
  reports(status: Report["status"], limit: number, afterId: number): Promise<Report[]>;
  reportsBy(reporterPublicId: string): Promise<Report[]>;
  /** False when the report is missing or already closed; nothing is written then. */
  resolveReport(id: number, status: "actioned" | "dismissed", now: number, audit: NewAudit): Promise<boolean>;

  setDisplayName(userPublicId: string, displayName: string, audit: NewAudit): Promise<void>;
  setRole(userPublicId: string, role: User["role"], audit: NewAudit): Promise<void>;
  /** Newest first. */
  auditEvents(filter: { targetPublicId?: string; beforeId?: number; limit: number }): Promise<AuditEvent[]>;

  /** FEAT-309: a device credential and the guest id it stands for. */
  deviceByCredential(credentialId: string): Promise<Device | null>;
  putDevice(device: Device): Promise<void>;
  touchDevice(credentialId: string, signCount: number, now: number): Promise<void>;

  runRetention(now: number, policy: RetentionPolicy): Promise<RetentionCounts>;
  ping(): Promise<void>;
  /** Writes a consistent copy of the database to a new file. */
  backup(path: string): Promise<void>;
  close(): Promise<void>;
}
