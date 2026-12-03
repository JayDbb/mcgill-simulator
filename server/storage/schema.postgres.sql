-- PostgreSQL schema for PostgresStorage (INF-306). Applied on boot when DATABASE_URL is set.
-- Local and CI keep SQLite (schema.sqlite.sql). Keep tables and columns equal (tests/server-storage.test.ts).
-- Times are milliseconds since the Unix epoch.
CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,
  email_hash TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'moderator')),
  mcgill_eligibility TEXT NOT NULL CHECK (mcgill_eligibility IN ('unverified', 'verified')),
  presence_opt_in SMALLINT NOT NULL DEFAULT 0 CHECK (presence_opt_in IN (0, 1)),
  policy_version TEXT NOT NULL,
  age_attested_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  mcgill_eligibility TEXT NOT NULL DEFAULT 'unverified' CHECK (mcgill_eligibility IN ('unverified', 'verified')),
  policy_version TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  last_used_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);
-- FEAT-309: a device credential (WebAuthn credential id and public key) mapped to one guest id. No personal data.
CREATE TABLE IF NOT EXISTS devices (
  credential_id TEXT PRIMARY KEY,
  public_key TEXT NOT NULL,
  guest_id TEXT NOT NULL,
  sign_count BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS bans (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email_hash TEXT NOT NULL,
  user_public_id TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT,
  lifted_at BIGINT
);
CREATE INDEX IF NOT EXISTS bans_email ON bans (email_hash);
CREATE TABLE IF NOT EXISTS blocks (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, target_id)
);
CREATE TABLE IF NOT EXISTS mutes (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, target_id)
);
CREATE TABLE IF NOT EXISTS reports (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reporter_public_id TEXT,
  target_public_id TEXT NOT NULL,
  target_name TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  detail TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'actioned', 'dismissed')),
  created_at BIGINT NOT NULL,
  closed_at BIGINT
);
CREATE TABLE IF NOT EXISTS audit_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at BIGINT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_public_id TEXT,
  reason_code TEXT,
  report_id BIGINT,
  note TEXT NOT NULL
);
CREATE OR REPLACE FUNCTION audit_events_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit events cannot be changed';
END $$;
CREATE OR REPLACE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_immutable();

-- FEAT-308 analytics
CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  received_at BIGINT NOT NULL,
  event_time BIGINT NOT NULL,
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
  first_seen_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  session_count INTEGER NOT NULL DEFAULT 0
);
