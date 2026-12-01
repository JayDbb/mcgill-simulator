# Tasktree

Scope: McGill Simulator, whole project
Mode: Local
Config: config.md
Legend: status-legend.md

mcgill-simulator/
├── [ ] OPS-000 Decisions, legal and provenance (cross-phase) -> phases/decisions/TASKTREE.md
├── [ ] REL-000 Phase 0: data spike -> phases/p0-data/TASKTREE.md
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

## Schedule: 8-hour target

Replaces the week estimates in SPEC.md section 15. A target, not a measured estimate. Gates and verification rules do not change.
Run all ready, independent tasks in parallel; add agents where it does not cause conflicts.

| Hours | Goal | Checkpoint at end of block |
|---|---|---|
| 0-3 | Phase 0, start Phase 1 | REL-001 approved; gray-box walkable on real data |
| 3-6 | Finish Phase 1 | TEST-101 gate: offline MVP in a local production build |
| 6-8 | Phase 2 | REL-201 gate: polished single-player build |

- Stretch: Phases 3 and 4 after the hour 8 checkpoint, in the existing phase order.
- At hour 3, compare finished and remaining tasks and revise this schedule.
- If behind, defer lower-priority work with reviewed [-] decisions; never lower gate criteria.

## Lanes

Owners and takeover rules: ../BRIK.md, ../JUSTIN.md and ../AGENT.md. Work ahead of a pending gate is allowed as [Q] (see ../AGENT.md).

## Next Recommended Task

- DATA-001.4 Compare terrain sources, then DATA-002.5 alignment and DATA-002.6 escarpment

## Open Blockers

- DATA-002.2: no openly licensed survey checkpoints (OPS-900.5). It blocks DATA-002, REL-001.1 and the Phase 0 gate.
- Open risk: SEC-001 name and trademark use.
