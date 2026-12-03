# Old agent worktree audit

Audit of 14 early-phase `worktree-agent-*` branches against main. Method: `git log origin/main..<branch>` and the three-dot diff stat, then a check that each file the branch added exists on main. `git cherry` reports these commits as not on main only because main re-implemented the work in a newer form. Nothing was overwritten. The old worktrees were left untouched.

Result: 14 of 14 already on main, 0 rescued, 0 partly rescued. A rescue would only have risked regressing main's budgets, look layers or goldens.

| Branch (worktree-agent-...) | What it had | On main already? (proof) | Verdict |
| --- | --- | --- | --- |
| a02c313f5b65e1710 | Stairs walk, McLennan/Redpath libraries, Arts, Leacock, Museum, Gates, facade kit, ground, snow, sky, props | `src/render/landmarks/{libraries,leacock,museum,arts,gates,stairs}.ts`, `src/render/facades/`, `src/render/layers/ground/`, `skyBackdrop.ts`, `tests/stair-walk.test.ts`, `tests/landmarks.test.ts` | Dropped: superseded by newer main versions |
| a288d8df42555c08c | OSM props: trees, furniture, lamps, collision | `src/render/props/`, `src/world/propCollision.ts`, `tests/props.test.ts`, `tests/prop-collision.test.ts`, `tests/prop-trap.test.ts`, `tools/pipeline/props/`, `data/reports/osm-props.md` | Dropped: on main, main's version is newer |
| a4db6119cded36649 | landmark-triangles perf (skip buried slab back faces) | No diff against main; already merged. `tools/landmark-triangles.ts`, `tests/triangle-budget.test.ts` | Already merged |
| a6555703c7bf5e34f | Outer terrain, geometry review gate | `src/pack/outerPack.ts`, `tools/pipeline/{fetch-outer-terrain,geometryReport,qualityReport,outputs}.ts`, `data/reports/geometry-review.md`, `docs/provenance/hrdem-outer.json` | Dropped: on main |
| a6f5e77738f0cea4f | Montreal facade kit, seeded facade styles | `src/render/facades/{atlas,geometry,hash,material,style}.ts`, `tests/facades.test.ts`, `tools/facade-tags*.ts`, `docs/provenance/facade-osm-tags.json` | Dropped: on main |
| a6fbe41fc59510182 | Winter student avatar, smoke checks, snow, props, pixel look | `src/render/character/`, `tests/player-avatar-clips.test.ts`; `tools/smoke.ts` has the avatar checks (winter-student, clips) | Dropped: on main |
| a9136f565f85987af | Walk on drawn stair treads | `tests/stair-walk.test.ts`, `src/render/layers/ground/stairs.ts`, `src/world/collision.ts` | Dropped: on main |
| a92812f4cbce83c27 | fix/red-tests: camera far plane, surface heights test | No diff against main; `src/render/cameraFar.ts`, `tests/far-plane.browser.ts`, `tests/surface-heights.test.ts` | Already merged |
| a97e7d9da7f40b86e | Pixel look, Display setting, frame time docs | `src/render/layers/{pixel,pixelMath}.ts`, `tests/render-pixel.test.ts`, `tests/ui-display-settings.test.ts`, `tools/measure-pixel.ts`, `data/reports/pixel-performance.md` | Dropped: on main |
| aaf33a7ae630a07a3 | Weather, mapped water, seasons, grass | `src/render/layers/{water,rain,grass}.ts`, `src/render/weatherLight.ts`, `tests/weather-seasons.test.ts`, `tests/water-collision.test.ts`, `tools/pipeline/water/` | Dropped: on main |
| aafe34da7d923357e | Photo mode, emotes, photo key test | `src/photo/`, `src/emotes/`, `tests/photo-camera.test.ts`, `tests/emotes.test.ts`, `tests/photo-emotes.browser.ts` | Dropped: on main |
| ab3ce95407e85db34 | Performance and camera-move reports | `tools/perf-report.ts`, `tools/perf-pan.ts`, `tools/perf/`, `tests/perf-tools.test.ts`, `data/reports/performance.md`. Main has extra tools the branch lacks (passes, leaks, profile, script) | Dropped: main is a superset |
| acab2e1af5e782fe1 | Staged loading, cull cells, warm shaders | `src/render/progressive/`, `src/render/warmup.ts`, `src/render/compile.ts`, `tools/build-cull-cache.ts`, `tests/progressive*.test.ts`, `tests/cull-cache.test.ts` | Dropped: main is newer (progressive loading) |
| ade1f1125396903bb | Snowbanks, roof snow, snowfall, footprints, crisp ground | `src/render/layers/{snowbanks,roofSnow,snowfall,footprints}.ts`, `src/render/layers/ground/`, `tests/ground-layers.test.ts` | Dropped: on main |

Old-branch variants of shared files (for example `tools/perf/*`, `props/rules.ts`) are older than main's. Taking them would regress main.

## Local and remote branches still ahead of main, 2026-12-03

Method: `git cherry origin/main <branch>` and `git log origin/main..<branch>`, then a look at what each adds. These branches are old (their diff against main is 490 to 620 files, so taking them whole would regress main). Nothing was deleted; the branches stay as references.

| Branch | What it has | On main? | Verdict |
| --- | --- | --- | --- |
| `landmarks/towers` | McConnell tower, McIntyre rework, Burnside Hall rework (3 commits, 25 h old) | Yes: main's `f2f0d53` ("adopt the second tower models") took its final tree; `burnside.ts` is byte-identical, and main's `mcconnell.ts` and `mcintyre.ts` are newer (chamfered wedge, louvred vents) | Not taken: a cherry-pick would undo later edits. Only the working poses w1 to w3, m1, m2, b1, b2 in `src/render/poses.ts` are unmerged and not needed |
| `feat225-mine` | Early FEAT-225 snowman builder and an 11-stop tour (4 commits) | Main has its own FEAT-225 (`src/winterfun/`, eight stops) | Superseded design, not taken. The 11-stop tour text is a different design; revisit only if the owner wants more stops |
| `feat/tennis-221-duplicate`, `tennis-backup` | Earlier tennis (FEAT-221) and a wip local backup | Main has tennis in `src/activities/tennis/` | Superseded, not taken |
| `feat/tennis-221` | One docs commit about the tennis key | Same patch is on main | Nothing to take |
| `integ/landmarks-v1` | Merge of early landmark branches (12 commits) | Main kept its own models (the last commit says so) | Superseded, not taken |
| `backup/local-reference-images` | McGill landmark reference images and a spec line about tennis | `docs/assets/` is not on main | Not taken: the images have no recorded license (AGENT.md: unclear license, do not use). Needs the owner or a license record first |

This check compared commits and file lists, not every line of every old file.
