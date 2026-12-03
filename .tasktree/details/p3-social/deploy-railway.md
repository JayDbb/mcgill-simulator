# INF-306 Ready for a public host

Status: [Q]  # {owner:justin-cursor}
Updated: 2026-12-02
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

Social stays off unless `SERVER_SOCIAL_ENABLED=true`. Sign-in still prints links in the terminal until a real mailer exists. Do not add a mailer.

The owner deployed the repository on Railway on 2026-12-02 and the walking campus is up. Other players do not appear. That deploy did not add Postgres or turn the social server on, and the code still refuses a public address: the server accepts a loopback `SERVER_HOST` only, and the page accepts only `localhost`. The owner now wants people on that site to see each other.

Public presence is guest poses on the same origin. An account is not required to see players or be seen. Chat stays limited to `@mcgill.ca` and `@mail.mcgill.ca`, and those accounts cannot be created on the public site until a mailer exists. Do not send email. Do not deploy. Do not create the Railway database. Do not put a connection string or a secret in the repo or the chat.

## Public presence (owner, 2026-12-02)

`INF-306.7` to `.9`. The local server stays loopback-only when the public flag is unset.

- A new flag, `SERVER_PUBLIC_HOST=true`, is the only way the process listens on `0.0.0.0`. It also requires `SERVER_SOCIAL_ENABLED=true`, a `SERVER_SECRET` of at least 32 characters, a `DATABASE_URL`, and an `https` `SERVER_PUBLIC_URL`. The listen port is Railway's `PORT` when `SERVER_PORT` is empty.
- Without that flag, today's loopback refusal stays. A public flag with any of those missing refuses to boot.
- The hosted page connects to its own origin (`/api/mp/ws`) and joins as a guest. It does not ask for a server URL and it does not accept an arbitrary one. A page on localhost keeps the current loopback field.
- Hide-me still applies to accounts. Guests who load the hosted page are visible.
- Magic-link sign-in on a public host returns a clear refusal. The log-only mailer must not become a way to register on the public site.

## How a person attaches Railway Postgres later

1. Create a Railway project and add a **Postgres** plugin (`OPS-900.9`). Do not paste the connection string into the repo.
2. Add a **web service** from this repository and connect it to `main`. `railway.toml` is what that autodeploy builds and starts: `npm run build`, then `npm run start` (serves `dist/` and the API on Railway's port). `.github/workflows/ci.yml` already runs on every push to `main`; turn on **Wait for CI** in the service settings so a red check is not deployed. Do not put tokens or a connection string in the repo.
3. Set variables on the service (names only; leave secrets in Railway). Leave `SERVER_PORT` empty so the process uses Railway's `PORT`:
   - `SERVER_PUBLIC_HOST=`
   - `SERVER_SOCIAL_ENABLED=`
   - `SERVER_SECRET=`
   - `DATABASE_URL=`
   - `SERVER_PUBLIC_URL=`
   - `SERVER_STATIC_ROOT=dist`
   - `SERVER_PORT=`
   - `SERVER_ALLOWED_ORIGINS=` (optional; defaults to `SERVER_PUBLIC_URL`)
   - `SERVER_METRICS_TOKEN=` (optional)
   - `SERVER_ADMIN_TOKEN=` (optional; Bearer for `/admin` analytics)
4. For the owner's live site after this code is on `main`: set `SERVER_PUBLIC_HOST=true`, `SERVER_SOCIAL_ENABLED=true`, a generated `SERVER_SECRET`, Railway's `DATABASE_URL`, the site's `https` `SERVER_PUBLIC_URL`, and `SERVER_STATIC_ROOT=dist`. Leave `SERVER_PORT` empty.
5. On boot the process applies `schema.postgres.sql` when `DATABASE_URL` is set. SQLite paths stay for local and CI when `DATABASE_URL` is empty.
6. Confirm offline play still works with the server stopped.

## Done when

- A Postgres storage adapter implements the same storage interface as SQLite and reads `DATABASE_URL`. No password is committed.
- Boot applies `schema.postgres.sql` on Postgres and leaves the SQLite path unchanged.
- A start command serves the built site and the server on one port. A checked-in env example lists the variable names and leaves the values empty.
- Docs say how a person will attach Railway Postgres later. They do not contain a connection string.
- Offline play is unchanged with the server stopped.
- `SERVER_PUBLIC_HOST=true` is the only public listen path; missing requirements refuse boot (`INF-306.7`).
- A non-localhost page joins its own origin as a guest; localhost keeps the loopback field (`INF-306.8`).
- Env example and attach notes list the Railway variables with empty values (`INF-306.9`). No deploy and no secrets in git.

## Reverse

Stay on SQLite and do not add a host. The adapter can remain unused. Supabase can be reconsidered only if the server stops owning auth and the WebSocket protocol.

## Verification

- Adapter + boot path + empty `server/env.example` + attach notes above. No Railway project created; no deploy.
- `tests/server-host-ready.test.ts`; existing `tests/server-*.test.ts` still use SQLite.
- Social remains off by default; loopback refusal unchanged.
