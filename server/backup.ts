/** Database backups with their own retention (INF-301.6). */
import { readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { BACKUP_KEEP_MS } from "./retention.ts";
import type { Storage } from "./storage/types.ts";

const NAME = /^social-\d{8}T\d{9}Z\.db$/;

/** Copies the database, checks the copy and deletes backups past their retention. */
export async function backupDatabase(storage: Storage, dir: string, now: number): Promise<{ path: string; pruned: number }> {
  const path = join(dir, `social-${new Date(now).toISOString().replace(/[-:.]/g, "")}.db`);
  await storage.backup(path);
  const copy = new DatabaseSync(path, { readOnly: true });
  try {
    const result = copy.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
    if (result.integrity_check !== "ok") throw new Error("backup failed its integrity check");
  } finally {
    copy.close();
  }
  return { path, pruned: pruneBackups(dir, now) };
}

export function pruneBackups(dir: string, now: number): number {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0;
    throw error;
  }
  let pruned = 0;
  for (const name of names) {
    if (!NAME.test(name) || now - statSync(join(dir, name)).mtimeMs <= BACKUP_KEEP_MS) continue;
    rmSync(join(dir, name));
    pruned += 1;
  }
  return pruned;
}
