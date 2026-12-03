/** Embedded storage on node:sqlite. Every value reaches SQL as a bound parameter. */
import { chmodSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type {
  AuditEvent,
  Ban,
  Device,
  ListKind,
  LoginToken,
  NewAudit,
  Report,
  RetentionCounts,
  RetentionPolicy,
  Session,
  Storage,
  User,
} from "./types.ts";

/** Largest block or mute list per account. */
export const MAX_LISTED = 500;

type Row = Record<string, unknown>;

/** snake_case columns to the camelCase fields of the storage types. */
function camel<T>(row: Row): T {
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()), v]),
  ) as T;
}

function toUser(row: Row): User {
  const user = camel<User>(row);
  return { ...user, presenceOptIn: Boolean(user.presenceOptIn) };
}

// Table names cannot be bound, so they come only from this fixed map.
const LIST_TABLE: Record<ListKind, "blocks" | "mutes"> = { block: "blocks", mute: "mutes" };

export class SqliteStorage implements Storage {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ":memory:") chmodSync(path, 0o600);
    // secure_delete overwrites deleted rows, so retention removes the content from the file.
    this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 5000;");
    this.db.exec(readFileSync(new URL("./schema.sqlite.sql", import.meta.url), "utf8"));
    // Existing files created before FEAT-306 lack the eligibility column on login tokens.
    try {
      this.db.exec(
        "ALTER TABLE login_tokens ADD COLUMN mcgill_eligibility TEXT NOT NULL DEFAULT 'unverified'",
      );
    } catch {
      /* column already present */
    }
  }

  private get(sql: string, ...args: SQLInputValue[]): Row | undefined {
    return this.db.prepare(sql).get(...args) as Row | undefined;
  }

  private all(sql: string, ...args: SQLInputValue[]): Row[] {
    return this.db.prepare(sql).all(...args) as Row[];
  }

  private run(sql: string, ...args: SQLInputValue[]): number {
    return Number(this.db.prepare(sql).run(...args).changes);
  }

  private transaction<T>(work: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  private writeAudit(a: NewAudit): void {
    this.run(
      "INSERT INTO audit_events (at, actor, action, target_public_id, reason_code, report_id, note) VALUES (?, ?, ?, ?, ?, ?, ?)",
      a.at, a.actor, a.action, a.targetPublicId, a.reasonCode, a.reportId, a.note,
    );
  }

  async putLoginToken(t: LoginToken): Promise<void> {
    this.transaction(() => {
      // Only the newest link for an address works.
      this.run("DELETE FROM login_tokens WHERE email_hash = ?", t.emailHash);
      this.run(
        "INSERT INTO login_tokens (token_hash, email_hash, mcgill_eligibility, policy_version, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
        t.tokenHash, t.emailHash, t.mcgillEligibility, t.policyVersion, t.createdAt, t.expiresAt,
      );
    });
  }

  async takeLoginToken(tokenHash: string, now: number): Promise<LoginToken | null> {
    const row = this.get("DELETE FROM login_tokens WHERE token_hash = ? RETURNING *", tokenHash);
    if (!row) return null;
    const token = camel<LoginToken>(row);
    if (!token.mcgillEligibility) token.mcgillEligibility = "unverified";
    return token.expiresAt > now ? token : null;
  }

  async findOrCreateUser(u: Omit<User, "id">): Promise<User> {
    this.run(
      `INSERT INTO users (public_id, email_hash, display_name, role, mcgill_eligibility, presence_opt_in,
        policy_version, age_attested_at, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (email_hash) DO UPDATE SET policy_version = excluded.policy_version,
         age_attested_at = excluded.age_attested_at, last_seen_at = excluded.last_seen_at,
         mcgill_eligibility = excluded.mcgill_eligibility`,
      u.publicId, u.emailHash, u.displayName, u.role, u.mcgillEligibility, u.presenceOptIn ? 1 : 0,
      u.policyVersion, u.ageAttestedAt, u.createdAt, u.lastSeenAt,
    );
    return toUser(this.get("SELECT * FROM users WHERE email_hash = ?", u.emailHash)!);
  }

  async userByEmailHash(emailHash: string): Promise<User | null> {
    const row = this.get("SELECT * FROM users WHERE email_hash = ?", emailHash);
    return row ? toUser(row) : null;
  }

  async userByPublicId(publicId: string): Promise<User | null> {
    const row = this.get("SELECT * FROM users WHERE public_id = ?", publicId);
    return row ? toUser(row) : null;
  }

  async updateProfile(userId: number, change: { displayName?: string; presenceOptIn?: boolean }): Promise<void> {
    this.transaction(() => {
      if (change.displayName !== undefined) {
        this.run("UPDATE users SET display_name = ? WHERE id = ?", change.displayName, userId);
      }
      if (change.presenceOptIn !== undefined) {
        this.run("UPDATE users SET presence_opt_in = ? WHERE id = ?", change.presenceOptIn ? 1 : 0, userId);
      }
    });
  }

  private removeUser(userId: number): void {
    this.run(
      "UPDATE reports SET reporter_public_id = NULL WHERE reporter_public_id = (SELECT public_id FROM users WHERE id = ?)",
      userId,
    );
    this.run("DELETE FROM login_tokens WHERE email_hash = (SELECT email_hash FROM users WHERE id = ?)", userId);
    this.run("DELETE FROM users WHERE id = ?", userId);
  }

  async deleteUser(userId: number): Promise<void> {
    this.transaction(() => this.removeUser(userId));
  }

  async createSession(s: Session): Promise<void> {
    this.run(
      "INSERT INTO sessions (token_hash, user_id, created_at, last_used_at, expires_at) VALUES (?, ?, ?, ?, ?)",
      s.tokenHash, s.userId, s.createdAt, s.lastUsedAt, s.expiresAt,
    );
  }

  async useSession(tokenHash: string, now: number, idleMs: number): Promise<User | null> {
    const used = this.run(
      "UPDATE sessions SET last_used_at = ? WHERE token_hash = ? AND expires_at > ? AND last_used_at > ?",
      now, tokenHash, now, now - idleMs,
    );
    if (!used) return null;
    this.run("UPDATE users SET last_seen_at = ? WHERE id = (SELECT user_id FROM sessions WHERE token_hash = ?)", now, tokenHash);
    const row = this.get("SELECT users.* FROM users JOIN sessions ON sessions.user_id = users.id WHERE token_hash = ?", tokenHash);
    return row ? toUser(row) : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.run("DELETE FROM sessions WHERE token_hash = ?", tokenHash);
  }

  async deleteUserSessions(userId: number): Promise<void> {
    this.run("DELETE FROM sessions WHERE user_id = ?", userId);
  }

  async activeBan(emailHash: string, now: number): Promise<Ban | null> {
    const row = this.get(
      "SELECT * FROM bans WHERE email_hash = ? AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > ?) ORDER BY id DESC",
      emailHash, now,
    );
    return row ? camel<Ban>(row) : null;
  }

  async ban(b: Omit<Ban, "id" | "liftedAt">, audit: NewAudit): Promise<void> {
    this.transaction(() => {
      this.run(
        "UPDATE bans SET lifted_at = ? WHERE email_hash = ? AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > ?)",
        b.createdAt, b.emailHash, b.createdAt,
      );
      this.run(
        "INSERT INTO bans (email_hash, user_public_id, reason_code, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
        b.emailHash, b.userPublicId, b.reasonCode, b.createdAt, b.expiresAt,
      );
      this.run("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email_hash = ?)", b.emailHash);
      this.run("DELETE FROM login_tokens WHERE email_hash = ?", b.emailHash);
      this.writeAudit(audit);
    });
  }

  async unban(userPublicId: string, now: number, audit: NewAudit): Promise<boolean> {
    return this.transaction(() => {
      const lifted = this.run(
        "UPDATE bans SET lifted_at = ? WHERE user_public_id = ? AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > ?)",
        now, userPublicId, now,
      );
      if (lifted) this.writeAudit(audit);
      return lifted > 0;
    });
  }

  async restrictionsFor(userPublicId: string): Promise<Ban[]> {
    return this.all("SELECT * FROM bans WHERE user_public_id = ? ORDER BY id DESC", userPublicId)
      .map((row) => camel<Ban>(row));
  }

  async setListed(kind: ListKind, userId: number, targetId: number, now: number): Promise<"ok" | "full"> {
    const table = LIST_TABLE[kind];
    return this.transaction(() => {
      if (this.get(`SELECT 1 FROM ${table} WHERE user_id = ? AND target_id = ?`, userId, targetId)) return "ok";
      const { n } = this.get(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`, userId) as { n: number };
      if (n >= MAX_LISTED) return "full";
      this.run(`INSERT INTO ${table} (user_id, target_id, created_at) VALUES (?, ?, ?)`, userId, targetId, now);
      return "ok";
    });
  }

  async unsetListed(kind: ListKind, userId: number, targetId: number): Promise<void> {
    this.run(`DELETE FROM ${LIST_TABLE[kind]} WHERE user_id = ? AND target_id = ?`, userId, targetId);
  }

  async listed(kind: ListKind, userId: number): Promise<{ publicId: string; displayName: string }[]> {
    const table = LIST_TABLE[kind];
    return this.all(
      `SELECT public_id, display_name FROM ${table} JOIN users ON users.id = ${table}.target_id
       WHERE user_id = ? ORDER BY ${table}.created_at, users.id`,
      userId,
    ).map((row) => camel<{ publicId: string; displayName: string }>(row));
  }

  async hiddenFrom(userId: number): Promise<string[]> {
    return this.all(
      `SELECT public_id FROM users WHERE id IN (
         SELECT target_id FROM blocks WHERE user_id = ? UNION SELECT user_id FROM blocks WHERE target_id = ?)`,
      userId, userId,
    ).map((row) => row.public_id as string);
  }

  async addReport(r: Omit<Report, "id" | "status" | "closedAt">): Promise<{ id: number; created: boolean }> {
    return this.transaction(() => {
      const open = this.get(
        "SELECT id FROM reports WHERE status = 'open' AND reporter_public_id = ? AND target_public_id = ? AND reason_code = ?",
        r.reporterPublicId, r.targetPublicId, r.reasonCode,
      );
      if (open) return { id: open.id as number, created: false };
      const row = this.get(
        `INSERT INTO reports (reporter_public_id, target_public_id, target_name, reason_code, detail, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'open', ?) RETURNING id`,
        r.reporterPublicId, r.targetPublicId, r.targetName, r.reasonCode, r.detail, r.createdAt,
      )!;
      return { id: row.id as number, created: true };
    });
  }

  async report(id: number): Promise<Report | null> {
    const row = this.get("SELECT * FROM reports WHERE id = ?", id);
    return row ? camel<Report>(row) : null;
  }

  async reports(status: Report["status"], limit: number, afterId: number): Promise<Report[]> {
    return this.all("SELECT * FROM reports WHERE status = ? AND id > ? ORDER BY id LIMIT ?", status, afterId, limit)
      .map((row) => camel<Report>(row));
  }

  async reportsBy(reporterPublicId: string): Promise<Report[]> {
    return this.all("SELECT * FROM reports WHERE reporter_public_id = ? ORDER BY id", reporterPublicId)
      .map((row) => camel<Report>(row));
  }

  async resolveReport(id: number, status: "actioned" | "dismissed", now: number, audit: NewAudit): Promise<boolean> {
    return this.transaction(() => {
      const row = this.get(
        "UPDATE reports SET status = ?, closed_at = ? WHERE id = ? AND status = 'open' RETURNING target_public_id",
        status, now, id,
      );
      if (row) this.writeAudit({ ...audit, targetPublicId: row.target_public_id as string });
      return row !== undefined;
    });
  }

  async setDisplayName(userPublicId: string, displayName: string, audit: NewAudit): Promise<void> {
    this.transaction(() => {
      this.run("UPDATE users SET display_name = ? WHERE public_id = ?", displayName, userPublicId);
      this.writeAudit(audit);
    });
  }

  async setRole(userPublicId: string, role: User["role"], audit: NewAudit): Promise<void> {
    this.transaction(() => {
      this.run("UPDATE users SET role = ? WHERE public_id = ?", role, userPublicId);
      this.writeAudit(audit);
    });
  }

  async auditEvents(filter: { targetPublicId?: string; beforeId?: number; limit: number }): Promise<AuditEvent[]> {
    const target = filter.targetPublicId ?? null;
    return this.all(
      "SELECT * FROM audit_events WHERE (? IS NULL OR target_public_id = ?) AND id < ? ORDER BY id DESC LIMIT ?",
      target, target, filter.beforeId ?? Number.MAX_SAFE_INTEGER, filter.limit,
    ).map((row) => camel<AuditEvent>(row));
  }

  async deviceByCredential(credentialId: string): Promise<Device | null> {
    const row = this.get("SELECT * FROM devices WHERE credential_id = ?", credentialId);
    return row ? camel<Device>(row) : null;
  }

  async putDevice(d: Device): Promise<void> {
    this.run(
      "INSERT OR IGNORE INTO devices (credential_id, public_key, guest_id, sign_count, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)",
      d.credentialId, d.publicKey, d.guestId, d.signCount, d.createdAt, d.lastSeenAt,
    );
  }

  async touchDevice(credentialId: string, signCount: number, now: number): Promise<void> {
    this.run("UPDATE devices SET sign_count = ?, last_seen_at = ? WHERE credential_id = ?", signCount, now, credentialId);
  }

  async runRetention(now: number, p: RetentionPolicy): Promise<RetentionCounts> {
    const counts = this.transaction(() => {
      // Moderator accounts are removed by hand, not by age.
      const stale = this.all("SELECT id FROM users WHERE role = 'user' AND last_seen_at <= ?", now - p.inactiveAccountMs);
      for (const row of stale) this.removeUser(row.id as number);
      if (p.deviceIdleMs) this.run("DELETE FROM devices WHERE last_seen_at <= ?", now - p.deviceIdleMs);
      return {
        loginTokens: this.run("DELETE FROM login_tokens WHERE expires_at <= ?", now),
        sessions: this.run("DELETE FROM sessions WHERE expires_at <= ? OR last_used_at <= ?", now, now - p.sessionIdleMs),
        // A report cited by a recent decision stays as long as a closed report would (P-39.1 s. 11).
        reports: this.run(
          `DELETE FROM reports WHERE ((closed_at IS NOT NULL AND closed_at <= ?) OR (closed_at IS NULL AND created_at <= ?))
           AND id NOT IN (SELECT report_id FROM audit_events WHERE report_id IS NOT NULL AND at > ?)`,
          now - p.closedReportMs, now - p.openReportMs, now - p.closedReportMs,
        ),
        auditEvents: this.run("DELETE FROM audit_events WHERE at <= ?", now - p.auditMs),
        // A ban ends when it expires or is lifted. Active bans stay.
        bans: this.run(
          "DELETE FROM bans WHERE (lifted_at IS NOT NULL AND lifted_at <= ?) OR (expires_at IS NOT NULL AND expires_at <= ?)",
          now - p.endedBanMs, now - p.endedBanMs,
        ),
        accounts: stale.length,
      };
    });
    // Also clear deleted content from the write-ahead log.
    this.db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    return counts;
  }

  async ping(): Promise<void> {
    this.get("SELECT 1");
  }

  async backup(path: string): Promise<void> {
    if (existsSync(path)) throw new Error("backup target already exists");
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.run("VACUUM INTO ?", path);
    chmodSync(path, 0o600);
  }

  async close(): Promise<void> {
    this.db.close();
  }
}
