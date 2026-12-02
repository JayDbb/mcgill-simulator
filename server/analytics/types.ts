/** Server-side analytics rows and dashboard filters (FEAT-308). */

export interface StoredAnalyticsEvent {
  receivedAt: number;
  eventTime: number;
  name: string;
  schemaVersion: number;
  sessionId: string;
  visitorId: string | null;
  appVersion: string;
  category: string;
  propsJson: string;
  includeInPublic: boolean;
  country: string | null;
  region: string | null;
}

export interface AnalyticsFilter {
  fromMs: number;
  toMs: number;
  country?: string;
  /** When true (default for dashboard), only include_in_public = 1. */
  publicOnly?: boolean;
}

export interface AnalyticsOverview {
  visitors: number;
  uniqueVisitors: number;
  players: number;
  onlineNow: number;
  peakOnline: number;
  averageActivePlayMs: number;
  visitToPlayRate: number;
  percentReturn: number;
  landmarksDiscovered: number;
  averageLoadMs: number;
  averageFps: number | null;
  definitions: Record<string, string>;
}

export interface FunnelStep {
  step: number;
  name: string;
  count: number;
  rateFromFirst: number;
  dropFromPrevious: number;
}

export interface BreakdownRow {
  key: string;
  count: number;
}

export interface AreaTotalRow {
  areaX: number;
  areaZ: number;
  mode: string;
  count: number;
}

export interface RetentionRow {
  cohortDay: string;
  size: number;
  day1: number;
  day7: number;
  day30: number;
}

export interface AnalyticsStore {
  insertBatch(events: StoredAnalyticsEvent[]): Promise<number>;
  bumpAreas(
    samples: Array<{ day: string; areaX: number; areaZ: number; mode: string }>,
  ): Promise<void>;
  touchVisitor(visitorId: string, at: number, newSession: boolean): Promise<void>;
  overview(filter: AnalyticsFilter, onlineNow: number, peakOnline: number): Promise<AnalyticsOverview>;
  funnel(filter: AnalyticsFilter): Promise<FunnelStep[]>;
  breakdown(filter: AnalyticsFilter, dimension: "country" | "name" | "app_version"): Promise<BreakdownRow[]>;
  areas(filter: AnalyticsFilter): Promise<AreaTotalRow[]>;
  retention(filter: AnalyticsFilter): Promise<RetentionRow[]>;
  close(): Promise<void>;
}
