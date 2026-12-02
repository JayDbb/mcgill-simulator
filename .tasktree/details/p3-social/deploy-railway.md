# INF-306 Ready for a public host

Status: [Q]  # {owner:justin-cursor}
Updated: 2026-12-01
Tasktree path: phases/p3-social/TASKTREE.md
Spec: SPEC.md §8, §13

Owner: Justin's lane (`JUSTIN.md`). Brik is informed and does not take this task.

## Goal

Make the existing social server deployable on Railway without turning it on for the public. Walking the campus stays a static site and keeps working when the server is down.

## Decision

Use **Railway Postgres**, not Supabase.

The Node process already owns accounts, sessions, notes, leaderboards, and the WebSocket gateway (`server/`). Supabase Auth and Supabase Realtime would be a second login system and a second live channel. Player positions stay in memory on that gateway. They are not rows.

Railway Postgres is ordinary Postgres on the same private network as the one Node service. `server/storage/schema.postgres.sql` is already that schema. SQLite stays the database for this machine and for CI.

Supabase would only be acting as hosted Postgres, on another network, with a client SDK this server does not use.

One Railway web service serves `dist/` and the API on the same origin, so the WebSocket is `wss://<the site>/api/mp/ws`. Redis waits until more than one process shares a room.

The $5 Railway credit is the owner's intended budget. An always-on app plus a database can use more than that credit in a month. The plan does not assume the credit covers both.

Creating the Railway project, the database, and the secrets is `OPS-900.9`. Agents do not open the account, spend money, or deploy. `OPS-900.4` is still the act of publishing.

Social stays off unless `SERVER_SOCIAL_ENABLED=true`. The loopback refusal in `server/config.ts` stays until a person completes the launch decisions (`SEC-001`, `TEST-101.5`, `TEST-301.3`, `SEC-301.2`) and `OPS-900.4`. Sign-in still prints links in the terminal until a real mailer exists. Do not add one as part of this task.

## How a person attaches Railway Postgres later

1. Create a Railway project and add a **Postgres** plugin (`OPS-900.9`). Do not paste the connection string into the repo.
2. Add a **web service** from this repository. Build: `npm ci && npm run build`. Start: `node server/main.ts` (or `npm run server:start`).
3. Set variables on the service (names only; leave secrets in Railway):
   - `DATABASE_URL` — Railway's Postgres URL (private network preferred)
   - `SERVER_HOST` — keep loopback refusal until launch; do not enable social on a public host yet
   - `SERVER_PORT` — Railway's `$PORT` mapping as required by the platform
   - `SERVER_STATIC_ROOT=dist`
   - `SERVER_PUBLIC_URL` / `SERVER_ALLOWED_ORIGINS` — the public site origin once known
   - `SERVER_SOCIAL_ENABLED=false` until launch decisions
   - `SERVER_SECRET` / `SERVER_METRICS_TOKEN` — generate offline; never commit
4. On boot the process applies `schema.postgres.sql` when `DATABASE_URL` is set. SQLite paths stay for local and CI when `DATABASE_URL` is empty.
5. Confirm offline play still works with the server stopped.

## Done when

- A Postgres storage adapter implements the same storage interface as SQLite and reads `DATABASE_URL`. No password is committed.
- Boot applies `schema.postgres.sql` on Postgres and leaves the SQLite path unchanged.
- A start command serves the built site and the server on one port. A checked-in env example lists the variable names and leaves the values empty.
- Docs say how a person will attach Railway Postgres later. They do not contain a connection string.
- Offline play is unchanged with the server stopped.

## Reverse

Stay on SQLite and do not add a host. The adapter can remain unused. Supabase can be reconsidered only if the server stops owning auth and the WebSocket protocol.

## Verification

- Adapter + boot path + empty `server/env.example` + attach notes above. No Railway project created; no deploy.
- `tests/server-host-ready.test.ts`; existing `tests/server-*.test.ts` still use SQLite.
- Social remains off by default; loopback refusal unchanged.
