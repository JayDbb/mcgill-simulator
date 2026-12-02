/**
 * Operator and moderator console (SEC-303.2): `npm run server:cli -- <command>`.
 * Moderator commands call the running server's API with MODERATOR_TOKEN, so they pass the
 * same role checks and audit log as any client. Role and data commands open the database,
 * so whoever can run them already controls the server.
 */
import { pathToFileURL } from "node:url";
import { MODERATION_REASONS } from "../src/net/protocol.ts";
import { hashEmail } from "./auth.ts";
import { backupDatabase } from "./backup.ts";
import { loadConfig, MIN_SECRET_LENGTH, type Config } from "./config.ts";
import { RETENTION } from "./retention.ts";
import { openStorage } from "./storage/open.ts";
import type { Storage } from "./storage/types.ts";
import * as v from "./validate.ts";

const USAGE = `Moderation (needs MODERATOR_TOKEN and a running server):
  reports [open|actioned|dismissed]
  user <publicId>
  audit [publicId]
  resolve <reportId> <actioned|dismissed> <reasonCode> [note]
  ban <publicId> <hours|forever> <reasonCode> [note]
  unban <publicId> <reasonCode> [note]
  reset-name <publicId> <reasonCode> [note]
Operator (opens the database):
  grant-moderator <email> | revoke-moderator <email>
  retention | backup
  healthcheck
Reason codes: ${MODERATION_REASONS.join(", ")}`;

export interface ModRequest {
  method: "GET" | "POST" | "DELETE";
  path: string;
  body?: Record<string, unknown>;
}

/** Turns a moderator command into an API request. The server validates every value again. */
export function moderationRequest(args: readonly string[]): ModRequest | null {
  const [command, a, b, c, ...rest] = args;
  const id = encodeURIComponent(a ?? "");
  const note = (...words: (string | undefined)[]): string => words.filter(Boolean).join(" ");
  switch (command) {
    case "reports":
      return { method: "GET", path: `/api/mod/reports?status=${encodeURIComponent(a ?? "open")}` };
    case "user":
      return { method: "GET", path: `/api/mod/users/${id}` };
    case "audit":
      return { method: "GET", path: a ? `/api/mod/audit?target=${id}` : "/api/mod/audit" };
    case "resolve":
      return { method: "POST", path: `/api/mod/reports/${id}/resolve`, body: { status: b, reasonCode: c, note: note(...rest) } };
    case "ban":
      return {
        method: "POST",
        path: `/api/mod/users/${id}/ban`,
        // Anything but a number or "forever" becomes 0, which the server refuses.
        body: { durationHours: b === "forever" ? null : Number(b) || 0, reasonCode: c, note: note(...rest) },
      };
    case "unban":
      return { method: "DELETE", path: `/api/mod/users/${id}/ban`, body: { reasonCode: b, note: note(c, ...rest) } };
    case "reset-name":
      return { method: "POST", path: `/api/mod/users/${id}/reset-name`, body: { reasonCode: b, note: note(c, ...rest) } };
    default:
      return null;
  }
}

export async function setModerator(config: Config, storage: Storage, email: string, grant: boolean): Promise<string> {
  if (config.secret.length < MIN_SECRET_LENGTH) throw new Error("SERVER_SECRET is required to find an account");
  const user = await storage.userByEmailHash(hashEmail(config.secret, v.email(email)));
  if (!user) throw new Error("no account for that address: sign in once first");
  await storage.setRole(user.publicId, grant ? "moderator" : "user", {
    at: Date.now(),
    actor: "cli",
    action: grant ? "grant-moderator" : "revoke-moderator",
    targetPublicId: user.publicId,
    reasonCode: null,
    reportId: null,
    note: "",
  });
  return user.publicId;
}

async function main(args: string[]): Promise<number> {
  const config = loadConfig();
  const base = `http://${config.host.includes(":") ? `[${config.host}]` : config.host}:${config.port}`;
  const request = moderationRequest(args);
  if (request) {
    const token = process.env.MODERATOR_TOKEN;
    if (!token) throw new Error("MODERATOR_TOKEN is not set");
    const response = await fetch(base + request.path, {
      method: request.method,
      headers: { Authorization: `Bearer ${token}`, ...(request.body ? { "Content-Type": "application/json" } : {}) },
      body: request.body && JSON.stringify(request.body),
      signal: AbortSignal.timeout(10_000),
    });
    console.log(JSON.stringify(await response.json(), null, 2));
    return response.ok ? 0 : 1;
  }
  const [command, argument] = args;
  if (command === "healthcheck") {
    const response = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(3000) });
    console.log(response.ok ? "healthy" : `unhealthy: ${response.status}`);
    return response.ok ? 0 : 1;
  }
  if (!["grant-moderator", "revoke-moderator", "retention", "backup"].includes(command ?? "")) {
    console.log(USAGE);
    return 1;
  }
  const storage = await openStorage(config);
  try {
    if (command === "retention") console.log(await storage.runRetention(Date.now(), RETENTION));
    else if (command === "backup") console.log(await backupDatabase(storage, config.backupDir, Date.now(), Boolean(config.databaseUrl)));
    else console.log(`${command}: ${await setModerator(config, storage, argument ?? "", command === "grant-moderator")}`);
  } finally {
    await storage.close();
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      console.error((error as Error).message);
      process.exitCode = 1;
    },
  );
}
