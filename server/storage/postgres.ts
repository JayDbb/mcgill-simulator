/**
 * Postgres Storage adapter (INF-306). Same contract as SqliteStorage.
 * Connects with DATABASE_URL and applies schema.postgres.sql on open.
 */
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { readFileSync } from "node:fs";
import pg from "pg";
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

const { Pool } = pg;

/** Largest block or mute list per account (same as SQLite). */
export const MAX_LISTED = 500;

type Row = Record<string, unknown>;

function camel<T>(row: Row): T {
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()), v]),
  ) as T;
}

function toUser(row: Row): User {
  const user = camel<User>(row);
  // BIGINT may arrive as string from node-pg.
  const id = typeof user.id === "string" ? Number(user.id) : user.id;
  return { ...user, id, presenceOptIn: Boolean(Number(user.presenceOptIn)) };
}

function toBan(row: Row): Ban {
  const ban = camel<Ban>(row);
  return {
    ...ban,
    id: typeof ban.id === "string" ? Number(ban.id) : ban.id,
    expiresAt: ban.expiresAt === null || ban.expiresAt === undefined ? null : Number(ban.expiresAt),
    liftedAt: ban.liftedAt === null || ban.liftedAt === undefined ? null : Number(ban.liftedAt),
    createdAt: Number(ban.createdAt),
  };
}

function toReport(row: Row): Report {
  const report = camel<Report>(row);
  return {
    ...report,
    id: typeof report.id === "string" ? Number(report.id) : report.id,
    createdAt: Number(report.createdAt),
    closedAt: report.closedAt === null || report.closedAt === undefined ? null : Number(report.closedAt),
  };
}

function toAudit(row: Row): AuditEvent {
  const event = camel<AuditEvent>(row);
  return {
    ...event,
    id: typeof event.id === "string" ? Number(event.id) : event.id,
    at: Number(event.at),
    reportId: event.reportId === null || event.reportId === undefined ? null : Number(event.reportId),
  };
}

const LIST_TABLE: Record<ListKind, "blocks" | "mutes"> = { block: "blocks", mute: "mutes" };

export class PostgresStorage implements Storage {
  readonly #pool: pg.Pool;

  private constructor(pool: pg.Pool) {
    this.#pool = pool;
  }

  static async connect(databaseUrl: string): Promise<PostgresStorage> {
    const pool = new Pool({ connectionString: databaseUrl, max: 8 });
    const client = await pool.connect();
    try {
      const schema = readFileSync(new URL("./schema.postgres.sql", import.meta.url), "utf8");
      await client.query(schema);
      // Existing databases created before FEAT-306 lack the eligibility column on login tokens.
      await client.query(
        "ALTER TABLE login_tokens ADD COLUMN IF NOT EXISTS mcgill_eligibility TEXT NOT NULL DEFAULT 'unverified'",
      );
    } finally {
      client.release();
    }
    return new PostgresStorage(pool);
  }

  private async one(sql: string, args: unknown[] = []): Promise<Row | undefined> {
    const result = await this.#pool.query(sql, args);
    return result.rows[0] as Row | undefined;
  }

  private async many(sql: string, args: unknown[] = []): Promise<Row[]> {
    const result = await this.#pool.query(sql, args);
    return result.rows as Row[];
  }

  private async exec(sql: string, args: unknown[] = []): Promise<number> {
    const result = await this.#pool.query(sql, args);
    return result.rowCount ?? 0;
  }

  private async transaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async writeAudit(client: pg.PoolClient, a: NewAudit): Promise<void> {
    await client.query(
      "INSERT INTO audit_events (at, actor, action, target_public_id, reason_code, report_id, note) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [a.at, a.actor, a.action, a.targetPublicId, a.reasonCode, a.reportId, a.note],
    );
  }

  async putLoginToken(t: LoginToken): Promise<void> {
    await this.transaction(async (client) => {
      await client.query("DELETE FROM login_tokens WHERE email_hash = $1", [t.emailHash]);
      await client.query(
        "INSERT INTO login_tokens (token_hash, email_hash, mcgill_eligibility, policy_version, created_at, expires_at) VALUES ($1, $2, $3, $4, $5, $6)",
        [t.tokenHash, t.emailHash, t.mcgillEligibility, t.policyVersion, t.createdAt, t.expiresAt],
      );
    });
  }

  async takeLoginToken(tokenHash: string, now: number): Promise<LoginToken | null> {
    const row = await this.one("DELETE FROM login_tokens WHERE token_hash = $1 RETURNING *", [tokenHash]);
    if (!row) return null;
    const token = camel<LoginToken>(row);
    token.createdAt = Number(token.createdAt);
    token.expiresAt = Number(token.expiresAt);
    if (!token.mcgillEligibility) token.mcgillEligibility = "unverified";
    return token.expiresAt > now ? token : null;
  }

  async findOrCreateUser(u: Omit<User, "id">): Promise<User> {
    await this.exec(
      `INSERT INTO users (public_id, email_hash, display_name, role, mcgill_eligibility, presence_opt_in,
        policy_version, age_attested_at, created_at, last_seen_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (email_hash) DO UPDATE SET policy_version = EXCLUDED.policy_version,
         age_attested_at = EXCLUDED.age_attested_at, last_seen_at = EXCLUDED.last_seen_at,
         mcgill_eligibility = EXCLUDED.mcgill_eligibility`,
      [u.publicId, u.emailHash, u.displayName, u.role, u.mcgillEligibility, u.presenceOptIn ? 1 : 0,
        u.policyVersion, u.ageAttestedAt, u.createdAt, u.lastSeenAt],
    );
    return toUser((await this.one("SELECT * FROM users WHERE email_hash = $1", [u.emailHash]))!);
  }

  async userByEmailHash(emailHash: string): Promise<User | null> {
    const row = await this.one("SELECT * FROM users WHERE email_hash = $1", [emailHash]);
    return row ? toUser(row) : null;
  }

  async userByPublicId(publicId: string): Promise<User | null> {
    const row = await this.one("SELECT * FROM users WHERE public_id = $1", [publicId]);
    return row ? toUser(row) : null;
  }

  async updateProfile(userId: number, change: { displayName?: string; presenceOptIn?: boolean }): Promise<void> {
    await this.transaction(async (client) => {
      if (change.displayName !== undefined) {
        await client.query("UPDATE users SET display_name = $1 WHERE id = $2", [change.displayName, userId]);
      }
      if (change.presenceOptIn !== undefined) {
        await client.query("UPDATE users SET presence_opt_in = $1 WHERE id = $2", [change.presenceOptIn ? 1 : 0, userId]);
      }
    });
  }

  private async removeUser(client: pg.PoolClient, userId: number): Promise<void> {
    await client.query(
      "UPDATE reports SET reporter_public_id = NULL WHERE reporter_public_id = (SELECT public_id FROM users WHERE id = $1)",
      [userId],
    );
    await client.query("DELETE FROM login_tokens WHERE email_hash = (SELECT email_hash FROM users WHERE id = $1)", [userId]);
    await client.query("DELETE FROM users WHERE id = $1", [userId]);
  }

  async deleteUser(userId: number): Promise<void> {
    await this.transaction(async (client) => this.removeUser(client, userId));
  }

  async createSession(s: Session): Promise<void> {
    await this.exec(
      "INSERT INTO sessions (token_hash, user_id, created_at, last_used_at, expires_at) VALUES ($1, $2, $3, $4, $5)",
      [s.tokenHash, s.userId, s.createdAt, s.lastUsedAt, s.expiresAt],
    );
  }

  async useSession(tokenHash: string, now: number, idleMs: number): Promise<User | null> {
    const used = await this.exec(
      "UPDATE sessions SET last_used_at = $1 WHERE token_hash = $2 AND expires_at > $3 AND last_used_at > $4",
      [now, tokenHash, now, now - idleMs],
    );
    if (!used) return null;
    await this.exec(
      "UPDATE users SET last_seen_at = $1 WHERE id = (SELECT user_id FROM sessions WHERE token_hash = $2)",
      [now, tokenHash],
    );
    const row = await this.one(
      "SELECT users.* FROM users JOIN sessions ON sessions.user_id = users.id WHERE token_hash = $1",
      [tokenHash],
    );
    return row ? toUser(row) : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.exec("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
  }

  async deleteUserSessions(userId: number): Promise<void> {
    await this.exec("DELETE FROM sessions WHERE user_id = $1", [userId]);
  }

  async activeBan(emailHash: string, now: number): Promise<Ban | null> {
    const row = await this.one(
      "SELECT * FROM bans WHERE email_hash = $1 AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > $2) ORDER BY id DESC",
      [emailHash, now],
    );
    return row ? toBan(row) : null;
  }

  async ban(b: Omit<Ban, "id" | "liftedAt">, audit: NewAudit): Promise<void> {
    await this.transaction(async (client) => {
      await client.query(
        "UPDATE bans SET lifted_at = $1 WHERE email_hash = $2 AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > $3)",
        [b.createdAt, b.emailHash, b.createdAt],
      );
      await client.query(
        "INSERT INTO bans (email_hash, user_public_id, reason_code, created_at, expires_at) VALUES ($1, $2, $3, $4, $5)",
        [b.emailHash, b.userPublicId, b.reasonCode, b.createdAt, b.expiresAt],
      );
      await client.query("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email_hash = $1)", [b.emailHash]);
      await client.query("DELETE FROM login_tokens WHERE email_hash = $1", [b.emailHash]);
      await this.writeAudit(client, audit);
    });
  }

  async unban(userPublicId: string, now: number, audit: NewAudit): Promise<boolean> {
    return this.transaction(async (client) => {
      const result = await client.query(
        "UPDATE bans SET lifted_at = $1 WHERE user_public_id = $2 AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at > $3)",
        [now, userPublicId, now],
      );
      const lifted = result.rowCount ?? 0;
      if (lifted) await this.writeAudit(client, audit);
      return lifted > 0;
    });
  }

  async restrictionsFor(userPublicId: string): Promise<Ban[]> {
    return (await this.many("SELECT * FROM bans WHERE user_public_id = $1 ORDER BY id DESC", [userPublicId])).map(toBan);
  }

  async setListed(kind: ListKind, userId: number, targetId: number, now: number): Promise<"ok" | "full"> {
    const table = LIST_TABLE[kind];
    return this.transaction(async (client) => {
      const existing = await client.query(`SELECT 1 FROM ${table} WHERE user_id = $1 AND target_id = $2`, [userId, targetId]);
      if ((existing.rowCount ?? 0) > 0) return "ok";
      const count = await client.query(`SELECT COUNT(*)::int AS n FROM ${table} WHERE user_id = $1`, [userId]);
      const n = Number((count.rows[0] as { n: number }).n);
      if (n >= MAX_LISTED) return "full";
      await client.query(`INSERT INTO ${table} (user_id, target_id, created_at) VALUES ($1, $2, $3)`, [userId, targetId, now]);
      return "ok";
    });
  }

  async unsetListed(kind: ListKind, userId: number, targetId: number): Promise<void> {
    await this.exec(`DELETE FROM ${LIST_TABLE[kind]} WHERE user_id = $1 AND target_id = $2`, [userId, targetId]);
  }

  async listed(kind: ListKind, userId: number): Promise<{ publicId: string; displayName: string }[]> {
    const table = LIST_TABLE[kind];
    const rows = await this.many(
      `SELECT public_id, display_name FROM ${table} JOIN users ON users.id = ${table}.target_id
       WHERE user_id = $1 ORDER BY ${table}.created_at, users.id`,
      [userId],
    );
    return rows.map((row) => camel<{ publicId: string; displayName: string }>(row));
  }

  async hiddenFrom(userId: number): Promise<string[]> {
    return (await this.many(
      `SELECT public_id FROM users WHERE id IN (
         SELECT target_id FROM blocks WHERE user_id = $1 UNION SELECT user_id FROM blocks WHERE target_id = $2)`,
      [userId, userId],
    )).map((row) => row.public_id as string);
  }

  async addReport(r: Omit<Report, "id" | "status" | "closedAt">): Promise<{ id: number; created: boolean }> {
    return this.transaction(async (client) => {
      const open = await client.query(
        "SELECT id FROM reports WHERE status = 'open' AND reporter_public_id = $1 AND target_public_id = $2 AND reason_code = $3",
        [r.reporterPublicId, r.targetPublicId, r.reasonCode],
      );
      if ((open.rowCount ?? 0) > 0) {
        return { id: Number((open.rows[0] as { id: number }).id), created: false };
      }
      const inserted = await client.query(
        `INSERT INTO reports (reporter_public_id, target_public_id, target_name, reason_code, detail, status, created_at)
         VALUES ($1, $2, $3, $4, $5, 'open', $6) RETURNING id`,
        [r.reporterPublicId, r.targetPublicId, r.targetName, r.reasonCode, r.detail, r.createdAt],
      );
      return { id: Number((inserted.rows[0] as { id: number }).id), created: true };
    });
  }

  async report(id: number): Promise<Report | null> {
    const row = await this.one("SELECT * FROM reports WHERE id = $1", [id]);
    return row ? toReport(row) : null;
  }

  async reports(status: Report["status"], limit: number, afterId: number): Promise<Report[]> {
    return (await this.many(
      "SELECT * FROM reports WHERE status = $1 AND id > $2 ORDER BY id LIMIT $3",
      [status, afterId, limit],
    )).map(toReport);
  }

  async reportsBy(reporterPublicId: string): Promise<Report[]> {
    return (await this.many(
      "SELECT * FROM reports WHERE reporter_public_id = $1 ORDER BY id",
      [reporterPublicId],
    )).map(toReport);
  }

  async resolveReport(id: number, status: "actioned" | "dismissed", now: number, audit: NewAudit): Promise<boolean> {
    return this.transaction(async (client) => {
      const result = await client.query(
        "UPDATE reports SET status = $1, closed_at = $2 WHERE id = $3 AND status = 'open' RETURNING target_public_id",
        [status, now, id],
      );
      const row = result.rows[0] as { target_public_id: string } | undefined;
      if (row) await this.writeAudit(client, { ...audit, targetPublicId: row.target_public_id });
      return row !== undefined;
    });
  }

  async setDisplayName(userPublicId: string, displayName: string, audit: NewAudit): Promise<void> {
    await this.transaction(async (client) => {
      await client.query("UPDATE users SET display_name = $1 WHERE public_id = $2", [displayName, userPublicId]);
      await this.writeAudit(client, audit);
    });
  }

  async setRole(userPublicId: string, role: User["role"], audit: NewAudit): Promise<void> {
    await this.transaction(async (client) => {
      await client.query("UPDATE users SET role = $1 WHERE public_id = $2", [role, userPublicId]);
      await this.writeAudit(client, audit);
    });
  }

  async auditEvents(filter: { targetPublicId?: string; beforeId?: number; limit: number }): Promise<AuditEvent[]> {
    const target = filter.targetPublicId ?? null;
    return (await this.many(
      "SELECT * FROM audit_events WHERE ($1::text IS NULL OR target_public_id = $1) AND id < $2 ORDER BY id DESC LIMIT $3",
      [target, filter.beforeId ?? Number.MAX_SAFE_INTEGER, filter.limit],
    )).map(toAudit);
  }

  async deviceByCredential(credentialId: string): Promise<Device | null> {
    const row = await this.one("SELECT * FROM devices WHERE credential_id = $1", [credentialId]);
    if (!row) return null;
    const d = camel<Device>(row);
    return { ...d, signCount: Number(d.signCount), createdAt: Number(d.createdAt), lastSeenAt: Number(d.lastSeenAt) };
  }

  async putDevice(d: Device): Promise<void> {
    await this.exec(
      "INSERT INTO devices (credential_id, public_key, guest_id, sign_count, created_at, last_seen_at) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING",
      [d.credentialId, d.publicKey, d.guestId, d.signCount, d.createdAt, d.lastSeenAt],
    );
  }

  async touchDevice(credentialId: string, signCount: number, now: number): Promise<void> {
    await this.exec("UPDATE devices SET sign_count = $1, last_seen_at = $2 WHERE credential_id = $3", [signCount, now, credentialId]);
  }

  async runRetention(now: number, p: RetentionPolicy): Promise<RetentionCounts> {
    return this.transaction(async (client) => {
      const stale = await client.query(
        "SELECT id FROM users WHERE role = 'user' AND last_seen_at <= $1",
        [now - p.inactiveAccountMs],
      );
      for (const row of stale.rows as { id: number | string }[]) {
        await this.removeUser(client, Number(row.id));
      }
      const loginTokens = await client.query("DELETE FROM login_tokens WHERE expires_at <= $1", [now]);
      const sessions = await client.query(
        "DELETE FROM sessions WHERE expires_at <= $1 OR last_used_at <= $2",
        [now, now - p.sessionIdleMs],
      );
      const reports = await client.query(
        `DELETE FROM reports WHERE ((closed_at IS NOT NULL AND closed_at <= $1) OR (closed_at IS NULL AND created_at <= $2))
         AND id NOT IN (SELECT report_id FROM audit_events WHERE report_id IS NOT NULL AND at > $3)`,
        [now - p.closedReportMs, now - p.openReportMs, now - p.closedReportMs],
      );
      const auditEvents = await client.query("DELETE FROM audit_events WHERE at <= $1", [now - p.auditMs]);
      const bans = await client.query(
        "DELETE FROM bans WHERE (lifted_at IS NOT NULL AND lifted_at <= $1) OR (expires_at IS NOT NULL AND expires_at <= $2)",
        [now - p.endedBanMs, now - p.endedBanMs],
      );
      if (p.deviceIdleMs) await client.query("DELETE FROM devices WHERE last_seen_at <= $1", [now - p.deviceIdleMs]);
      return {
        loginTokens: loginTokens.rowCount ?? 0,
        sessions: sessions.rowCount ?? 0,
        reports: reports.rowCount ?? 0,
        auditEvents: auditEvents.rowCount ?? 0,
        bans: bans.rowCount ?? 0,
        accounts: stale.rowCount ?? 0,
      };
    });
  }

  async ping(): Promise<void> {
    await this.one("SELECT 1");
  }

  /** Logical SQL dump for operator restore; not a binary Postgres backup. */
  async backup(path: string): Promise<void> {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const tables = ["users", "login_tokens", "sessions", "bans", "blocks", "mutes", "reports", "audit_events"] as const;
    const lines = ["-- mcgill-simulator postgres logical backup", "BEGIN;"];
    for (const table of tables) {
      const rows = await this.many(`SELECT * FROM ${table}`);
      for (const row of rows) {
        const cols = Object.keys(row);
        const vals = cols.map((c) => {
          const v = row[c];
          if (v === null || v === undefined) return "NULL";
          if (typeof v === "number") return String(v);
          return `'${String(v).replace(/'/g, "''")}'`;
        });
        lines.push(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${vals.join(", ")});`);
      }
    }
    lines.push("COMMIT;");
    writeFileSync(path, `${lines.join("\n")}\n`, { mode: 0o600 });
    chmodSync(path, 0o600);
  }

  async close(): Promise<void> {
    await this.#pool.end();
  }
}
