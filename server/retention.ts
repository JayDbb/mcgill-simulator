/** Retention periods (SEC-303.3). docs/policy/retention-schedule.md lists the same numbers. */
import type { RetentionPolicy } from "./storage/types.ts";

export const DAY_MS = 24 * 60 * 60_000;

export const RETENTION: RetentionPolicy = {
  sessionIdleMs: 14 * DAY_MS,
  closedReportMs: 180 * DAY_MS,
  openReportMs: 365 * DAY_MS,
  auditMs: 730 * DAY_MS,
  endedBanMs: 365 * DAY_MS,
  inactiveAccountMs: 365 * DAY_MS,
};

export const BACKUP_KEEP_MS = 30 * DAY_MS;
export const RETENTION_INTERVAL_MS = 60 * 60_000;
