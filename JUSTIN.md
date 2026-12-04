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

## Landmarks: run the checks before you push

Before you push a landmark run `npm run landmarks:ready` (add `-- --fix` to regenerate the goldens and see the diff). It stops at the first failure and names the fix; the six-point list is in [docs/landmark-checklist.md](docs/landmark-checklist.md). A landmark that breaks main (a lid with no drawn surface, a floating solid, too many triangles) is caught there, not by the next person.

## Night run: new tasks

Read the new rules in [AGENT.md](AGENT.md) first: the `ART` and `TEST-5xx` tracks are not behind the Phase 0 gate, and a feature is done only if it is reachable in the running game. Follow the wave order in the [task index](.tasktree/TASKTREE.md). Copy your row into your seat file. The split between seats is a suggestion; change it here if needed.

| Seat | New tasks, in order |
|---|---|
| Codex | `TEST-501` keep main green, `ART-109` real character instead of the capsule, `TEST-502` wire built modules into the game, `ART-110` HUD, `DOC-501` handoff |
| Cursor | `TEST-503` verify the `[Q]` backlog, `ART-111` campus life, `ART-112` sound, `INF-306` Railway host readiness, `FEAT-215` real-life buildings, sculptures and grounds, including Molson Stadium field |

`INF-306` and `FEAT-215` are Justin's. Brik is only told about them. He does not take them. The host plan is `.tasktree/details/p3-social/deploy-railway.md`. The fidelity pass is `.tasktree/details/p2-polish/fidelity.md` (tree id `FEAT-215`; `FEAT-214` is already water collision). Do not create the Railway project or deploy.

`ART-111` and `ART-112` need hooks in files Codex owns: request them in `.tasktree/lanes/codex.md` as usual. Check `npm run data:check` on your machine: terrain heights are now rounded to 1 mm because builds differed between machines.

## Multiplayer is Justin's (decided 2026-12-01)

The owner decided that Justin's lane takes all of multiplayer, end to end. Brik's lane does not build or take over any of it; it only keeps the offline game working.

| Area | Where it lives | Notes |
|---|---|---|
| Phase 3 tasks | `FEAT-301` presence, `FEAT-302` chat, `FEAT-303` location notes, `FEAT-304` leaderboard, `FEAT-305` tag, `SEC-301`, `SEC-302`, `SEC-303`, `INF-301`, `TEST-301` | Claim with `{owner:justin-cursor}` or `{owner:justin-codex}`. |
| Local server | `server/` | Social features are OFF by default and the server has never been deployed. Keep it that way until the human-only items are decided. |
| Client | `src/net/`, `src/ui/social/`, the Online tab and the account dialog in `src/ui/` | Brik built the account dialog and block, report and mute controls (`SEC-302.3`, `SEC-303.1`, security-reviewed, `[Q]`): they are yours now. |
| Fun Mode online | `FEAT-401`, `FEAT-402` | Plausibility checks for swing, glide and wall run belong with presence validation. |

Open items to pick up first:

- **`INF-306.7` to `.9` Public multiplayer.** The owner already deployed the repo on Railway. People on that site should see each other as guests, on the site's own address. Do not deploy, and do not add Postgres or secrets. Detail: `.tasktree/details/p3-social/deploy-railway.md`.
- **Peers show as capsules.** The wire protocol has no look field, so other players do not show the character options built in `FEAT-205.2` (body, top, hair, coat). Add the compact look code (`c.` or `c2.`, see `src/ui/` look code) to the presence messages, validate it on the server and render it on peers.
- **Peer avatars and the smoke check.** `PeerAvatarPool` must stay lazy: the smoke check requires no capsule meshes until a remote player is drawn.
- **Snowballs, sleds and emotes are not networked.** Decide which of them peers should see. Hide-players must hide their effects too.
- **Share link and online:** a shared place link starts the player at a place but does not join a room. Decide whether it should carry a room.
- **Human-only decisions block going public:** who moderates and how reports are answered (`SEC-301.2`), the public name (`SEC-001.2`), hosting and deployment (`OPS-900.4`), the privacy policy and age handling. Nothing is deployed or published until the owner decides them. Do not deploy, create accounts or contact anyone outside.
- **Online snow fight (FEAT-307):** moved to Brik by the owner (2026-12-02, out of tokens). Detail: `.tasktree/details/p3-social/online-snow-fight.md`. Do not take it back unless the owner says so.
- **Same-device presence (FEAT-309):** moved to Brik by the owner (2026-12-03). One device must not spawn multiple online players across browsers / private windows. Detail: `.tasktree/details/p3-social/same-device-presence.md`. Do not take it unless the owner says so.
- **Reference buildings (FEAT-215.18):** Brik walks `assets/references/` and remodels to match. Detail: `.tasktree/details/p2-polish/reference-buildings.md`.
- **Rules that stay:** offline exploration must work with no server and no request until the player turns online on; no tokens in URLs or logs; text inserted as text, never as HTML; the local server trusts only loopback origins.

Heartbeats for this work go in `.tasktree/lanes/cursor.md` and `.tasktree/lanes/codex.md`. If you add a hook in a file Brik's lane owns (`src/render/`, `src/world/`, `src/pack/`, `tools/`), keep it tiny and write it in `.tasktree/journal.md`.

## Why this split does not deadlock

Cursor never imports the shell. Codex never edits the simulator. They meet through types already on `main`, plus requests in `.tasktree/lanes/codex.md`. Each seat has its own clone, its own task IDs, and its own heartbeat file, so a rebase does not need the other agent to pause.

- Cursor builds `stepPlayer` and tests it without `src/main.ts`.
- Codex builds camera, input, map and HUD against the current `MoveIntent`, and wires new exports only after they are pushed.
- If Codex needs a new field, it writes the signature and switches tasks. Cursor adds the field on its next pull. Nobody waits.
- Heartbeats go in `.tasktree/lanes/cursor.md` and `.tasktree/lanes/codex.md`, not in `.tasktree/journal.md`.
- Only Cursor may take over a stalled Brik task, and only when it blocks `FEAT-103`. Brik's lane does not take over multiplayer.
- Codex closes `TEST-101` and `REL-201` after Cursor's children are `[x]` on `origin/main`. Codex does other work until then.

## Sync

Both seats commit as `JayDbb <justin670brown@gmail.com>` by exporting `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`, `GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL` for the session. They do not run `git config` and they do not disable signing.

Each seat runs `git pull --rebase origin main` at the start, before every claim, before every push, and at least every 15 minutes. Each seat pushes every reviewed subtask, and at least every 30 minutes.

## If you are a single agent

Read one seat file and stay there. Do not take the other seat's files to "finish the lane."

## Status and handoff, 2026-12-02 end of day (from Brik's session; the owner has stopped for the day)

Justin: please advance from here in your own docs and seats. Everything below is on `main`. Detail lives in `docs/multiplayer-feature-matrix.md`, `docs/multiplayer-snowfight-events.md`, `docs/ui-gameplay-audit.md` and `.tasktree/journal.md`.

**Verification state, read this first.** Most pushes today were lint, `tsc` and quick unit tests only, by the owner's request. No browser test ran on the last batch, and the CI runs for it were still queued (none had started). A browser play-test agent was running when the owner stopped: it had pushed nothing and reported nothing. Treat the last batch as unverified until CI is green and someone plays it.

**Multiplayer changes made in your lane at the owner's explicit request** (small and backward compatible; please review):
- The 16-byte pose frame now carries an activity code in byte 12 (none, sled, ski downhill and cross-country, fly, glider, tennis, emotes, throwing, packing). Old clients ignore it, the server drops unknown codes.
- `server/plausibility` is activity-aware (sled, ski and flight top speeds with a latency margin; teleports still rejected). Flying uploads poses again.
- `welcome.caps` is a capability handshake: the client sends activity codes, the fight flag, throws and the Fun Mode flag only when the server advertises them. **Deploy the server first**; an old server never gets strikes from a new client.
- Fun Mode online: a client with Fun Mode on sends `{t:"fun",on}` and only that peer gets the relaxed fun speeds.
- Snow fight online (`FEAT-307`, Brik, built, `[Q]`) is on by default (`SERVER_SNOWFIGHT_ENABLED=false` turns it off) and needs no invite: every player in a room who has not muted fights can be hit by another player's ball, and the server decides hits. The client sends `fightmute` after every welcome; the old invite messages are parsed and ignored. See `docs/multiplayer-snowfight-events.md`. The welcome cap is `match`.
- Peers draw the bike (at most 2 meshes), sled, skis and poles, racket and glider canopy, all lazily (`PeerAvatarPool` stays lazy).
- Fun Mode abilities were never passed to `stepPlayer` from `main.ts` (FEAT-401); now wired (`4783d92`).

**Controls changed (one key per action):** E = bike only, F = use/interact, V = first person in one press, Q = shoulder, left mouse = snowball (hold to pack, release to throw), J also throws, X = fly (explorer) and glider in the air with Fun Mode, C = charge jump with Fun Mode, Z = quick menu. Prompts read the player's live binding. Saved bindings migrate by schema version.

**Transferred:** `FEAT-307` is Brik's (built, awaiting review). Leave it alone; if you review it, start from the Status 2026-12-03 section of `BRIK.md`.

**Open for you, in order:**
1. The UI and gameplay audit fixes nobody has taken: the health bar over the touch dock, joystick and credits; the quick menu close button off screen on phones; the map Teleport footer at 844x390; the minimap over the clock; `viewport-fit=cover`; native unstyled controls; old panel colours; control-discovery hints. `hud-layout.browser.ts` and `features-menu.browser.ts` fail until these are fixed.
2. Read the CI of the newest commits and fix what it names; then the three smoke shards.
3. Peers still show a capsule body when no look is sent; the thrown snowball is visual only; glider and tennis codes are drawn but unproven in a browser.
4. Human-only decisions that block going public: moderation (`SEC-301.2`), public name (`SEC-001.2`), hosting (`OPS-900.4`), privacy policy and age handling.
5. Deploy only when the owner says so; the owner asked for the commit message "v0 ready for deploy" at the end of today's documentation, which marks the state of `main`, not a verified release.

**Play-test result (late 2026-12-02, partial; the agent was stopped):** two fixes pushed. `71fdcc3`: the game never finished loading, because the feature registry threw `bad feature id "fun-webSwing"` and Enter Campus stayed disabled (ids are now kebab-case, with a unit test). `5278507`: the V slot label was truncated at 1280x720. After the fix: six cold loads gave six different spawns with no console errors; V toggles first person in one press; mouse hold/release, quick click and J all throw. **Still broken and unfixed: the snowball climbs about 2 m over 25 m and passes over students at about 3 m, so the player's own ball never hits one** (look at the launch lift and `convergeDistance` in `src/activities/snowball.ts`). Not tested: E at a bike rack, the F label, the hand with the snowball, snowed under and respawn, non-snowball damage, items 5 to 9 of the play-test list (settings migration, tour, Fun Mode in the browser, tennis, menu without a click). Smaller: on touch the health bar overlaps the Snowman button; dark ground patches on the Lower Field. Because the load bug existed on main for part of the day, "v0 ready for deploy" must not be read as playable until CI is green and someone plays it.
