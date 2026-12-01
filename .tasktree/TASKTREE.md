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

- REL-001 gates Phase 1; TEST-101 gates Phase 2; REL-201 gates Phase 3; Phase 4 follows Phase 3 (spec order).
- Decisions run alongside Phase 0. SEC-001, DOC-001 and the name choice in OPS-900 must be settled before any public release.
- Phase 4 single-player abilities could move earlier if social work is cancelled (#decision).
- Gates are approved by an independent reviewer subagent (see ../AGENT.md). OPS-900 never blocks.
- Within Phase 0: start DATA-001 and INF-001; DATA-002 needs DATA-001; FEAT-001 needs DATA-002 and INF-001.

## Next Recommended Task

- DATA-001.1 Check Montreal LOD2 3D buildings cover the campus

## Open Blockers

- None for agent work. Public launch items wait in OPS-900.
- Open risk: SEC-001 name and trademark use.
