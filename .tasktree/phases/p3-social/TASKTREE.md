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
│   ├── [I] FEAT-301.1 Rooms, capacity, ping and reconnect {owner:justin-cursor}
│   ├── [Q] FEAT-301.2 Quantized binary poses {owner:justin-cursor}
│   ├── [Q] FEAT-301.3 Movement plausibility checks {owner:justin-cursor}
│   ├── [I] FEAT-301.4 Interpolation and interest management {owner:justin-cursor}
│   ├── [I] FEAT-301.5 Avatar pooling and name labels {owner:justin-cursor}
│   └── [I] FEAT-301.6 Online tab, hide players and title count {owner:justin-cursor}
├── [ ] FEAT-302 Chat -> ../../details/p3-social/chat.md
│   ├── [ ] FEAT-302.1 Nearby bubbles
│   ├── [ ] FEAT-302.2 Campus chat with limits and dedupe
│   ├── [ ] FEAT-302.3 Profanity, spam and link controls
│   └── [ ] FEAT-302.4 Touch chat input
├── [ ] FEAT-303 Location notes -> ../../details/p3-social/notes.md
│   ├── [ ] FEAT-303.1 Notes API with coordinates and location ID
│   ├── [ ] FEAT-303.2 World rendering of nearby notes
│   ├── [ ] FEAT-303.3 Rate, count and duplicate limits
│   └── [ ] FEAT-303.4 Report queue and expiry
├── [I] SEC-303 Safety and moderation tools -> ../../details/p3-social/safety-tools.md {owner:brik}
│   ├── [Q] SEC-303.1 Block, report and mute
│   ├── [Q] SEC-303.2 Moderation console with reason codes
│   └── [Q] SEC-303.3 Audit log and retention jobs
├── [ ] FEAT-304 Online leaderboard (Regular) -> ../../details/p3-social/leaderboard.md
│   ├── [ ] FEAT-304.1 Leaderboard API and storage
│   ├── [ ] FEAT-304.2 Server run validation
│   └── [ ] FEAT-304.3 Names, ranking and UI
├── [ ] FEAT-305 Tag (Regular) -> ../../details/p3-social/tag.md
│   ├── [ ] FEAT-305.1 Invite, range and timeout
│   ├── [ ] FEAT-305.2 Server state: 8 players, countdown, rounds, immunity
│   └── [ ] FEAT-305.3 Markers, leave, scoring and results
└── [ ] TEST-301 Load, abuse testing and gate -> ../../details/p3-social/gate-p3.md
    ├── [ ] TEST-301.1 Network fault and load tests
    └── [ ] TEST-301.2 Abuse and security tests
