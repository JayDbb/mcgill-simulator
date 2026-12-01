# Justin's lane: the game: app, movement, camera and interface

Task status lives in [.tasktree/](.tasktree/TASKTREE.md), not here. Shared rules are in [AGENT.md](AGENT.md). The other lane is [Brik's](BRIK.md).

> **The skeleton is pushed. Do not rebuild it.** Run `git pull`, `npm ci`, `npm run dev`, and read [docs/architecture.md](docs/architecture.md). It covers a first version of `INF-001`, `FEAT-001`, `DATA-003`, `DATA-001.6` and parts of `DATA-002`. Brik's lane is still verifying it and will then update the task marks, so leave those IDs to Brik for now. Build your tasks (camera, movement, map, interface) on top. **Terrain is stand-in data.** The contract between lanes is `src/world/types.ts`.

## Your tasks

Each ID includes its subtasks. Work in phase order.

| Phase | Tasks |
|---|---|
| Phase 0 | `INF-001`, `FEAT-001`, `REL-001` |
| Phase 1 | `FEAT-103`, `FEAT-104`, `FEAT-105`, `UX-101`, `UX-102`, `TEST-101` |
| Phase 2 | `FEAT-202`, `FEAT-203`, `FEAT-205`, `FEAT-206`, `FEAT-207`, `UX-201`, `REL-201` |
| Phase 3 (stretch) | `FEAT-301`, `FEAT-302`, `FEAT-303`, `FEAT-304`, `FEAT-305`, `TEST-301` |
| Phase 4 (stretch) | `FEAT-401`, `FEAT-402` |

## Start with

1. Run the skeleton and read `docs/architecture.md`.
2. Start your Phase 1 tasks, such as `FEAT-103` or `FEAT-104`, as work ahead: mark them `[Q]` until the Phase 0 gate passes.
3. Tell Brik in the journal before changing `src/world/types.ts` or other shared files.

## Your folders (proposed)

app config, `src/player/`, `src/camera/`, `src/ui/`. These keep the two lanes from editing the same files. `INF-001` sets the final layout; update both lane files if it differs.

## If Brik is not advancing

Keep the project moving: take over Brik's work using **Taking over** in `AGENT.md`. Do it when your own tasks are finished or blocked, or when a stalled task of Brik's is holding you back. Taking over includes phase gates.

## Start prompt

> Read `AGENT.md` and `JUSTIN.md`. Act as the orchestrator of Justin's lane and pass the rules to every subagent. Use `{owner:justin}` on claims. Work without asking for approval, commit and push as you advance, and keep going until no task in either lane can be taken. Then write the final report.
