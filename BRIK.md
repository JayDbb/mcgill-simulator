# Brik's lane: the world: data, rendering and landmarks

Task status lives in [.tasktree/](.tasktree/TASKTREE.md), not here. Shared rules are in [AGENT.md](AGENT.md). The other lane is [Justin's](JUSTIN.md).

## Your tasks

Each ID includes its subtasks. Work in phase order.

| Phase | Tasks |
|---|---|
| Cross-phase | `OPS-001`, `DOC-001`, `DOC-002`, `SEC-001` |
| Phase 0 | `DATA-001`, `DATA-002`, `DATA-003` |
| Phase 1 | `DATA-101`, `FEAT-101`, `FEAT-102`, `FEAT-106`, `PERF-101` |
| Phase 2 | `FEAT-201`, `FEAT-204` |
| Phase 3 (stretch) | `SEC-301`, `INF-301`, `SEC-302`, `SEC-303` |
| Phase 4 (stretch) | `FEAT-403` |

## Start with

1. `DATA-001.1`: check that the 3D building data covers McGill. This needs no code.
2. Agree the shared interfaces with Justin: coordinates, first data format and `WorldCollision` (`SPEC.md` §5.1).
3. Push real sample data as early as possible; Justin is working with stand-in data until then.

## Your folders (proposed)

`tools/`, `src/world/`, data and provenance docs. These keep the two lanes from editing the same files. `INF-001` sets the final layout; update both lane files if it differs.

## If Justin is not advancing

Keep the project moving: take over Justin's work using **Taking over** in `AGENT.md`. Do it when your own tasks are finished or blocked, or when a stalled task of Justin's is holding you back. Taking over includes phase gates.

## Start prompt

> Read `AGENT.md` and `BRIK.md`. Act as the orchestrator of Brik's lane and pass the rules to every subagent. Use `{owner:brik}` on claims. Work without asking for approval, commit and push as you advance, and keep going until no task in either lane can be taken. Then write the final report.
