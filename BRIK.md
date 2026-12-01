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

Done: `DATA-003`, `DATA-001.6`, `DATA-002.1`, `.3`, `.4` (real terrain), `DOC-001.3`, `.4`.

1. **Unblock the gate (`DATA-002.2`)** by finding openly licensed survey heights, or have a person follow `OPS-900.5`.
2. `DATA-001.4` (compare terrain sources), then `DATA-002.5` (alignment) and `.6` (escarpment, stairs, retaining walls).
3. `DATA-001.1` and `.2`: finish the 3D building check started in `data/reports/lod2-check.md`, then decide `DATA-001.7`.
4. Phase 1 work ahead: `DATA-101` map pipeline, starting with building heights.
5. Tell Justin in the journal before changing `src/world/types.ts`.

## Your folders

`tools/`, `src/world/`, `src/pack/`, data and provenance docs. See [docs/architecture.md](docs/architecture.md) for the full layout.

## If Justin is not advancing

Keep the project moving: take over Justin's work using **Taking over** in `AGENT.md`. Do it when your own tasks are finished or blocked, or when a stalled task of Justin's is holding you back. Taking over includes phase gates.

## Start prompt

> Read `AGENT.md` and `BRIK.md`. Act as the orchestrator of Brik's lane and pass the rules to every subagent. Use `{owner:brik}` on claims. Work without asking for approval, commit and push as you advance, and keep going until no task in either lane can be taken. Then write the final report.
