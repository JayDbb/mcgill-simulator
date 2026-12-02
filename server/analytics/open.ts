import type { Config } from "../config.ts";
import { PostgresAnalyticsStore } from "./postgres.ts";
import { SqliteAnalyticsStore } from "./sqlite.ts";
import type { AnalyticsStore } from "./types.ts";

export async function openAnalytics(config: Config): Promise<AnalyticsStore> {
  if (config.databaseUrl) return PostgresAnalyticsStore.connect(config.databaseUrl);
  return new SqliteAnalyticsStore(config.dbPath);
}
