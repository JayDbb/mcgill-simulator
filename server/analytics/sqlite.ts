/** SQLite analytics repository (local / CI). */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type {
  AnalyticsFilter,
  AnalyticsOverview,
  AnalyticsStore,
  AreaTotalRow,
  BreakdownRow,
  FunnelStep,
  RetentionRow,
  StoredAnalyticsEvent,
} from "./types.ts";

const FUNNEL = [
  "visit",
  "load_started",
  "load_finished",
  "main_menu",
  "enter_campus",
  "world_entered",
  "first_real_action",
  "first_landmark_discovered",
  "five_minutes_active_play",
  "later_session",
] as const;

type Row = Record<string, unknown>;

const ANALYTICS_DDL = `
CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  received_at INTEGER NOT NULL,
  event_time INTEGER NOT NULL,
  name TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  session_id TEXT NOT NULL,
  visitor_id TEXT,
  app_version TEXT NOT NULL,
  category TEXT NOT NULL,
  props_json TEXT NOT NULL,
  include_in_public INTEGER NOT NULL DEFAULT 1 CHECK (include_in_public IN (0, 1)),
  country TEXT,
  region TEXT
);
CREATE INDEX IF NOT EXISTS analytics_events_time ON analytics_events (event_time);
CREATE INDEX IF NOT EXISTS analytics_events_name_time ON analytics_events (name, event_time);
CREATE INDEX IF NOT EXISTS analytics_events_session ON analytics_events (session_id);
CREATE INDEX IF NOT EXISTS analytics_events_visitor ON analytics_events (visitor_id);
CREATE TABLE IF NOT EXISTS analytics_area_totals (
  day TEXT NOT NULL,
  area_x INTEGER NOT NULL,
  area_z INTEGER NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('foot', 'bike', 'gather', 'discover')),
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, area_x, area_z, mode)
);
CREATE TABLE IF NOT EXISTS analytics_visitors (
  visitor_id TEXT PRIMARY KEY,
  first_seen_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  session_count INTEGER NOT NULL DEFAULT 0
);
`;

export class SqliteAnalyticsStore implements AnalyticsStore {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA busy_timeout = 5000;");
    // Safe when storage already applied the shared schema file; required for :memory: tests.
    this.db.exec(ANALYTICS_DDL);
  }

  private get(sql: string, ...args: SQLInputValue[]): Row | undefined {
    return this.db.prepare(sql).get(...args) as Row | undefined;
  }

  private all(sql: string, ...args: SQLInputValue[]): Row[] {
    return this.db.prepare(sql).all(...args) as Row[];
  }

  private run(sql: string, ...args: SQLInputValue[]): void {
    this.db.prepare(sql).run(...args);
  }

  async insertBatch(events: StoredAnalyticsEvent[]): Promise<number> {
    if (events.length === 0) return 0;
    const insert = this.db.prepare(
      `INSERT INTO analytics_events (
        received_at, event_time, name, schema_version, session_id, visitor_id,
        app_version, category, props_json, include_in_public, country, region
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const e of events) {
        insert.run(
          e.receivedAt, e.eventTime, e.name, e.schemaVersion, e.sessionId, e.visitorId,
          e.appVersion, e.category, e.propsJson, e.includeInPublic ? 1 : 0, e.country, e.region,
        );
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    return events.length;
  }

  async bumpAreas(
    samples: Array<{ day: string; areaX: number; areaZ: number; mode: string }>,
  ): Promise<void> {
    if (samples.length === 0) return;
    const upsert = this.db.prepare(
      `INSERT INTO analytics_area_totals (day, area_x, area_z, mode, count)
       VALUES (?, ?, ?, ?, 1)
       ON CONFLICT (day, area_x, area_z, mode) DO UPDATE SET count = count + 1`,
    );
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const s of samples) upsert.run(s.day, s.areaX, s.areaZ, s.mode);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  async touchVisitor(visitorId: string, at: number, newSession: boolean): Promise<void> {
    const existing = this.get("SELECT visitor_id, session_count FROM analytics_visitors WHERE visitor_id = ?", visitorId);
    if (!existing) {
      this.run(
        "INSERT INTO analytics_visitors (visitor_id, first_seen_at, last_seen_at, session_count) VALUES (?, ?, ?, ?)",
        visitorId, at, at, newSession ? 1 : 0,
      );
      return;
    }
    this.run(
      `UPDATE analytics_visitors SET last_seen_at = ?, session_count = session_count + ?
       WHERE visitor_id = ?`,
      at, newSession ? 1 : 0, visitorId,
    );
  }

  async overview(filter: AnalyticsFilter, onlineNow: number, peakOnline: number): Promise<AnalyticsOverview> {
    const pub = filter.publicOnly === false ? "" : " AND include_in_public = 1";
    const visits = Number(this.get(
      `SELECT COUNT(*) AS c FROM analytics_events WHERE name = 'visit' AND event_time >= ? AND event_time < ?${pub}`,
      filter.fromMs, filter.toMs,
    )?.c ?? 0);
    const uniqueVisitors = Number(this.get(
      `SELECT COUNT(DISTINCT visitor_id) AS c FROM analytics_events
       WHERE visitor_id IS NOT NULL AND event_time >= ? AND event_time < ?${pub}`,
      filter.fromMs, filter.toMs,
    )?.c ?? 0);
    const players = Number(this.get(
      `SELECT COUNT(DISTINCT session_id) AS c FROM analytics_events
       WHERE name = 'play_started' AND event_time >= ? AND event_time < ?${pub}`,
      filter.fromMs, filter.toMs,
    )?.c ?? 0);
    const playEnds = this.all(
      `SELECT props_json FROM analytics_events
       WHERE name = 'play_ended' AND event_time >= ? AND event_time < ?${pub}`,
      filter.fromMs, filter.toMs,
    );
    let activeSum = 0;
    for (const row of playEnds) {
      try {
        const props = JSON.parse(String(row.props_json)) as { active_play_ms?: number };
        if (typeof props.active_play_ms === "number") activeSum += props.active_play_ms;
      } catch { /* ignore */ }
    }
    const averageActivePlayMs = playEnds.length ? Math.round(activeSum / playEnds.length) : 0;
    const visitToPlayRate = visits ? players / visits : 0;
    const returning = Number(this.get(
      `SELECT COUNT(*) AS c FROM analytics_events WHERE name = 'later_session' AND event_time >= ? AND event_time < ?${pub}`,
      filter.fromMs, filter.toMs,
    )?.c ?? 0);
    const percentReturn = visits ? returning / visits : 0;
    const landmarksDiscovered = Number(this.get(
      `SELECT COUNT(*) AS c FROM analytics_events WHERE name = 'landmark_discovered' AND event_time >= ? AND event_time < ?${pub}`,
      filter.fromMs, filter.toMs,
    )?.c ?? 0);
    const loads = this.all(
      `SELECT props_json FROM analytics_events
       WHERE name = 'load_finished' AND event_time >= ? AND event_time < ?${pub}`,
      filter.fromMs, filter.toMs,
    );
    let loadSum = 0;
    let loadN = 0;
    for (const row of loads) {
      try {
        const props = JSON.parse(String(row.props_json)) as { duration_ms?: number };
        if (typeof props.duration_ms === "number") {
          loadSum += props.duration_ms;
          loadN += 1;
        }
      } catch { /* ignore */ }
    }
    return {
      visitors: visits,
      uniqueVisitors,
      players,
      onlineNow,
      peakOnline,
      averageActivePlayMs,
      visitToPlayRate,
      percentReturn,
      landmarksDiscovered,
      averageLoadMs: loadN ? Math.round(loadSum / loadN) : 0,
      averageFps: null,
      definitions: {
        visitors: "visit events in range (public traffic only)",
        uniqueVisitors: "distinct consented visitor ids",
        players: "sessions that emitted play_started",
        onlineNow: "gateway peers right now (live); incomplete if the socket is down",
        peakOnline: "peak concurrent peers observed this process (live)",
        averageActivePlayMs: "mean active_play_ms on play_ended",
        visitToPlayRate: "players / visits",
        percentReturn: "later_session / visits",
        landmarksDiscovered: "landmark_discovered count",
        averageLoadMs: "mean duration_ms on load_finished",
        averageFps: "not yet aggregated from client samples",
      },
    };
  }

  async funnel(filter: AnalyticsFilter): Promise<FunnelStep[]> {
    const pub = filter.publicOnly === false ? "" : " AND include_in_public = 1";
    const steps: FunnelStep[] = [];
    let first = 0;
    let prev = 0;
    for (let i = 0; i < FUNNEL.length; i++) {
      const name = FUNNEL[i]!;
      const count = Number(this.get(
        `SELECT COUNT(DISTINCT session_id) AS c FROM analytics_events
         WHERE name = ? AND event_time >= ? AND event_time < ?${pub}`,
        name, filter.fromMs, filter.toMs,
      )?.c ?? 0);
      if (i === 0) first = count;
      steps.push({
        step: i + 1,
        name,
        count,
        rateFromFirst: first ? count / first : 0,
        dropFromPrevious: i === 0 ? 0 : prev ? (prev - count) / prev : 0,
      });
      prev = count;
    }
    return steps;
  }

  async breakdown(
    filter: AnalyticsFilter,
    dimension: "country" | "name" | "app_version",
  ): Promise<BreakdownRow[]> {
    const pub = filter.publicOnly === false ? "" : " AND include_in_public = 1";
    const column = dimension === "app_version" ? "app_version" : dimension === "country" ? "country" : "name";
    const rows = this.all(
      `SELECT COALESCE(${column}, 'unknown') AS key, COUNT(*) AS c FROM analytics_events
       WHERE event_time >= ? AND event_time < ?${pub}
       GROUP BY key ORDER BY c DESC LIMIT 50`,
      filter.fromMs, filter.toMs,
    );
    return rows.map((r) => ({ key: String(r.key), count: Number(r.c) }));
  }

  async areas(filter: AnalyticsFilter): Promise<AreaTotalRow[]> {
    const fromDay = dayUtc(filter.fromMs);
    const toDay = dayUtc(filter.toMs);
    const rows = this.all(
      `SELECT area_x, area_z, mode, SUM(count) AS c FROM analytics_area_totals
       WHERE day >= ? AND day <= ?
       GROUP BY area_x, area_z, mode ORDER BY c DESC LIMIT 500`,
      fromDay, toDay,
    );
    return rows.map((r) => ({
      areaX: Number(r.area_x),
      areaZ: Number(r.area_z),
      mode: String(r.mode),
      count: Number(r.c),
    }));
  }

  async retention(filter: AnalyticsFilter): Promise<RetentionRow[]> {
    const pub = filter.publicOnly === false ? "" : " AND include_in_public = 1";
    // Cohorts by first visit day of consented visitors who appeared in range.
    const rows = this.all(
      `SELECT date(first_seen_at / 1000, 'unixepoch') AS cohort_day,
              COUNT(*) AS size
       FROM analytics_visitors
       WHERE first_seen_at >= ? AND first_seen_at < ?
       GROUP BY cohort_day ORDER BY cohort_day DESC LIMIT 90`,
      filter.fromMs, filter.toMs,
    );
    const out: RetentionRow[] = [];
    for (const row of rows) {
      const cohortDay = String(row.cohort_day);
      const size = Number(row.size);
      const cohortStart = Date.parse(`${cohortDay}T00:00:00Z`);
      if (!Number.isFinite(cohortStart)) continue;
      const day1 = this.returnCount(cohortStart, 1, 2, pub);
      const day7 = this.returnCount(cohortStart, 7, 8, pub);
      const day30 = this.returnCount(cohortStart, 30, 31, pub);
      out.push({ cohortDay, size, day1, day7, day30 });
    }
    return out;
  }

  private returnCount(cohortStart: number, dayFrom: number, dayTo: number, pub: string): number {
    const from = cohortStart + dayFrom * 86_400_000;
    const to = cohortStart + dayTo * 86_400_000;
    return Number(this.get(
      `SELECT COUNT(DISTINCT visitor_id) AS c FROM analytics_events
       WHERE visitor_id IS NOT NULL AND name = 'visit' AND event_time >= ? AND event_time < ?${pub}`,
      from, to,
    )?.c ?? 0);
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

function dayUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}
