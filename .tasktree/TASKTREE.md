# Tasktree

Scope: McGill Simulator, whole project
Mode: Local
Config: config.md
Legend: status-legend.md

mcgill-simulator/
├── [ ] OPS-000 Decisions, legal and provenance (cross-phase) -> phases/decisions/TASKTREE.md
├── [ ] REL-000 Phase 0: data spike -> phases/p0-data/TASKTREE.md
├── [ ] ART-100 Look track: Montreal, Heure bleue (priority) -> phases/p1v-look/TASKTREE.md
├── [ ] TEST-500 Stability track: integration and hardening (all night) -> phases/p5-stability/TASKTREE.md
├── [ ] REL-100 Phase 1: offline exploration MVP -> phases/p1-mvp/TASKTREE.md
├── [ ] REL-200 Phase 2: campus polish -> phases/p2-polish/TASKTREE.md
├── [ ] REL-300 Phase 3: social beta -> phases/p3-social/TASKTREE.md
├── [ ] REL-400 Phase 4: Fun Mode and expansion -> phases/p4-fun/TASKTREE.md
└── [H] OPS-800 Human-only queue (non-blocking) -> phases/human-only/TASKTREE.md

## Order and Gates

- REL-001 gates Phase 1 completion; TEST-101 gates Phase 2; REL-201 gates Phase 3; Phase 4 follows Phase 3 (spec order).
- Decisions run alongside Phase 0. SEC-001, DOC-001 and the name choice in OPS-900 must be settled before any public release.
- Phase 4 single-player abilities could move earlier if social work is cancelled (#decision).
- Gates are approved by an independent reviewer subagent (see ../AGENT.md). OPS-900 never blocks.
- Within Phase 0: start DATA-001 and INF-001; DATA-002 needs DATA-001; FEAT-001 needs DATA-002 and INF-001.

## Schedule: 8-hour night run

Replaces the week estimates in SPEC.md section 15. A priority order, not a measured estimate. The backlog is deliberately larger than one night: run ready tasks in parallel and keep taking the next one.

| Wave | Hours | Priority, in order |
|---|---|---|
| 0 | First | TEST-501.1 (either lane, first to claim); ART-101.4 style decision, then ART-101.1 tokens and ART-101.3 poses and before screenshots |
| 1 | 0-3 | ART-102 pixel pipeline, ART-103 sky, ART-105 ground, ART-109 character, TEST-502 integration, DATA-101.2 building heights |
| 2 | 3-6 | ART-106 facades, ART-107 props and trees, ART-104 winter, ART-108 signature vista, ART-110 HUD |
| 3 | 6-7 | Remaining FEAT-102 landmarks, ART-113 LOD2, ART-111 life, ART-112 sound, TEST-503 [Q] sweep, PERF-501 |
| 4 | 7-8 | ART-114 look gate on one recorded commit, then the DOC-501 report |
| Continue | When a lane has time | Remaining Phase 0 and 1 tasks, then Phases 2, 3 and 4 |

- TEST-501, TEST-504 and DOC-501 continue through the whole night.
- ART-114 judges one recorded commit. If parts are missing it stays open or [B], they are listed, and ART-100 stays open.
- At hours 3 and 6, each lane writes what finished and reorders its queue.
- Gate criteria never get easier to meet the clock.

## Overlaps: one builder

The left task builds it. Nobody builds the right one separately. The right task is verified in its own phase and stays open or [Q] until then.

| Builds | Covers |
|---|---|
| ART-103 | Dusk part of FEAT-106.1; clouds in FEAT-204.3 (stars, day and night stay there) |
| ART-104 | Snow part of FEAT-204.1 |
| ART-105 | FEAT-101.2, FEAT-101.3 |
| ART-106 | FEAT-101.4, DATA-101.3; window lights in FEAT-106.2 (shadows stay there) |
| ART-107 | FEAT-101.6, DATA-101.6; lamp lights in FEAT-106.2 |
| ART-108 | FEAT-102.2, FEAT-102.3 and the vista part of FEAT-102.7. Hand-built geometry: it does not wait for ART-113, which may replace it later |
| ART-109 | Wiring of FEAT-205.1 |
| PERF-501.2 and .3 | FEAT-101.5, FEAT-106.4 |
| TEST-502.1 | The Ride prompt and wiring of FEAT-202.4 |
| TEST-502.3 | FEAT-207.2 to .4, including hold-to-abandon, the capture effect and local history |

For each landmark not built by ART-108, FEAT-102 owns it. Its claim chooses hand-built or ART-113 import before any work starts; ART-113 builds only the ones assigned to import.

## Order inside the waves

- ART-101.1 and .3 unblock the other ART tasks; the ART-101 parent closes later, once there are visuals to review.
- DATA-101.2 uses OSM tags and the HRDEM surface model minus the terrain model (same federal source; add its provenance record; if it is unavailable for campus, use OSM tags and overrides). It does not wait for DATA-001.3.
- ART-110.5 waits for ART-108 to be pushed; do the other ART-110 items meanwhile.
- TEST-502.2 waits for grass (FEAT-204.6) or snow (ART-104) rendering. Footprints belong to ART-104.4.

## Lanes

Owners and takeover rules: ../BRIK.md, ../JUSTIN.md and ../AGENT.md. Work ahead of a pending gate is allowed as [Q] (see ../AGENT.md).

## Next Recommended Task

- TEST-501.1 Make smoke exit 0, then ART-101.1 art tokens

## Open Blockers

- DATA-002.2: no openly licensed survey checkpoints (OPS-900.5). It blocks DATA-002, REL-001.1 and the Phase 0 gate.
- OPS-900.6: landmark-specific modelling (ART-108, ART-113, FEAT-102, FEAT-201) is paused for a person.
- Open risk: SEC-001 name and trademark use.
