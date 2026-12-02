/** Postgres analytics repository (DATABASE_URL / Railway). */
import pg from "pg";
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

export class PostgresAnalyticsStore implements AnalyticsStore {
  private readonly pool: pg.Pool;

  private constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  static async connect(databaseUrl: string): Promise<PostgresAnalyticsStore> {
    const pool = new pg.Pool({ connectionString: databaseUrl, max: 4 });
    await pool.query("SELECT 1");
    return new PostgresAnalyticsStore(pool);
  }

  async insertBatch(events: StoredAnalyticsEvent[]): Promise<number> {
    if (events.length === 0) return 0;
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      for (const e of events) {
        await client.query(
          `INSERT INTO analytics_events (
            received_at, event_time, name, schema_version, session_id, visitor_id,
            app_version, category, props_json, include_in_public, country, region
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            e.receivedAt, e.eventTime, e.name, e.schemaVersion, e.sessionId, e.visitorId,
            e.appVersion, e.category, e.propsJson, e.includeInPublic ? 1 : 0, e.country, e.region,
          ],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    return events.length;
  }

  async bumpAreas(
    samples: Array<{ day: string; areaX: number; areaZ: number; mode: string }>,
  ): Promise<void> {
    if (samples.length === 0) return;
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      for (const s of samples) {
        await client.query(
          `INSERT INTO analytics_area_totals (day, area_x, area_z, mode, count)
           VALUES ($1,$2,$3,$4,1)
           ON CONFLICT (day, area_x, area_z, mode) DO UPDATE SET count = analytics_area_totals.count + 1`,
          [s.day, s.areaX, s.areaZ, s.mode],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async touchVisitor(visitorId: string, at: number, newSession: boolean): Promise<void> {
    await this.pool.query(
      `INSERT INTO analytics_visitors (visitor_id, first_seen_at, last_seen_at, session_count)
       VALUES ($1,$2,$2,$3)
       ON CONFLICT (visitor_id) DO UPDATE SET
         last_seen_at = EXCLUDED.last_seen_at,
         session_count = analytics_visitors.session_count + EXCLUDED.session_count`,
      [visitorId, at, newSession ? 1 : 0],
    );
  }

  async overview(filter: AnalyticsFilter, onlineNow: number, peakOnline: number): Promise<AnalyticsOverview> {
    const pub = filter.publicOnly === false ? "" : " AND include_in_public = 1";
    const visits = Number((await this.pool.query(
      `SELECT COUNT(*)::int AS c FROM analytics_events WHERE name = 'visit' AND event_time >= $1 AND event_time < $2${pub}`,
      [filter.fromMs, filter.toMs],
    )).rows[0]?.c ?? 0);
    const uniqueVisitors = Number((await this.pool.query(
      `SELECT COUNT(DISTINCT visitor_id)::int AS c FROM analytics_events
       WHERE visitor_id IS NOT NULL AND event_time >= $1 AND event_time < $2${pub}`,
      [filter.fromMs, filter.toMs],
    )).rows[0]?.c ?? 0);
    const players = Number((await this.pool.query(
      `SELECT COUNT(DISTINCT session_id)::int AS c FROM analytics_events
       WHERE name = 'play_started' AND event_time >= $1 AND event_time < $2${pub}`,
      [filter.fromMs, filter.toMs],
    )).rows[0]?.c ?? 0);
    const playEnds = (await this.pool.query(
      `SELECT props_json FROM analytics_events
       WHERE name = 'play_ended' AND event_time >= $1 AND event_time < $2${pub}`,
      [filter.fromMs, filter.toMs],
    )).rows;
    let activeSum = 0;
    for (const row of playEnds) {
      try {
        const props = JSON.parse(String(row.props_json)) as { active_play_ms?: number };
        if (typeof props.active_play_ms === "number") activeSum += props.active_play_ms;
      } catch { /* ignore */ }
    }
    const returning = Number((await this.pool.query(
      `SELECT COUNT(*)::int AS c FROM analytics_events WHERE name = 'later_session' AND event_time >= $1 AND event_time < $2${pub}`,
      [filter.fromMs, filter.toMs],
    )).rows[0]?.c ?? 0);
    const landmarksDiscovered = Number((await this.pool.query(
      `SELECT COUNT(*)::int AS c FROM analytics_events WHERE name = 'landmark_discovered' AND event_time >= $1 AND event_time < $2${pub}`,
      [filter.fromMs, filter.toMs],
    )).rows[0]?.c ?? 0);
    const loads = (await this.pool.query(
      `SELECT props_json FROM analytics_events
       WHERE name = 'load_finished' AND event_time >= $1 AND event_time < $2${pub}`,
      [filter.fromMs, filter.toMs],
    )).rows;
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
      averageActivePlayMs: playEnds.length ? Math.round(activeSum / playEnds.length) : 0,
      visitToPlayRate: visits ? players / visits : 0,
      percentReturn: visits ? returning / visits : 0,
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
      const count = Number((await this.pool.query(
        `SELECT COUNT(DISTINCT session_id)::int AS c FROM analytics_events
         WHERE name = $1 AND event_time >= $2 AND event_time < $3${pub}`,
        [name, filter.fromMs, filter.toMs],
      )).rows[0]?.c ?? 0);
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
    const rows = (await this.pool.query(
      `SELECT COALESCE(${column}, 'unknown') AS key, COUNT(*)::int AS c FROM analytics_events
       WHERE event_time >= $1 AND event_time < $2${pub}
       GROUP BY key ORDER BY c DESC LIMIT 50`,
      [filter.fromMs, filter.toMs],
    )).rows;
    return rows.map((r) => ({ key: String(r.key), count: Number(r.c) }));
  }

  async areas(filter: AnalyticsFilter): Promise<AreaTotalRow[]> {
    const fromDay = new Date(filter.fromMs).toISOString().slice(0, 10);
    const toDay = new Date(filter.toMs).toISOString().slice(0, 10);
    const rows = (await this.pool.query(
      `SELECT area_x, area_z, mode, SUM(count)::int AS c FROM analytics_area_totals
       WHERE day >= $1 AND day <= $2
       GROUP BY area_x, area_z, mode ORDER BY c DESC LIMIT 500`,
      [fromDay, toDay],
    )).rows;
    return rows.map((r) => ({
      areaX: Number(r.area_x),
      areaZ: Number(r.area_z),
      mode: String(r.mode),
      count: Number(r.c),
    }));
  }

  async retention(filter: AnalyticsFilter): Promise<RetentionRow[]> {
    const rows = (await this.pool.query(
      `SELECT to_char(to_timestamp(first_seen_at / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS cohort_day,
              COUNT(*)::int AS size
       FROM analytics_visitors
       WHERE first_seen_at >= $1 AND first_seen_at < $2
       GROUP BY cohort_day ORDER BY cohort_day DESC LIMIT 90`,
      [filter.fromMs, filter.toMs],
    )).rows;
    const pub = filter.publicOnly === false ? "" : " AND include_in_public = 1";
    const out: RetentionRow[] = [];
    for (const row of rows) {
      const cohortDay = String(row.cohort_day);
      const size = Number(row.size);
      const cohortStart = Date.parse(`${cohortDay}T00:00:00Z`);
      if (!Number.isFinite(cohortStart)) continue;
      const day1 = await this.returnCount(cohortStart, 1, 2, pub);
      const day7 = await this.returnCount(cohortStart, 7, 8, pub);
      const day30 = await this.returnCount(cohortStart, 30, 31, pub);
      out.push({ cohortDay, size, day1, day7, day30 });
    }
    return out;
  }

  private async returnCount(cohortStart: number, dayFrom: number, dayTo: number, pub: string): Promise<number> {
    const from = cohortStart + dayFrom * 86_400_000;
    const to = cohortStart + dayTo * 86_400_000;
    return Number((await this.pool.query(
      `SELECT COUNT(DISTINCT visitor_id)::int AS c FROM analytics_events
       WHERE visitor_id IS NOT NULL AND name = 'visit' AND event_time >= $1 AND event_time < $2${pub}`,
      [from, to],
    )).rows[0]?.c ?? 0);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
