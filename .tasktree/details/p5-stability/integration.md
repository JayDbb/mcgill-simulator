# TEST-502 Wire built modules into the game

Status: [ ]
Updated: 2026-12-01
Tasktree path: phases/p5-stability/TASKTREE.md

## Goal

Features that exist only as tested modules become usable.

## Done When

Each feature is reached in the running game, with a smoke check and screenshot.

## Notes

### Wired (reachable)

- **TEST-502.1 / FEAT-202.1–.4:** bicycle mount, call, hop, Ride prompt — `src/main.ts` + `src/life/bikeMesh.ts`.
- **TEST-502.3 / FEAT-207.2–.4 (substantive):** Campus Dash H start, hold-abandon, markers, capture flash, results + local history.
- **TEST-502.6:** Roddick Gates walkable approach in `dash.ts`.

### Unreachable [Q] / module inventory (TEST-502.4)

| Module / [Q] feature | In `main`? | Blocker / follow-up |
|---|---|---|
| `src/player/tread.ts` (FEAT-202.5) | Yes | `main` → `look.setTreadSamples(grassTreadUniform(...))` each frame. **TEST-502.2** / **TEST-502.4.1** [x]. |
| `src/player/poseCodec.ts` (FEAT-301.2) | No | Waits Phase 3 multiplayer. **TEST-502.5**. |
| `src/player/plausibility.ts` (FEAT-301.3) | No | Waits Phase 3 multiplayer. **TEST-502.5**. |
| `PlayerState.anim` / FEAT-205.1 | Yes | ART-109 character + `stepAnimator` already read `PlayerState.anim` via `character.step` in main. **TEST-502.4.2** [x]. |
| FEAT-401.4 double jump | Yes when Fun Mode on | FEAT-401.1 master switch → `toPlayerAbilities` includes `doubleJump`. **TEST-502.4.3** [x]. |
| FEAT-207.2–.4 task lines | Reachable via 502.3 | Mark [Q] when Phase 2 polish pass reviews them; keep open until then. |

### TEST-502.5 Phase 3 deferral

`poseCodec.ts` and `plausibility.ts` stay unit-tested only until INF-301 / FEAT-301 multiplayer wiring. Do not import them into the single-player shell.

## Verification

- TEST-502.1: check + smoke + browser mount/call; reviewer APPROVE → [Q].
- TEST-502.3: check + smoke + browser start/abandon; reviewer APPROVE → [Q].
- TEST-502.4: inventory recorded; follow-up children added.
- TEST-502.5: Phase 3 wait recorded here and on FEAT-301.2 / .3 notes if needed.
- TEST-502.6: Roddick approach fix; reviewer APPROVE → [Q].
- TEST-502.2 / .4.1 (2026-12-01): tread wired via Look.setTreadSamples; reviewer APPROVE → [x].
- TEST-502.4.3 (2026-12-01): Fun Mode switch reaches double jump; reviewer APPROVE → [x].
