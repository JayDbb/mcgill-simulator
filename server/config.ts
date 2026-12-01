/** Server settings. Everything comes from environment variables; secrets have no defaults. */
import { resolve } from "node:path";

export interface Config {
  /** Off unless SERVER_SOCIAL_ENABLED is exactly "true". */
  socialEnabled: boolean;
  host: string;
  port: number;
  dbPath: string;
  backupDir: string;
  /** Keys the email hashes. May be empty only while social features are off. */
  secret: string;
  publicUrl: string;
  allowedOrigins: string[];
  roomCapacity: number;
  maxConnections: number;
  /** The metrics endpoint is hidden while this is empty. */
  metricsToken: string;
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

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const flag = env.SERVER_SOCIAL_ENABLED ?? "";
  if (!["", "true", "false"].includes(flag)) throw new Error('SERVER_SOCIAL_ENABLED must be "true" or "false"');
  const socialEnabled = flag === "true";
  const host = env.SERVER_HOST || "127.0.0.1";
  const secret = env.SERVER_SECRET ?? "";
  const publicUrl = env.SERVER_PUBLIC_URL || "http://localhost:5173";
  if (socialEnabled) {
    if (secret.length < MIN_SECRET_LENGTH) {
      throw new Error(`SERVER_SECRET (at least ${MIN_SECRET_LENGTH} characters) is required with social features on`);
    }
    // The only mailer prints sign-in links to this terminal, and a public launch is a human decision (OPS-900).
    if (!LOOPBACK.has(host)) {
      throw new Error("Social features run on a loopback SERVER_HOST only: there is no real mailer or launch approval");
    }
  }
  const metricsToken = env.SERVER_METRICS_TOKEN ?? "";
  if (metricsToken && metricsToken.length < MIN_SECRET_LENGTH) {
    throw new Error(`SERVER_METRICS_TOKEN must have at least ${MIN_SECRET_LENGTH} characters`);
  }
  return {
    socialEnabled,
    host,
    port: integer(env, "SERVER_PORT", 8787, 0, 65535),
    dbPath: resolve(env.SERVER_DB_PATH || "server/data/social.db"),
    backupDir: resolve(env.SERVER_BACKUP_DIR || "server/data/backups"),
    secret,
    publicUrl: new URL(publicUrl).origin,
    allowedOrigins: (env.SERVER_ALLOWED_ORIGINS || publicUrl)
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean)
      .map((o) => new URL(o).origin),
    roomCapacity: integer(env, "SERVER_ROOM_CAPACITY", 32, 2, 121),
    maxConnections: integer(env, "SERVER_MAX_CONNECTIONS", 200, 1, 10_000),
    metricsToken,
  };
}
