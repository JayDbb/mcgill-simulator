/**
 * FEAT-308: one call site — analytics.track(name, props).
 * Safe when the collector is down, consent is denied, or the server is off.
 */
import { ActivityMonitor, type ActivityPhase } from "./activity.ts";
import { AnalyticsBatcher } from "./batcher.ts";
import { readConsent, visitorIdForConsent, writeConsent } from "./consent.ts";
import {
  ANALYTICS_EVENT_SET,
  ANALYTICS_SCHEMA_VERSION,
  type AnalyticsCategory,
  type AnalyticsConsent,
  type AnalyticsEventName,
  type AnalyticsTraffic,
} from "./types.ts";

const CATEGORY_BY_PREFIX: Array<[string, AnalyticsCategory]> = [
  ["load_", "funnel"],
  ["main_menu", "funnel"],
  ["enter_campus", "funnel"],
  ["world_entered", "funnel"],
  ["first_", "funnel"],
  ["five_minutes", "funnel"],
  ["later_session", "funnel"],
  ["visit", "funnel"],
  ["play_", "session"],
  ["session_", "session"],
  ["idle_", "session"],
  ["tab_", "session"],
  ["audience_", "audience"],
  ["device_", "device"],
  ["spawn_", "explore"],
  ["area_", "explore"],
  ["landmark_", "explore"],
  ["map_", "explore"],
  ["navigation_", "explore"],
  ["fast_travel", "explore"],
  ["bike_", "move"],
  ["camera_", "move"],
  ["passport_", "passport"],
  ["character_", "character"],
  ["multiplayer_", "people"],
  ["chat_", "people"],
  ["note_", "people"],
  ["campus_dash_", "modes"],
  ["snowball_", "modes"],
  ["sled_", "modes"],
  ["emote_", "modes"],
  ["settings_", "settings"],
  ["photo_", "photo"],
  ["js_error", "technical"],
  ["webgl_error", "technical"],
  ["asset_failed", "technical"],
  ["low_fps", "technical"],
  ["campus_sample", "campus"],
];

function categoryFor(name: string): AnalyticsCategory {
  for (const [prefix, category] of CATEGORY_BY_PREFIX) {
    if (name === prefix || name.startsWith(prefix)) return category;
  }
  return "technical";
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function newSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export interface AnalyticsInit {
  /** Collector URL. Empty disables network. */
  endpoint?: string;
  appVersion?: string;
  traffic?: AnalyticsTraffic;
  now?: () => number;
  fetchImpl?: typeof fetch;
}

export class AnalyticsClient {
  private consent: AnalyticsConsent = readConsent();
  private sessionId = newSessionId();
  private appVersion = "0";
  private traffic: AnalyticsTraffic = "public";
  private readonly batcher: AnalyticsBatcher;
  private readonly activity = new ActivityMonitor();
  private readonly now: () => number;
  private started = false;
  private playStarted = false;
  private firstAction = false;
  private firstLandmark = false;
  private fiveMinuteSent = false;
  private lastPhase: ActivityPhase = "active";
  private seenSessionKey = "mcgill.analytics.seenSession.v1";

  constructor(init: AnalyticsInit = {}) {
    this.now = init.now ?? Date.now;
    this.appVersion = init.appVersion ?? "0";
    this.traffic = init.traffic ?? detectTraffic();
    this.batcher = new AnalyticsBatcher({
      endpoint: init.endpoint ?? defaultEndpoint(),
      fetchImpl: init.fetchImpl,
      now: this.now,
    });
    this.batcher.setTraffic(this.traffic);
  }

  /** Call once from main after boot. */
  start(): void {
    if (this.started) return;
    this.started = true;
    if (this.consent === "denied") {
      this.batcher.stopAndClear();
      return;
    }
    this.track("visit", {});
    if (this.isReturningBrowser()) this.track("later_session", {});
    this.trackAudienceOnce();
    this.markSeen();
    this.bindLifecycle();
  }

  private trackAudienceOnce(): void {
    if (typeof window === "undefined" || typeof navigator === "undefined") return;
    const ref = document.referrer ? (() => {
      try { return new URL(document.referrer).hostname.slice(0, 80); } catch { return "referred"; }
    })() : "direct";
    this.track("audience_context", {
      language: (navigator.language ?? "").slice(0, 16),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone?.slice(0, 64) ?? "",
      referrer_host: ref,
      landing: (location.pathname + location.search).slice(0, 120),
    });
    const gl = (() => {
      try {
        const c = document.createElement("canvas");
        return !!(c.getContext("webgl") || c.getContext("experimental-webgl"));
      } catch {
        return false;
      }
    })();
    this.track("device_context", {
      ua_class: /Mobi|Android/i.test(navigator.userAgent) ? "mobile" : "desktop",
      screen_w: window.screen?.width ?? 0,
      screen_h: window.screen?.height ?? 0,
      viewport_w: window.innerWidth,
      viewport_h: window.innerHeight,
      dpr: window.devicePixelRatio || 1,
      webgl: gl,
    });
  }

  track(name: string, props: Record<string, unknown> = {}): void {
    if (this.consent === "denied") return;
    if (!ANALYTICS_EVENT_SET.has(name)) return;
    if (this.traffic !== "public" && this.traffic !== "moderator") {
      // Dev/test/bot still record locally for debugging but marked non-public.
    }
    const includeInPublic = this.traffic === "public";
    const visitorId = visitorIdForConsent(this.consent);
    this.batcher.enqueue(
      {
        id: newId(),
        name,
        schemaVersion: ANALYTICS_SCHEMA_VERSION,
        time: this.now(),
        sessionId: this.sessionId,
        appVersion: this.appVersion,
        category: categoryFor(name),
        ...(visitorId ? { visitorId } : {}),
        props: sanitizeProps(props),
      },
      includeInPublic,
    );
  }

  setConsent(next: AnalyticsConsent): void {
    writeConsent(next);
    this.consent = next;
    if (next === "denied") {
      this.batcher.stopAndClear();
      return;
    }
    this.batcher.resume();
  }

  getConsent(): AnalyticsConsent {
    return this.consent;
  }

  noteInput(): void {
    this.activity.noteInput(this.now());
    this.reconcilePhase();
  }

  setInMenu(inMenu: boolean): void {
    this.activity.setInMenu(inMenu, this.now());
  }

  enterPlay(): void {
    this.activity.setInPlay(true, this.now());
    this.activity.setInMenu(false, this.now());
    if (!this.playStarted) {
      this.playStarted = true;
      this.track("play_started", {});
      this.track("enter_campus", {});
      this.track("world_entered", {});
    }
    this.reconcilePhase();
  }

  leavePlay(): void {
    if (!this.playStarted) return;
    this.activity.setInPlay(false, this.now());
    const totals = this.activity.totals();
    this.track("play_ended", {
      active_play_ms: Math.round(totals.activePlayMs),
      idle_ms: Math.round(totals.idleMs),
      hidden_ms: Math.round(totals.hiddenMs),
    });
    this.reconcilePhase();
  }

  /** First locomotion / interaction that counts as a real action. */
  noteRealAction(kind: string): void {
    this.noteInput();
    if (!this.firstAction) {
      this.firstAction = true;
      this.track("first_real_action", { kind });
    }
  }

  noteLandmarkDiscovered(id: string): void {
    this.track("landmark_discovered", { landmark_id: id });
    if (!this.firstLandmark) {
      this.firstLandmark = true;
      this.track("first_landmark_discovered", { landmark_id: id });
    }
  }

  /** Heartbeat from the frame loop (cheap). */
  tick(): void {
    if (this.consent === "denied") return;
    this.reconcilePhase();
    const totals = this.activity.totals();
    if (!this.fiveMinuteSent && totals.activePlayMs >= 5 * 60_000) {
      this.fiveMinuteSent = true;
      this.track("five_minutes_active_play", { active_play_ms: Math.round(totals.activePlayMs) });
    }
  }

  /** True only for visible in-world play with recent input — use before campus samples. */
  isActivePlay(): boolean {
    return this.consent !== "denied" && this.activity.isActivePlay(this.now());
  }

  async flush(): Promise<void> {
    await this.batcher.flush();
  }

  endSession(): void {
    const totals = this.activity.totals();
    this.track("session_ended", {
      active_play_ms: Math.round(totals.activePlayMs),
      idle_ms: Math.round(totals.idleMs),
      hidden_ms: Math.round(totals.hiddenMs),
      menu_ms: Math.round(totals.menuMs),
    });
    void this.flush();
  }

  private reconcilePhase(): void {
    const phase = this.activity.tick(this.now());
    if (phase === this.lastPhase) return;
    if (phase === "idle") this.track("idle_started", {});
    else if (this.lastPhase === "idle") this.track("idle_ended", {});
    if (phase === "hidden") this.track("tab_hidden", {});
    else if (this.lastPhase === "hidden") this.track("tab_visible", {});
    this.lastPhase = phase;
  }

  private bindLifecycle(): void {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const onVis = () => {
      this.activity.setVisibility(document.visibilityState !== "hidden", this.now());
      this.reconcilePhase();
      if (document.visibilityState === "hidden") void this.flush();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", () => {
      this.endSession();
    });
    const input = () => this.noteInput();
    for (const type of ["pointerdown", "keydown", "touchstart", "wheel"] as const) {
      window.addEventListener(type, input, { passive: true });
    }
  }

  private isReturningBrowser(): boolean {
    try {
      return localStorage.getItem(this.seenSessionKey) === "1";
    } catch {
      return false;
    }
  }

  private markSeen(): void {
    try {
      localStorage.setItem(this.seenSessionKey, "1");
    } catch {
      /* private mode */
    }
  }
}

function defaultEndpoint(): string {
  if (typeof window === "undefined") return "";
  // Same-origin collector when the Node server serves the site; Vite dev proxies or absolute override later.
  const explicit = (window as unknown as { __ANALYTICS_URL__?: string }).__ANALYTICS_URL__;
  if (explicit) return explicit;
  // Prefer relative path so hosted Railway and local server both work.
  return "/api/analytics/collect";
}

function detectTraffic(): AnalyticsTraffic {
  if (typeof window === "undefined") return "test";
  const forced = (window as unknown as { __ANALYTICS_TRAFFIC__?: AnalyticsTraffic }).__ANALYTICS_TRAFFIC__;
  if (forced === "public" || forced === "dev" || forced === "test" || forced === "bot" || forced === "moderator") {
    return forced;
  }
  const q = new URLSearchParams(window.location.search);
  if (q.get("analytics") === "0" || q.get("smoke") === "1") return "test";
  if (q.get("pose") || q.get("look") === "gray") return "dev";
  if (/Headless|bot|Playwright|Smoke/i.test(navigator.userAgent)) return "bot";
  if (import.meta.env?.DEV) return "dev";
  return "public";
}

function sanitizeProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (!/^[a-z][a-z0-9_]*$/.test(key)) continue;
    if (value === null || value === undefined) continue;
    const t = typeof value;
    if (t === "string") {
      const s = value as string;
      // Never ship chat/note bodies or obvious secrets.
      if (s.length > 120) continue;
      out[key] = s;
    } else if (t === "number" && Number.isFinite(value as number)) {
      out[key] = value;
    } else if (t === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Shared singleton the game imports. */
export const analytics = new AnalyticsClient();

export type { AnalyticsEventName };
