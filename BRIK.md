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
| Phase 3 | Multiplayer stays Justin's, except **`FEAT-307`** (online snow fight) and **`FEAT-309`** (same-device presence: one player across browsers / private windows). Details: `.tasktree/details/p3-social/online-snow-fight.md`, `.tasktree/details/p3-social/same-device-presence.md`. Brik built `SEC-302.3` and `SEC-303.1` and handed those over |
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

## Owner task right now

1. **`FEAT-309` same-device online presence** (new, owner 2026-12-03). One physical device must not create a new player in every browser or private window. Claim `{owner:brik}`. Detail: `.tasktree/details/p3-social/same-device-presence.md`. No covert fingerprinting; escalate `#decision` if Incognito-across-browsers is impossible without it. Do not deploy.
2. **`FEAT-215.18` reference-driven buildings** (new, owner 2026-12-03). Walk `assets/references/` / `assets/README.md` and remodel so buildings match those photos. Detail: `.tasktree/details/p2-polish/reference-buildings.md`. Photos stay git-ignored; never commit or texture from them.
3. **`FEAT-307`** online snow fight (built, `[Q]`, see Status 2026-12-03). Detail: `.tasktree/details/p3-social/online-snow-fight.md`. Do not take the rest of multiplayer.

## If Justin is not advancing

Multiplayer stays Justin's, except `FEAT-307` above. For everything else, keep the project moving: take over Justin's work using **Taking over** in `AGENT.md`. Do it when your own tasks are finished or blocked, or when a stalled task of Justin's is holding you back. Taking over includes phase gates.

## Start prompt

> Read `AGENT.md` and `BRIK.md`. Act as the orchestrator of Brik's lane and pass the rules to every subagent. Use `{owner:brik}` on claims. Work without asking for approval, commit and push as you advance, and keep going until no task in either lane can be taken. Then write the final report.

## Status, 2026-12-02 end of day (the owner has stopped for the day)

Everything is on `main`. The owner's checkout and every agent worktree have nothing unpushed except old stopped worktrees: `docs/old-branches-audit.md` shows that the 14 old branches are fully on `main` and nothing needed rescuing.

**Delivered today (all lint, `tsc` and unit tests only; no browser run, CI queued):** bottom action bar and one key per action (E bike, F use, V first person, Q shoulder; left mouse snowball), snowball ballistics and mouse hold/release, snow fight on by default offline in winter or snow (health bar at the bottom, only snow lowers health, up to 3 students that throw back), first-person hand, walk speed 4.0 m/s, default weather winter with snow and dusk (versioned prefs), random spawn at 14 safe points near McCall MacBain and inside the university, tour off by default with a top-right button, Campus Dash and snowman as secondary menu items, Fun Mode abilities wired into the game, multiplayer visibility of activities and vehicles (see [JUSTIN.md](JUSTIN.md)).

**Verification gaps, honestly:**
- No browser test ran on the last batch (flight, snowball, features-menu, hud-layout, snow fight). The CI runs were still queued. A play-test agent was running when the owner stopped and had reported nothing.
- `hud-layout.browser.ts` and `features-menu.browser.ts` fail (health bar over touch controls; menu close button off screen on phones): see `docs/ui-gameplay-audit.md`.
- Never proven in a browser: the player's snowball hitting a student; the Fun Mode glider and web swing; racket and ski-pole viewmodels.
- Campus Dash goals are not re-tuned for 4.0 m/s walking; spawn lacks McIntyre and the tennis courts.

**Still blocked or waiting on the owner:** heights (`REL-001.1` failed narrowly: median -1.03 m against the 1.0 m limit; `REL-001.2` go or no-go), the integrated-GPU budget (`OPS-900.8`), fence openings, public repo and McGill flag, Street View captures (kept out of git), moderation and hosting for multiplayer. Phase 1 gate stays blocked by `REL-001`; `ART-102.2` shimmer needs a human look.

**Another Claude session** works on branch `art/seasonal-landmarks` (seasonal landmark fidelity); it pushes itself. Do not touch its worktree.

**If Justin is advancing:** he owns multiplayer (except `FEAT-307`), the UI audit fixes and the CI repair. You own `FEAT-307`. If Justin is not advancing, take over the UI fixes (not the rest of multiplayer) per **Taking over** in `AGENT.md`.

**Play-test result (late 2026-12-02, partial; the agent was stopped):** two fixes pushed. `71fdcc3`: the game never finished loading, because the feature registry threw `bad feature id "fun-webSwing"` and Enter Campus stayed disabled (ids are now kebab-case, with a unit test). `5278507`: the V slot label was truncated at 1280x720. After the fix: six cold loads gave six different spawns with no console errors; V toggles first person in one press; mouse hold/release, quick click and J all throw. **Still broken and unfixed: the snowball climbs about 2 m over 25 m and passes over students at about 3 m, so the player's own ball never hits one** (look at the launch lift and `convergeDistance` in `src/activities/snowball.ts`). Not tested: E at a bike rack, the F label, the hand with the snowball, snowed under and respawn, non-snowball damage, items 5 to 9 of the play-test list (settings migration, tour, Fun Mode in the browser, tennis, menu without a click). Smaller: on touch the health bar overlaps the Snowman button; dark ground patches on the Lower Field. Because the load bug existed on main for part of the day, "v0 ready for deploy" must not be read as playable until CI is green and someone plays it.

## Status, 2026-12-03

**`FEAT-307` (online snow fight) is built, all six slices `[Q]`, not `[x]`.** Server, protocol (`match` cap replaces the old opt-in `fight`/`throw` caps), client state, invite/join panel and arena mounds are on `main` (`1f4146b`, fixes `5e71011`). Verified by unit tests and real-socket tests (`tests/snowfight-match.test.ts`, `server-snowfight.test.ts`, `snowfight-arenas-world.test.ts`) and one independent read-only audit. **Not verified:** any browser run, any screenshot of the panel or mounds, an independent approving reviewer. Still off everywhere (`SERVER_SNOWFIGHT_ENABLED`), SEC-301 undecided, not deployed. Spec: `docs/multiplayer-snowfight-events.md`. Known limits are listed there (no lag compensation, only match members see the mounds, a lone member keeps an arena until they leave). Small hook outside the lane: `PropCollision.setTemporaryPosts`.

**`FEAT-226` aim bug fixed (unit tests only):** the throw followed the third-person camera pitch, so at the rest pitch the ball hit the ground about 6 m ahead. Owner decision 2026-12-03: nearly level throw with a small camera tilt (`aimPitch`, `SNOWBALL.restPitch`/`aimRange`); reverse by making `aimPitch` return the camera pitch. The ball hitting a student is still not seen in a browser: `tests/snowfight.browser.ts` fails first on a stale step ("the mode is off by default"; the default is on now).

**Touch screens show no keyboard hints** (`src/ui/touchHints.ts`: `hintKey`, `tidyHint`, `touchProse`): prompts, tour cards, chat, map and Campus Dash read without keys on a coarse pointer. Still naming keys on touch: tennis, photo, flight, wayfinding and passport texts.

**Open:** a parallel agent was fixing the snow fight bar overlap at 360x640 and `tests/hud-layout.browser.ts`; check `git log` before touching those. Pre-existing and unrelated: `npm run lint` errors under `trailer/` may be fixed by another session (`eslint.config.js` was being edited).

