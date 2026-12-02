/** FEAT-308 event names and envelope. Snake_case only; track only features that exist. */

export const ANALYTICS_SCHEMA_VERSION = 1 as const;

export type AnalyticsCategory =
  | "session"
  | "funnel"
  | "audience"
  | "device"
  | "explore"
  | "move"
  | "passport"
  | "character"
  | "people"
  | "modes"
  | "settings"
  | "photo"
  | "technical"
  | "campus";

/** Events the game may emit. Unknown names are dropped by the collector. */
export const ANALYTICS_EVENTS = [
  // Session / funnel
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
  "play_started",
  "play_ended",
  "session_ended",
  "idle_started",
  "idle_ended",
  "tab_hidden",
  "tab_visible",
  // Audience / device (sent once per session when known)
  "audience_context",
  "device_context",
  // Explore
  "spawn_chosen",
  "area_entered",
  "landmark_visited",
  "landmark_discovered",
  "map_opened",
  "navigation_target",
  "navigation_finished",
  "fast_travel",
  // Move
  "bike_called",
  "bike_mounted",
  "bike_dismounted",
  "camera_changed",
  "camera_first_person",
  "camera_third_person",
  // Passport
  "passport_opened",
  "passport_stamp",
  "passport_milestone",
  "passport_detail_viewed",
  // Character
  "character_customizer_opened",
  "character_appearance_changed",
  // People
  "multiplayer_connected",
  "multiplayer_connect_failed",
  "multiplayer_disconnected",
  "chat_opened",
  "chat_message_sent",
  "note_created",
  // Modes
  "campus_dash_started",
  "campus_dash_finished",
  "campus_dash_abandoned",
  "snowball_thrown",
  "sled_started",
  "sled_ended",
  "emote_played",
  // Settings
  "settings_opened",
  "settings_season_changed",
  "settings_weather_changed",
  "settings_time_changed",
  "settings_language_changed",
  "settings_quality_changed",
  "settings_hud_changed",
  "settings_audio_changed",
  // Photo
  "photo_mode_entered",
  "photo_captured",
  // Technical
  "js_error",
  "webgl_error",
  "asset_failed",
  "low_fps",
  // Campus samples (aggregated server-side; client sends coarse cells)
  "campus_sample",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export const ANALYTICS_EVENT_SET: ReadonlySet<string> = new Set(ANALYTICS_EVENTS);

export interface AnalyticsEventEnvelope {
  id: string;
  name: AnalyticsEventName | string;
  schemaVersion: number;
  time: number;
  sessionId: string;
  appVersion: string;
  category: AnalyticsCategory | string;
  /** Present only when the player allowed a persistent anonymous id. */
  visitorId?: string;
  props: Record<string, unknown>;
}

export type AnalyticsConsent = "unset" | "allowed" | "denied";

export type AnalyticsTraffic = "public" | "dev" | "test" | "bot" | "moderator";
