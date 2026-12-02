/** Choose SQLite (local/CI) or Postgres when DATABASE_URL is set (INF-306). */
import type { Config } from "../config.ts";
import { PostgresStorage } from "./postgres.ts";
import { SqliteStorage } from "./sqlite.ts";
import type { Storage } from "./types.ts";

export async function openStorage(config: Config): Promise<Storage> {
  if (config.databaseUrl) return PostgresStorage.connect(config.databaseUrl);
  return new SqliteStorage(config.dbPath);
}
