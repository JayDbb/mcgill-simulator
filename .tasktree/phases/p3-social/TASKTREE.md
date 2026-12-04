# Phase 3: social beta

Root index: ../../TASKTREE.md
Order: see the night-run waves in ../../TASKTREE.md

p3-social/
├── [ ] SEC-301 Policy, privacy and moderation readiness -> ../../details/p3-social/policy-moderation.md
│   ├── [Q] SEC-301.1 Decide scope of social features to build locally, off by default #decision
│   ├── [Q] SEC-301.3 Quebec Law 25 obligations (added; not in spec)
│   ├── [Q] SEC-301.4 Privacy notice, terms, community policy and age rules
│   ├── [Q] SEC-301.5 Retention schedule
│   └── [Q] SEC-301.6 Decide opt-in or opt-out multiplayer #decision
├── [Q] INF-306 Public host readiness (Railway + Postgres) -> ../../details/p3-social/deploy-railway.md {owner:justin-cursor}
│   ├── [Q] INF-306.1 Record Railway Postgres, not Supabase #decision {owner:justin-cursor}
│   ├── [Q] INF-306.2 Postgres storage adapter using DATABASE_URL {owner:justin-cursor}
│   ├── [Q] INF-306.3 Apply schema.postgres.sql on boot; keep SQLite for local and CI {owner:justin-cursor}
│   ├── [Q] INF-306.4 One process serves dist/ and the WebSocket on the same origin {owner:justin-cursor}
│   ├── [Q] INF-306.5 Env example with empty values, and the Railway attach notes {owner:justin-cursor}
│   ├── [Q] INF-306.6 Launch checklist; social stays off; no live deploy {owner:justin-cursor}
│   ├── [Q] INF-306.7 Public host listens on Railway's port only when flagged {owner:justin-cursor}
│   ├── [Q] INF-306.8 Hosted page joins its own origin as a guest {owner:justin-cursor}
│   └── [Q] INF-306.9 Railway variable list for the owner; no deploy, no secrets in git {owner:justin-cursor}
├── [Q] INF-301 Server foundation -> ../../details/p3-social/server.md
│   ├── [Q] INF-301.1 Shared protocol types
│   ├── [Q] INF-301.2 HTTP API and PostgreSQL schema
│   ├── [Q] INF-301.3 WebSocket gateway
│   ├── [Q] INF-301.4 Presence and rate limits; Redis only if needed
│   ├── [Q] INF-301.5 Input validation and sanitizing
│   └── [Q] INF-301.6 Deployment config, secret handling, monitoring and backup scripts; no live deploy
├── [ ] SEC-302 Accounts and eligibility -> ../../details/p3-social/accounts.md
│   ├── [Q] SEC-302.1 Choose magic links or passkeys #decision
│   ├── [Q] SEC-302.3 Sessions, logout and account UI
│   └── [Q] SEC-302.4 Eligibility flag and bans
├── [ ] FEAT-301 Multiplayer presence -> ../../details/p3-social/multiplayer.md
│   ├── [Q] FEAT-301.1 Rooms, capacity, ping and reconnect {owner:justin-cursor}
│   ├── [Q] FEAT-301.2 Quantized binary poses {owner:justin-cursor}
│   ├── [Q] FEAT-301.3 Movement plausibility checks {owner:justin-cursor}
│   ├── [Q] FEAT-301.4 Interpolation and interest management {owner:justin-cursor}
│   ├── [Q] FEAT-301.5 Avatar pooling and name labels {owner:justin-cursor}
│   └── [Q] FEAT-301.6 Online tab, hide players and title count {owner:justin-cursor}
├── [Q] FEAT-306 McGill chat, guest presence -> ../../details/p3-social/mcgill-chat.md {owner:justin-cursor}
│   ├── [Q] FEAT-306.1 Mark @mcgill.ca and @mail.mcgill.ca eligible at sign-in {owner:justin-cursor}
│   ├── [Q] FEAT-306.2 Guest room connection that sends and receives poses {owner:justin-cursor}
│   └── [Q] FEAT-306.3 Refuse chat unless the account is McGill-eligible {owner:justin-cursor}
├── [ ] FEAT-302 Chat -> ../../details/p3-social/chat.md
│   ├── [Q] FEAT-302.1 Nearby bubbles {owner:justin-cursor}
│   ├── [Q] FEAT-302.2 Campus chat with limits and dedupe {owner:justin-cursor}
│   ├── [Q] FEAT-302.3 Profanity, spam and link controls {owner:justin-cursor}
│   └── [Q] FEAT-302.4 Touch chat input {owner:justin-cursor}
├── [ ] FEAT-303 Location notes -> ../../details/p3-social/notes.md
│   ├── [Q] FEAT-303.1 Notes API with coordinates and location ID {owner:justin-cursor}
│   ├── [Q] FEAT-303.2 World rendering of nearby notes {owner:justin-cursor}
│   ├── [Q] FEAT-303.3 Rate, count and duplicate limits {owner:justin-cursor}
│   └── [Q] FEAT-303.4 Report queue and expiry {owner:justin-cursor}
├── [I] SEC-303 Safety and moderation tools -> ../../details/p3-social/safety-tools.md {owner:brik}
│   ├── [Q] SEC-303.1 Block, report and mute
│   ├── [Q] SEC-303.2 Moderation console with reason codes
│   └── [Q] SEC-303.3 Audit log and retention jobs
├── [ ] FEAT-304 Online leaderboard (Regular) -> ../../details/p3-social/leaderboard.md
│   ├── [Q] FEAT-304.1 Leaderboard API and storage {owner:justin-cursor}
│   ├── [Q] FEAT-304.2 Server run validation {owner:justin-cursor}
│   └── [Q] FEAT-304.3 Names, ranking and UI {owner:justin-cursor}
├── [ ] FEAT-305 Tag (Regular) -> ../../details/p3-social/tag.md
│   ├── [Q] FEAT-305.1 Invite, range and timeout {owner:justin-cursor}
│   ├── [Q] FEAT-305.2 Server state: 8 players, countdown, rounds, immunity {owner:justin-cursor}
│   └── [Q] FEAT-305.3 Markers, leave, scoring and results {owner:justin-cursor}
├── [ ] TEST-301 Load, abuse testing and gate -> ../../details/p3-social/gate-p3.md
│   ├── [Q] TEST-301.1 Network fault and load tests {owner:justin-cursor}
│   └── [Q] TEST-301.2 Abuse and security tests {owner:justin-cursor}
├── [Q] FEAT-307 Online snow fight: free-for-all in a room, no invite (2026-12-03) -> ../../details/p3-social/online-snow-fight.md {owner:brik}
│   ├── [Q] FEAT-307.1 Invite, accept, refuse and timeout; no peer damage without a match (dropped: no invite, no arena) {owner:brik}
│   ├── [Q] FEAT-307.2 Several Lower Field arenas with team pads and temporary snow obstacles (dropped: no invite, no arena) {owner:brik}
│   ├── [Q] FEAT-307.3 Accept teleports both players; joiners land on an existing team (dropped: no invite, no arena) {owner:brik}
│   ├── [Q] FEAT-307.4 Arena pick and soft capacity so one lawn does not overcrowd (dropped: no invite, no arena) {owner:brik}
│   ├── [Q] FEAT-307.5 Server-authoritative throws, hits, health and respawn inside a match only {owner:brik}
│   └── [Q] FEAT-307.6 Block, mute, hide, leave-match and the mute-all-fights control {owner:brik}
├── [Q] FEAT-308 Player analytics, events and admin dashboard -> ../../details/p3-social/analytics.md {owner:justin-cursor}
│   ├── [Q] FEAT-308.1 Record where events are stored, on the existing server, and why {owner:justin-cursor}
│   ├── [Q] FEAT-308.2 Event schema, registry and batched analytics.track {owner:justin-cursor}
│   ├── [Q] FEAT-308.3 Session lifecycle: visit, menu, play, idle and hidden tab {owner:justin-cursor}
│   ├── [Q] FEAT-308.4 Audience, device and the ten-step funnel from the real UI {owner:justin-cursor}
│   ├── [Q] FEAT-308.5 Gameplay events for features that exist; no message text {owner:justin-cursor}
│   ├── [Q] FEAT-308.6 Quantized campus samples and area totals, not player paths {owner:justin-cursor}
│   ├── [Q] FEAT-308.7 Return visits, consent and opt-out that still allows play {owner:justin-cursor}
│   ├── [Q] FEAT-308.8 Moderator-only dashboard with filters and empty states {owner:justin-cursor}
│   ├── [Q] FEAT-308.9 Privacy and abuse limits; dev and test traffic kept apart {owner:justin-cursor}
│   └── [Q] FEAT-308.10 Docs and checks: events land, idle differs from play, strangers get 403 {owner:justin-cursor}
└── [Q] FEAT-309 Same-device online presence (one player per device across browsers) -> ../../details/p3-social/same-device-presence.md {owner:brik}
    ├── [Q] FEAT-309.1 Choose a privacy-safe device credential (no covert fingerprinting) #decision {owner:brik}
    ├── [Q] FEAT-309.2 Server maps the credential to one guest publicId; reconnect replaces, does not duplicate {owner:brik}
    ├── [Q] FEAT-309.3 Client presents the credential on join from any browser on that device {owner:brik}
    └── [Q] FEAT-309.4 Tests and docs: two browsers one body; private-window limit written honestly {owner:brik}
