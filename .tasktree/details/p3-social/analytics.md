# FEAT-308 Player analytics, event tracking and admin dashboard

Status: [Q]  # {owner:justin-cursor}
Updated: 2026-12-02
Tasktree path: phases/p3-social/TASKTREE.md

Owner: Justin's lane. The owner assigned the whole job to this seat, including `src/main.ts` and `src/ui/`. Brik does not take it. Do not deploy. Do not create a Railway database, a paid account, or a second analytics host. Do not put a secret in the repo.

Evidence (2026-12-02): unit tests for schema/batcher/idle/403 pass; `tools/analytics-verify.ts` browser pass ok (visit→enter→walk→mod overview→opt-out→collector 503 still playable). No deploy, no commit unless asked.

## Goal

Give the owner a true picture of who visits, who actually plays, what they do on campus, whether they come back, and what breaks. Build one analytics path the rest of the game can call. Do not add a pile of one-off scripts.

The walking campus must stay playable when this collector is down, when the player refuses analytics, and when the server is off.

## Decide first (FEAT-308.1) — decided 2026-12-02

**Choice: existing Node server + its database. No hosted analytics product.**

Inspected: `server/storage` (SQLite local/CI, Postgres when `DATABASE_URL` is set), `server/api.ts` (Bearer sessions, moderator → 403), `server/gateway.ts` (concurrent peers), `server/env.example`, Railway attach notes. Funnels, retention, and custom gameplay events are ordinary SQL. A second host (PostHog / Umami / Plausible) would add account cost and a vendor SDK the brief forbids inside gameplay files. Cost of staying here: a few tables and two HTTP routes; no new subscription. Do not sign up for one.

Env vars (names only; empty in `server/env.example`):

| Name | Role |
|---|---|
| `SERVER_ANALYTICS_ENABLED` | Exact `"true"` accepts `/api/analytics/collect`. Off/empty → 503; campus still plays. |
| `DATABASE_URL` | Existing. Postgres when set; else SQLite at `SERVER_DB_PATH`. |
| `SERVER_DB_PATH` | Existing SQLite path for local/CI. |
| `SERVER_SECRET` | Existing. Moderator sessions for `/api/mod/analytics`. |

Docs: `docs/analytics.md`.

## Hard rules

- Track only features that exist. Do not invent a mode, a building interior, or a share-complete event the game cannot verify.
- One call site: `analytics.track(name, props)`. No vendor SDK inside gameplay files.
- Names are `snake_case`. Each event has an id, a schema version, a time, a session id, an app version, a category, and only the properties that event needs. An anonymous visitor id is sent only when the player allowed it.
- Batch events. Send them off the frame. Retry a bounded number of times. Drop the batch if the collector is down. Never send one request per frame, per step, or per key.
- Sample a position every 15–30 seconds of active play, on a coarse grid. Store area totals. Do not keep one person's path.
- Country and a coarse region are enough. Do not store a raw IP. Do not use GPS. Do not fingerprint the browser.
- Do not store chat text, note text, passwords, clipboard contents, or raw keystrokes. A chat event counts that a message was sent.
- Refusing analytics does not block the campus. Say what a browser id can and cannot prove. Do not claim Law 25 or GDPR compliance; `SEC-301.3` is still open. Note what was reviewed.
- Development, smoke, unit tests, bots, and moderator sessions must not inflate the public counts. The dashboard shows zeros when there is no data. Do not seed fake production numbers.
- Concurrent players come from the gateway when it is up. Client events are incomplete by nature; say so on the metric.
- A stranger gets 403 on the dashboard and on the aggregate API. Use the existing moderator role. Authorize on the server.

## Session and funnel

A session has arrival, main menu, play start, play end, and session end. Split website time, active play, menu time, idle time, and time with the tab hidden. A connected socket is not play. Use visibility, input, and a heartbeat. Survive refresh, a closed tab, and a dropped network without double-counting.

Funnel, in order. Report the rate and the drop between steps:

1. Visit.
2. Load started.
3. Load finished.
4. Main menu.
5. Enter Campus.
6. World entered.
7. First real action.
8. First landmark discovered.
9. Five minutes of active play.
10. A later session.

A long load, an error, and a quit are separate facts. Do not write a cause you did not measure.

## What to count

Audience, when allowed: visits, unique browsers, new and returning, sessions, daily weekly and monthly visitors and players, concurrent and peak concurrent, country, coarse region, browser language, chosen language, timezone, referrer, direct versus referred, search, social, UTM, landing, exit, and the time of the visit.

Device, without a fingerprint: desktop mobile or tablet, OS, browser and version, screen, viewport, device pixel ratio, WebGL yes or no, a coarse graphics note, chosen quality, average FPS, low-FPS moments, time to load, time until the world is playable, failed assets, JS errors, WebGL errors, multiplayer connect failures, and unexpected disconnects.

Events, only where the feature exists:

- Explore: play started, spawn, area entered, landmark visited and discovered, building entered, map opened, search, a navigation target, navigation finished, fast travel.
- Move: bike called, mounted, dismounted, time walking, time cycling, approximate distance, camera change, first person, third person.
- Passport: opened, stamp, milestone, detail viewed, completion percent, completed.
- Character: customizer opened, appearance changed, outfit chosen, saved.
- People: multiplayer connected and failed, chat opened, message sent (no text), note created (no text), tag asked and accepted, time in a room, an interaction started.
- Modes: Campus Dash start and finish, a speedrun start finish and abandon, snowball, sled, emote, and any other live mechanic.
- Settings: opened, season, weather, time of day, language, quality, HUD, audio.
- Photo: photo mode, capture, download, share started, share finished only if the game can see that it finished.

Campus totals: busiest and quietest areas, buildings, landmarks, spawns, common routes, time in an area, where sessions end, and where FPS drops. The dashboard heatmap uses those totals: foot traffic, bike traffic, gatherings, and discoveries.

Retention, only with consent: first visit, return visit, return player, sessions per browser, gap between sessions, day 1, day 7, day 30, week, month, repeat play, and the same cuts by source, device, and first-session length. Cohorts when the table is large enough. Do not match a person across devices.

## Dashboard

A private page, `/admin/analytics`, for moderators. Montréal Collegiate: charcoal, parchment, burgundy, a little brass, Inter for figures, serif for section titles. Charts earn their place: lines over time, bars for country browser and feature, a funnel, a country map, the campus heatmap, a cohort table.

Overview: visitors, unique visitors, players, online now, peak online, average active play, visit-to-play rate, percent who return, landmarks discovered, average load, average FPS.

Audience, engagement, campus, technical, and live sections as named above. Live numbers are marked live. Historical numbers are marked historical.

Filters: today, yesterday, 7, 30, 90 days, all, a custom range, country, device, browser, source, version, new versus returning. Compare the previous range of the same length. CSV of the aggregates. Loading, empty, and error states, plus a one-line definition on each headline number.

## Done when

- FEAT-308.1 through .10 are implemented, not mocked.
- A played session writes real events. Idle and a hidden tab are not counted as play.
- The funnel and the device and country reports read those events.
- Filters change the figures. An empty range shows zero.
- A signed-out request and a non-moderator get 403.
- Opting out stops new collection and the campus still loads.
- Stopping the collector does not stop play, and the frame rate is not spent on analytics.
- Docs name the architecture, every event, how each headline is computed, the schema, the empty env vars, how a moderator opens the page, what is not collected, and what a new feature must call.

## Verification

- Unit tests for the schema, the batcher, idle versus play, and the 403.
- One browser pass: load, enter, do one real action, see the event in the moderator view, then opt out and see no further event.
- `npm run check` for the files you touch. Do not claim a performance number you did not measure.
