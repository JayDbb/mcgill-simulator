# Player analytics (FEAT-308)

Architecture for anonymous campus analytics on the existing Node server. No PostHog, Umami, Plausible, or other hosted product.

## Choice

Events and aggregates live in the same database as social features: **Postgres** when `DATABASE_URL` is set, otherwise **SQLite** (`SERVER_DB_PATH`). The collector is off unless `SERVER_ANALYTICS_ENABLED=true`. Turning it off (or stopping the server) never blocks offline play.

Env names (values stay empty in `server/env.example`):

- `SERVER_ANALYTICS_ENABLED`
- `DATABASE_URL`
- `SERVER_DB_PATH`
- `SERVER_ADMIN_TOKEN` (Bearer for `/admin`; ≥32 chars, letters/digits/_/-)
- `SERVER_SECRET` (only if using moderator sessions instead of the admin token)

## Client call site

```ts
import { analytics } from "./analytics/index.ts";
analytics.track("map_opened", {});
```

One module (`src/analytics/`) owns consent, session lifecycle, idle vs play, batching, and coarse campus samples. Gameplay files must not import a vendor SDK.

## Event envelope

Each event: `id`, `schemaVersion` (1), `time`, `sessionId`, `appVersion`, `category`, optional `visitorId` (only when consent is `allowed`), and `props` (snake_case keys, short strings / numbers / booleans only).

Names are listed in `src/analytics/types.ts` (`ANALYTICS_EVENTS`). Unknown names are dropped by the collector.

### Funnel (ten steps)

1. `visit`
2. `load_started`
3. `load_finished`
4. `main_menu`
5. `enter_campus`
6. `world_entered`
7. `first_real_action`
8. `first_landmark_discovered`
9. `five_minutes_active_play`
10. `later_session`

### Session

`play_started`, `play_ended`, `session_ended`, `idle_started`, `idle_ended`, `tab_hidden`, `tab_visible`

### Audience / device

`audience_context`, `device_context`

### Explore / move / modes / people / settings / photo / technical / campus

See `ANALYTICS_EVENTS` in `src/analytics/types.ts`. Examples wired where the feature exists: `map_opened`, `bike_mounted`, `passport_stamp`, `chat_message_sent` (no text), `note_created` (no text), `campus_dash_started`, `snowball_thrown`, `emote_played`, `photo_captured`, `campus_sample` (coarse cell only).

## Session lifecycle

`visit` → load → `main_menu` → `enter_campus` / `play_started` / `world_entered` → `first_real_action` → … → `play_ended` / `session_ended`.

`ActivityMonitor` splits **active play**, **idle**, and **hidden tab**. A connected multiplayer socket alone is not play. Campus samples run only while `analytics.isActivePlay()` is true.

## Consent and opt-out

Settings → Display → “Share anonymous play analytics”. Unchecking sets consent to `denied`, clears the visitor id, and stops the batcher. The campus still loads. No Law 25 / GDPR compliance claim (`SEC-301.3` remains open).

## What is not collected

Chat text, note text, passwords, raw keystrokes, clipboard, raw IP, GPS, browser fingerprints, or one player’s path. Country/region only from CDN headers when present (`CF-IPCountry`). Coarse campus cells are area totals.

## Traffic filters

Dev, smoke (`?smoke=1` / `?analytics=0`), bots, and pose/review traffic are marked non-public and do not inflate dashboard totals. Headless / Playwright UAs are `bot`. Verification can force `window.__ANALYTICS_TRAFFIC__ = "public"`.

## HTTP

- `POST /api/analytics/collect` — anonymous batches (202). 503 when analytics is off.
- `GET /api/mod/analytics` — `Authorization: Bearer` must match `SERVER_ADMIN_TOKEN`, or a moderator session when social is on. 401 unauthorized, 403 non-moderator. Sections: `overview`, `funnel`, `breakdown`, `areas`, `retention`, `csv`.

## Dashboard headlines

| Metric | Computation |
|---|---|
| visitors | count of `visit` events in range (public only) |
| unique visitors | distinct consented `visitor_id` |
| players | distinct sessions with `play_started` |
| online now / peak | gateway peers (live); peak for this process |
| average active play | mean `active_play_ms` on `play_ended` |
| visit-to-play rate | players / visits |
| percent return | `later_session` / visits |
| landmarks discovered | count of `landmark_discovered` |
| average load | mean `duration_ms` on `load_finished` |
| average FPS | reserved; null until aggregated |

Empty ranges show zeros. Do not seed fake numbers.

## Dashboard

`/admin` and `/admin/analytics` (same static page). Paste `SERVER_ADMIN_TOKEN` into the form; the page stores it in `sessionStorage` for that tab only. Ban/report moderator APIs are unchanged and still need a moderator session.

To use analytics from a fresh checkout:

1. Copy `server/env.example` to `.env.server` (ignored by Git). Set `SERVER_ANALYTICS_ENABLED=true`, `SERVER_ADMIN_TOKEN` to a random value of at least 32 characters (`node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`), `SERVER_DB_PATH=server/data/social.db`, `SERVER_STATIC_ROOT=dist`, and `SERVER_PUBLIC_URL=http://127.0.0.1:8787`. Social/SMTP are not required for the admin-token path.
2. Run `npm run build`, then `node --env-file=.env.server server/main.ts`. Open `http://127.0.0.1:8787/admin`.
3. Paste the same admin token and click **Load analytics**.

Filters change the range. Empty ranges show zeros. Live peer counts are labeled live; event aggregates are historical. Never commit a real `SERVER_ADMIN_TOKEN`.

## Adding a feature event

1. Confirm the feature exists in the running game.
2. Add the snake_case name to `ANALYTICS_EVENTS` if missing.
3. Call `analytics.track(name, props)` from the feature’s own code or `main.ts`.
4. Never put message bodies or secrets in `props`.

## Checks

- Unit: `tests/analytics-schema.test.ts`, `analytics-batcher.test.ts`, `analytics-activity.test.ts`, `analytics-api.test.ts`
- Browser pass: `node --experimental-strip-types tools/analytics-verify.ts` (after `npx vite build`)
