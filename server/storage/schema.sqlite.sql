-- Embedded schema used by SqliteStorage. Keep tables and columns equal to schema.postgres.sql.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  public_id TEXT NOT NULL UNIQUE,
  email_hash TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'moderator')),
  mcgill_eligibility TEXT NOT NULL CHECK (mcgill_eligibility IN ('unverified', 'verified')),
  presence_opt_in INTEGER NOT NULL DEFAULT 0 CHECK (presence_opt_in IN (0, 1)),
  policy_version TEXT NOT NULL,
  age_attested_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  mcgill_eligibility TEXT NOT NULL CHECK (mcgill_eligibility IN ('unverified', 'verified')),
  policy_version TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
-- FEAT-309: a device credential (WebAuthn credential id and public key) mapped to one guest id. No personal data.
CREATE TABLE IF NOT EXISTS devices (
  credential_id TEXT PRIMARY KEY,
  public_key TEXT NOT NULL,
  guest_id TEXT NOT NULL,
  sign_count INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS bans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email_hash TEXT NOT NULL,
  user_public_id TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  lifted_at INTEGER
);
CREATE INDEX IF NOT EXISTS bans_email ON bans (email_hash);
CREATE TABLE IF NOT EXISTS blocks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, target_id)
);
CREATE TABLE IF NOT EXISTS mutes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, target_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_public_id TEXT,
  target_public_id TEXT NOT NULL,
  target_name TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  detail TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'actioned', 'dismissed')),
  created_at INTEGER NOT NULL,
  closed_at INTEGER
);
CREATE TABLE IF NOT EXISTS audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_public_id TEXT,
  reason_code TEXT,
  report_id INTEGER,
  note TEXT NOT NULL
);
-- Guards against application mistakes. It does not stop anyone who can write the file.
CREATE TRIGGER IF NOT EXISTS audit_events_no_update BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit events cannot be changed');
END;

-- FEAT-308 analytics (public counts exclude traffic != public via include_in_public).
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
