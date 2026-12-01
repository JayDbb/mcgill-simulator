# Session report: 2026-12-01, Brik's lane, night run

Orchestrator with agents in separate git worktrees. The orchestrator integrated, tested and pushed; independent subagents reviewed.

## Merged to main

- **Look (ART-103 to ART-107 done):** blue-hour sky with Mount Royal, Montreal facades, crisp ground and stairs, winter snow, about 2,000 trees and street props. Pixel look merged; ART-102.2 and .5 open.
- **Landmarks:** Arts, Roddick Gates, Redpath Museum, Leacock, libraries (FEAT-102.1-.6 are [Q]; ART-108.1-.5 done).
- **Character:** winter student replaces the capsule (ART-109.1, .2, .4 done).
- **Data:** building heights from the HRDEM surface model (default heights 622 to 22), map pipeline, Phase 0 data reports, alignment check.
- **Robustness (TEST-504 done)** with fixes for boundary clamping, climbing limits and teleport.
- **Local server foundation**, social OFF by default, never deployed (Phase 3, [Q]).
- **Decisions, licence records and spec corrections.**

Before and after screenshots: `docs/screenshots/before/` and `docs/screenshots/after/`.

## Verification

Last full local run before the landmark push: `npm run check` (399 tests), `ROBUSTNESS=full` robustness and browser smoke passed. That push turned CI red (a ray-casting test exceeded 5 s on the runner); fixed in df7ddb6 by raising two timeouts only, and CI passed. Smoke uses software rendering.

Blind recognition: 7 of 8 unnamed renders matched to 5 unnamed photos; one library view did not match. A small pool, so weak evidence.

## Not done or not verified

- **Phase 0 gate:** height accuracy is unverified. DATA-002.2 is blocked: the survey sheets' licence is unclear (OPS-900.5). While REL-001 is open, Phase 1-4 work can only be [Q].
- Frame rate with the combined scene (ART-102.5, PERF-501), stability while the camera moves (ART-102.2), any real phone.
- Landmark dimensions, sides, backs and many details are visual estimates. FEAT-102.7 open; ART-108 and ART-109 parents open (gates not in the vista frame; bike and climb poses unchecked in play).
- Look gate (ART-114), campus life (ART-111), sound (ART-112), LOD2 import (ART-113, affected by the DATA-001.7 decision to import none).
- SEC-001.1 and TEST-501.1 are [R].
- Server: no TLS, self-delete evades bans, client-claimed movement, PostgreSQL schema never run. Policies are drafts, not legal advice.

## For a person

- The project owner allowed AI-made McGill landmarks (OPS-900.6). This is not McGill's permission; McGill's guide restricts AI representations of its landmarks (applicability unclear), the name needs written authorization under its policy, and the repository appears public.
- Other items: the human-only queue.

## Next suggested

1. Give the libraries deeper relief and a broken roofline; narrower window bays on Leacock.
2. Verify the [Q] backlog (TEST-503), then ART-114 on one commit.
3. Frame-time measurements on an idle machine (ART-102.5, PERF-501).
4. Unblock DATA-002.2.
5. For Justin: ART-109.3 bike and climb poses; the grass-tread hook requested for TEST-502.2 has not been added yet.

Local worktrees under `.claude/worktrees/` remain on Brik's machine.
