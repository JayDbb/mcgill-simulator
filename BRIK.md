# Brik's lane: the world: data, rendering and landmarks

Task status lives in [.tasktree/](.tasktree/TASKTREE.md), not here. Shared rules are in [AGENT.md](AGENT.md). The other lane is [Justin's](JUSTIN.md).

## Your tasks

Each ID includes its subtasks. For the night run, follow the wave order in the [task index](.tasktree/TASKTREE.md).

| Phase | Tasks |
|---|---|
| Look track (priority) | `ART-101`, `ART-102`, `ART-103`, `ART-104`, `ART-105`, `ART-106`, `ART-107`, `ART-108`, `ART-113`, `ART-114` |
| Stability track | `TEST-504`, `PERF-501` |
| Cross-phase | `OPS-001`, `DOC-001`, `DOC-002`, `SEC-001` |
| Phase 0 | `DATA-001`, `DATA-002`, `DATA-003` |
| Phase 1 | `DATA-101`, `FEAT-101`, `FEAT-102`, `FEAT-106`, `PERF-101` |
| Phase 2 | `FEAT-201`, `FEAT-204` |
| Phase 3 | Moved to Justin's lane: all multiplayer (see [JUSTIN.md](JUSTIN.md)). Brik built `SEC-302.3` and `SEC-303.1` and handed them over |
| Phase 4 (stretch) | `FEAT-403` |

## Start with

Follow the waves in the [task index](.tasktree/TASKTREE.md).

1. Wave 0: `ART-101.4` (confirm the style), `ART-101.1` (tokens) and `ART-101.3` (five poses, before screenshots). Read [docs/art-direction.md](docs/art-direction.md).
2. Wave 1: `ART-102` pixel pipeline, `ART-103` sky, `ART-105` ground, `DATA-101.2` building heights.
3. Wave 2: `ART-106`, `ART-107`, `ART-104`, then the signature vista `ART-108`.
4. Wave 3: remaining `FEAT-102` landmarks, `ART-113`, `PERF-501`; keep `TEST-504` running. Wave 4: `ART-114`.
5. `DATA-002.2` is blocked until there are licensed checkpoints (`OPS-900.5`). Do not wait for it; take other Phase 0 items when your queue allows.

## Your folders

`tools/`, `src/world/`, `src/render/`, `src/pack/`, data and provenance docs. See [docs/architecture.md](docs/architecture.md) for the full layout.

## If Justin is not advancing

Multiplayer is Justin's by the owner's decision (2026-12-01): do not take it over; leave it and report it. For everything else, keep the project moving: take over Justin's work using **Taking over** in `AGENT.md`. Do it when your own tasks are finished or blocked, or when a stalled task of Justin's is holding you back. Taking over includes phase gates.

## Start prompt

> Read `AGENT.md` and `BRIK.md`. Act as the orchestrator of Brik's lane and pass the rules to every subagent. Use `{owner:brik}` on claims. Work without asking for approval, commit and push as you advance, and keep going until no task in either lane can be taken. Then write the final report.
