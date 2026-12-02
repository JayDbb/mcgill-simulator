/** Validate and normalize a client analytics batch (FEAT-308). Never stores IP. */
import { ANALYTICS_EVENT_SET, ANALYTICS_SCHEMA_VERSION } from "../../src/analytics/types.ts";
import type { StoredAnalyticsEvent } from "./types.ts";

const MAX_EVENTS = 50;
const MAX_PROPS = 24;
const MAX_PROP_LEN = 120;

export class CollectError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export interface CollectResult {
  events: StoredAnalyticsEvent[];
  areaSamples: Array<{ day: string; areaX: number; areaZ: number; mode: string }>;
  visitorTouches: Array<{ visitorId: string; at: number; newSession: boolean }>;
}

/** Country / region from CDN headers only — never from a raw IP. */
export function coarseGeo(headers: NodeJS.Dict<string | string[] | undefined>): {
  country: string | null;
  region: string | null;
} {
  const countryHeader = headers["cf-ipcountry"] ?? headers["x-vercel-ip-country"];
  const regionHeader = headers["cf-region"] ?? headers["x-vercel-ip-country-region"];
  const country = single(countryHeader);
  const region = single(regionHeader);
  return {
    country: country && /^[A-Z]{2}$/i.test(country) && country.toUpperCase() !== "XX"
      ? country.toUpperCase()
      : null,
    region: region && region.length <= 32 ? region.slice(0, 32) : null,
  };
}

function single(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parseCollectBody(
  body: unknown,
  receivedAt: number,
  geo: { country: string | null; region: string | null },
): CollectResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new CollectError(400, "invalid-body");
  }
  const record = body as Record<string, unknown>;
  const traffic = typeof record.traffic === "string" ? record.traffic : "public";
  const includeDefault = traffic === "public";
  if (!Array.isArray(record.events)) throw new CollectError(400, "invalid-body");
  if (record.events.length === 0 || record.events.length > MAX_EVENTS) {
    throw new CollectError(400, "invalid-batch");
  }

  const events: StoredAnalyticsEvent[] = [];
  const areaSamples: CollectResult["areaSamples"] = [];
  const visitorTouches: CollectResult["visitorTouches"] = [];
  const seenSessions = new Set<string>();

  for (const raw of record.events) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const e = raw as Record<string, unknown>;
    const name = typeof e.name === "string" ? e.name : "";
    if (!ANALYTICS_EVENT_SET.has(name)) continue;
    const schemaVersion = Number(e.schemaVersion ?? e.schema_version);
    if (schemaVersion !== ANALYTICS_SCHEMA_VERSION) continue;
    const sessionId = typeof e.sessionId === "string" ? e.sessionId : typeof e.session_id === "string" ? e.session_id : "";
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(sessionId)) continue;
    const time = Number(e.time);
    if (!Number.isFinite(time) || time < receivedAt - 86_400_000 * 2 || time > receivedAt + 300_000) continue;
    const appVersion = typeof e.appVersion === "string"
      ? e.appVersion.slice(0, 32)
      : typeof e.app_version === "string" ? e.app_version.slice(0, 32) : "0";
    const category = typeof e.category === "string" ? e.category.slice(0, 32) : "technical";
    let visitorId: string | null = null;
    const vid = typeof e.visitorId === "string" ? e.visitorId : typeof e.visitor_id === "string" ? e.visitor_id : "";
    if (vid && /^[A-Za-z0-9_-]{16,64}$/.test(vid)) visitorId = vid;
    const propsIn = e.props && typeof e.props === "object" && !Array.isArray(e.props)
      ? e.props as Record<string, unknown>
      : {};
    const props = sanitizeProps(propsIn);
    const includeInPublic = e.includeInPublic === false || e.include_in_public === false
      ? false
      : includeDefault;

    events.push({
      receivedAt,
      eventTime: Math.round(time),
      name,
      schemaVersion,
      sessionId,
      visitorId,
      appVersion,
      category,
      propsJson: JSON.stringify(props),
      includeInPublic,
      country: geo.country,
      region: geo.region,
    });

    if (name === "campus_sample" && includeInPublic) {
      const areaX = Number(props.area_x);
      const areaZ = Number(props.area_z);
      const mode = props.mode === "bike" ? "bike" : props.mode === "discover" ? "discover" : props.mode === "gather" ? "gather" : "foot";
      if (Number.isInteger(areaX) && Number.isInteger(areaZ)) {
        areaSamples.push({
          day: new Date(time).toISOString().slice(0, 10),
          areaX,
          areaZ,
          mode,
        });
      }
    }

    if (visitorId && name === "visit" && !seenSessions.has(sessionId)) {
      seenSessions.add(sessionId);
      visitorTouches.push({ visitorId, at: Math.round(time), newSession: true });
    }
  }

  if (events.length === 0) throw new CollectError(400, "empty-batch");
  return { events, areaSamples, visitorTouches };
}

function sanitizeProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  let n = 0;
  for (const [key, value] of Object.entries(props)) {
    if (n >= MAX_PROPS) break;
    if (!/^[a-z][a-z0-9_]*$/.test(key)) continue;
    if (value === null || value === undefined) continue;
    const t = typeof value;
    if (t === "string") {
      const s = value as string;
      if (s.length === 0 || s.length > MAX_PROP_LEN) continue;
      out[key] = s;
      n += 1;
    } else if (t === "number" && Number.isFinite(value as number)) {
      out[key] = value;
      n += 1;
    } else if (t === "boolean") {
      out[key] = value;
      n += 1;
    }
  }
  return out;
}
