# Justin's lane: the game: app, movement, camera and interface

Task status lives in [.tasktree/](.tasktree/TASKTREE.md), not here. Shared rules are in [AGENT.md](AGENT.md). The other lane is [Brik's](BRIK.md).

> **The skeleton is done and reviewed. Do not rebuild it.** Run `git pull`, `npm ci`, `npm run dev`, and read [docs/architecture.md](docs/architecture.md).
>
> - **Done `[x]`:** `INF-001`, `DATA-003`, `FEAT-001.3` to `.7` (capsule controller, Explore camera, debug minimap, debug overlay, performance marks, data viewer). Build on these.
> - **Waiting `[Q]`:** `FEAT-001.1` and `.2`. The gray-box works, but the **terrain is stand-in data** until Brik's `DATA-002` has real elevation.
> - The contract between lanes is `src/world/types.ts`.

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
2. Phase 1, as work ahead (mark `[Q]` until `REL-001` passes): `FEAT-103` locomotion or `FEAT-104` camera and controls, then `FEAT-105` map and `UX-101` interface. Parts already exist in basic form; extend them, and check each subtask's full text before claiming it done.
3. `REL-001` stays yours but needs real terrain.
4. Tell Brik in the journal before changing `src/world/types.ts` or other shared files.

## Your folders

app config, `src/player/`, `src/camera/`, `src/ui/`, `src/main.ts`. See [docs/architecture.md](docs/architecture.md) for the full layout.

## If Brik is not advancing

Keep the project moving: take over Brik's work using **Taking over** in `AGENT.md`. Do it when your own tasks are finished or blocked, or when a stalled task of Brik's is holding you back. Taking over includes phase gates.

## Start prompt

> Read `AGENT.md` and `JUSTIN.md`. Act as the orchestrator of Justin's lane and pass the rules to every subagent. Use `{owner:justin}` on claims. Work without asking for approval, commit and push as you advance, and keep going until no task in either lane can be taken. Then write the final report.
