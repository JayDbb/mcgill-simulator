/** Server settings. Everything comes from environment variables; secrets have no defaults. */
import { resolve } from "node:path";
import { resolveStaticRoot } from "./static.ts";

export interface Config {
  /** Off unless SERVER_SOCIAL_ENABLED is exactly "true". */
  socialEnabled: boolean;
  /**
   * When exactly "true", listen on 0.0.0.0 for a public host (INF-306.7).
   * Requires social on, a secret, DATABASE_URL, and an https SERVER_PUBLIC_URL.
   */
  publicHost: boolean;
  host: string;
  port: number;
  dbPath: string;
  /**
   * When set, storage uses Postgres (`schema.postgres.sql`) instead of SQLite.
   * Empty keeps local/CI SQLite. Never commit a real value.
   */
  databaseUrl: string;
  backupDir: string;
  /**
   * Directory of the Vite `dist/` build to serve from this process.
   * Empty disables static serving (API-only). Default `dist` when that folder exists.
   */
  staticRoot: string | undefined;
  /** Keys the email hashes. May be empty only while social features are off. */
  secret: string;
  publicUrl: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassword: string;
  smtpFrom: string;
  allowedOrigins: string[];
  roomCapacity: number;
  maxConnections: number;
  /** The metrics endpoint is hidden while this is empty. */
  metricsToken: string;
  /**
   * Bearer secret for `/admin` analytics (`/api/mod/analytics`). Empty disables
   * env-token login; moderator sessions still work when social is on.
   */
  adminToken: string;
  /**
   * Snow fight messages (opt-in flag, visual-only throw relay; FEAT-307). Off unless
   * SERVER_SNOWFIGHT_ENABLED is exactly "true"; when off the messages are accepted and ignored.
   */
  snowFightEnabled: boolean;
  /**
   * Analytics collector (FEAT-308). Off unless SERVER_ANALYTICS_ENABLED is exactly "true".
   * When off, POST /api/analytics/collect returns 503; the campus still plays.
   */
  analyticsEnabled: boolean;
}

const LOOPBACK = new Set(["127.0.0.1", "::1", "localhost"]);
export const MIN_SECRET_LENGTH = 32;

function integer(env: NodeJS.ProcessEnv, name: string, fallback: number, min: number, max: number): number {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

/** SERVER_PORT when set; otherwise Railway's PORT on a public host; else 8787. */
function listenPort(env: NodeJS.ProcessEnv, publicHost: boolean): number {
  const serverPort = env.SERVER_PORT;
  if (serverPort !== undefined && serverPort !== "") {
    return integer(env, "SERVER_PORT", 8787, 0, 65535);
  }
  if (publicHost) {
    const railway = env.PORT;
    if (railway !== undefined && railway !== "") {
      return integer({ PORT: railway }, "PORT", 8787, 0, 65535);
    }
  }
  return 8787;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const flag = env.SERVER_SOCIAL_ENABLED ?? "";
  if (!["", "true", "false"].includes(flag)) throw new Error('SERVER_SOCIAL_ENABLED must be "true" or "false"');
  const socialEnabled = flag === "true";

  const publicFlag = env.SERVER_PUBLIC_HOST ?? "";
  if (!["", "true", "false"].includes(publicFlag)) throw new Error('SERVER_PUBLIC_HOST must be "true" or "false"');
  const publicHost = publicFlag === "true";

  const secret = env.SERVER_SECRET ?? "";
  const databaseUrl = (env.DATABASE_URL ?? "").trim();
  const publicUrlRaw = env.SERVER_PUBLIC_URL || (publicHost ? "" : "http://localhost:5173");

  let host: string;
  if (publicHost) {
    if (!socialEnabled) {
      throw new Error("SERVER_PUBLIC_HOST=true requires SERVER_SOCIAL_ENABLED=true");
    }
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(`SERVER_PUBLIC_HOST=true requires SERVER_SECRET of at least ${MIN_SECRET_LENGTH} characters`);
    }
    if (!databaseUrl) {
      throw new Error("SERVER_PUBLIC_HOST=true requires DATABASE_URL");
    }
    if (!publicUrlRaw) {
      throw new Error("SERVER_PUBLIC_HOST=true requires SERVER_PUBLIC_URL");
    }
    if (!env.SERVER_SMTP_HOST || !env.SERVER_SMTP_FROM) {
      throw new Error("SERVER_PUBLIC_HOST=true requires SERVER_SMTP_HOST and SERVER_SMTP_FROM");
    }
    let publicParsed: URL;
    try {
      publicParsed = new URL(publicUrlRaw);
    } catch {
      throw new Error("SERVER_PUBLIC_URL must be a valid URL");
    }
    if (publicParsed.protocol !== "https:") {
      throw new Error("SERVER_PUBLIC_URL must be https when SERVER_PUBLIC_HOST=true");
    }
    host = "0.0.0.0";
  } else {
    host = env.SERVER_HOST || "127.0.0.1";
    if (socialEnabled) {
      if (secret.length < MIN_SECRET_LENGTH) {
        throw new Error(`SERVER_SECRET (at least ${MIN_SECRET_LENGTH} characters) is required with social features on`);
      }
      // The only mailer prints sign-in links to this terminal, and a public launch is a human decision (OPS-900).
      if (!LOOPBACK.has(host)) {
        throw new Error("Social features run on a loopback SERVER_HOST only: there is no real mailer or launch approval");
      }
    }
  }

  const publicUrl = new URL(publicUrlRaw || "http://localhost:5173").origin;
  const smtpHost = (env.SERVER_SMTP_HOST ?? "").trim();
  const smtpUser = (env.SERVER_SMTP_USER ?? "").trim();
  const smtpPassword = env.SERVER_SMTP_PASSWORD ?? "";
  const smtpFrom = (env.SERVER_SMTP_FROM ?? "").trim();
  const smtpSecureValue = env.SERVER_SMTP_SECURE ?? "";
  if (!["", "true", "false"].includes(smtpSecureValue)) {
    throw new Error('SERVER_SMTP_SECURE must be "true" or "false"');
  }
  if (smtpHost && !smtpFrom) throw new Error("SERVER_SMTP_FROM is required when SERVER_SMTP_HOST is set");
  if (Boolean(smtpUser) !== Boolean(smtpPassword)) {
    throw new Error("SERVER_SMTP_USER and SERVER_SMTP_PASSWORD must be set together");
  }
  const metricsToken = env.SERVER_METRICS_TOKEN ?? "";
  if (metricsToken && metricsToken.length < MIN_SECRET_LENGTH) {
    throw new Error(`SERVER_METRICS_TOKEN must have at least ${MIN_SECRET_LENGTH} characters`);
  }
  const adminToken = env.SERVER_ADMIN_TOKEN ?? "";
  if (adminToken && adminToken.length < MIN_SECRET_LENGTH) {
    throw new Error(`SERVER_ADMIN_TOKEN must have at least ${MIN_SECRET_LENGTH} characters`);
  }
  if (adminToken && !/^[A-Za-z0-9_-]+$/.test(adminToken)) {
    throw new Error("SERVER_ADMIN_TOKEN may only use letters, digits, _ and -");
  }
  // Static serving is opt-in (SERVER_STATIC_ROOT=dist). API-only remains the local default.
  const staticEnv = env.SERVER_STATIC_ROOT;
  return {
    socialEnabled,
    publicHost,
    host,
    port: listenPort(env, publicHost),
    dbPath: resolve(env.SERVER_DB_PATH || "server/data/social.db"),
    databaseUrl,
    backupDir: resolve(env.SERVER_BACKUP_DIR || "server/data/backups"),
    staticRoot: staticEnv === undefined || staticEnv === "" ? undefined : resolveStaticRoot(staticEnv),
    secret,
    publicUrl,
    smtpHost,
    smtpPort: integer(env, "SERVER_SMTP_PORT", 587, 1, 65535),
    smtpSecure: smtpSecureValue === "true" || (smtpSecureValue !== "false" && Number(env.SERVER_SMTP_PORT || 587) === 465),
    smtpUser,
    smtpPassword,
    smtpFrom,
    allowedOrigins: (env.SERVER_ALLOWED_ORIGINS || publicUrl)
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean)
      .map((o) => new URL(o).origin),
    roomCapacity: integer(env, "SERVER_ROOM_CAPACITY", 32, 2, 121),
    maxConnections: integer(env, "SERVER_MAX_CONNECTIONS", 200, 1, 10_000),
    metricsToken,
    adminToken,
    snowFightEnabled: env.SERVER_SNOWFIGHT_ENABLED === "true",
    analyticsEnabled: env.SERVER_ANALYTICS_ENABLED === "true",
  };
}
