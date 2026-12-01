# Justin's lane: the game: app, movement, camera and interface

Task status lives in [.tasktree/](.tasktree/TASKTREE.md), not here. Shared rules are in [AGENT.md](AGENT.md). The other lane is [Brik's](BRIK.md).

This lane is two seats. Each agent reads only its own file. `JUSTIN-CURSOR.md` and `JUSTIN-CODEX.md` stay on this machine. They are listed in `.gitignore`. Do not force-add them.

| Seat | File | Claim | Owns |
|---|---|---|---|
| Cursor | [JUSTIN-CURSOR.md](JUSTIN-CURSOR.md) | `{owner:justin-cursor}` | Simulation in `src/player/` (not `input.ts`) |
| Codex | [JUSTIN-CODEX.md](JUSTIN-CODEX.md) | `{owner:justin-codex}` | `src/camera/`, `src/ui/`, `src/player/input.ts`, `src/main.ts` |

> **The skeleton is done and reviewed. Do not rebuild it.** Run `git pull`, `npm ci`, `npm run dev`, and read [docs/architecture.md](docs/architecture.md).
>
> - **Done `[x]`:** `INF-001`, `DATA-003`, `FEAT-001.3` to `.7` (capsule controller, Explore camera, debug minimap, debug overlay, performance marks, data viewer). Build on these.
> - **New:** the terrain is now real (a 1 m federal elevation model on a 4 m grid), though its **height accuracy is unverified**. `FEAT-001.1` and `.2` are done.
> - **Yours, found in review:** `FEAT-103.8` (uphill slope limit) and `UX-101.9` (title camera inside buildings). Check the journal for shared-file changes.
> - **`REL-001` is blocked** by `DATA-002.2`, so later-phase work stays `[Q]` for now.
> - The contract between lanes is `src/world/types.ts`. The contract between these two seats is `MoveIntent`, `PlayerState` and `stepPlayer` in `src/player/controller.ts`.

## Night run: new tasks

Read the new rules in [AGENT.md](AGENT.md) first: the `ART` and `TEST-5xx` tracks are not behind the Phase 0 gate, and a feature is done only if it is reachable in the running game. Follow the wave order in the [task index](.tasktree/TASKTREE.md). Copy your row into your seat file. The split between seats is a suggestion; change it here if needed.

| Seat | New tasks, in order |
|---|---|
| Codex | `TEST-501` keep main green, `ART-109` real character instead of the capsule, `TEST-502` wire built modules into the game, `ART-110` HUD, `DOC-501` handoff |
| Cursor | `TEST-503` verify the `[Q]` backlog, `ART-111` campus life, `ART-112` sound |

`ART-111` and `ART-112` need hooks in files Codex owns: request them in `.tasktree/lanes/codex.md` as usual. Check `npm run data:check` on your machine: terrain heights are now rounded to 1 mm because builds differed between machines.

## Why this split does not deadlock

Cursor never imports the shell. Codex never edits the simulator. They meet through types already on `main`, plus requests in `.tasktree/lanes/codex.md`. Each seat has its own clone, its own task IDs, and its own heartbeat file, so a rebase does not need the other agent to pause.

- Cursor builds `stepPlayer` and tests it without `src/main.ts`.
- Codex builds camera, input, map and HUD against the current `MoveIntent`, and wires new exports only after they are pushed.
- If Codex needs a new field, it writes the signature and switches tasks. Cursor adds the field on its next pull. Nobody waits.
- Heartbeats go in `.tasktree/lanes/cursor.md` and `.tasktree/lanes/codex.md`, not in `.tasktree/journal.md`.
- Only Cursor may take over a stalled Brik task, and only when it blocks `FEAT-103`.
- Codex closes `TEST-101` and `REL-201` after Cursor's children are `[x]` on `origin/main`. Codex does other work until then.

## Sync

Both seats commit as `JayDbb <justin670brown@gmail.com>` by exporting `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`, `GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL` for the session. They do not run `git config` and they do not disable signing.

Each seat runs `git pull --rebase origin main` at the start, before every claim, before every push, and at least every 15 minutes. Each seat pushes every reviewed subtask, and at least every 30 minutes.

## If you are a single agent

Read one seat file and stay there. Do not take the other seat's files to "finish the lane."
