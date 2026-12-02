# Phase 2 gate (REL-201) acceptance evidence

Task REL-201.1. Checked 2026-12-01 on `origin/main` 00c6edb, production build, headless Chrome 151 (`--use-angle=gl`, ANGLE Intel Mesa ARL, 24 cores), real key and touch input. `__sim.place` (the map's own teleport) is used only to reach a spot. This file does not pass the gate; the orchestrator and an independent reviewer decide.

Criteria are the Phase 2 deliverables of SPEC section 15, with the cited sections 5.1, 5.2, 5.3, 5.5, 6.3, 7.3, 7.5 and 14.1.

Probe: `node tests/gate-p2.browser.ts [section ...]` after `npm run build` (new, `tests/gate-p2.browser.ts`; prints `RESULT` lines, run log `artifacts/gate-p2-final.log`, gitignored). Existing checks run on the same build, all passed: `tests/{photo-emotes,activities,whereis,passport,hud-layout,settings-scroll,share,wayfinding}.browser.ts`, and headless copies of `ui-menu-memory` (20 cycles, heap 24.7 to 25.1 MiB, nodes 1380 to 1379, listeners flat) and `ui-quality-poses` (15 poses Low/Medium/High). `npm run check` passes. Not run locally: `npm run smoke` (CI; the CI runs for d03ef6a and 00c6edb are green per the GitHub API).

Screenshots (contact sheets, committed): `docs/gate-p2-evidence/{landmarks,weather-season-time,bike-camera,touch,ui}.jpg`. Full-size ones are in `artifacts/gate-p2/` and `artifacts/recognition/` (gitignored).

Status key: met, unmet, unverifiable.

| # | Criterion | Status | Evidence | Gaps |
|---|---|---|---|---|
| 1a | All priority landmarks incl. McIntyre are reachable and walkable around | met | 13 poses (Arts, Gates, Museum, Leacock, McLennan, Redpath Library, Burnside, Schulich, Macdonald, James, Morrice, Strathcona, McIntyre): placed, then real W for 1.5 s in 4 headings moved 4.8 to 5.1 m each. `landmarks.jpg` | "Walk around" is shallow (5 m, no circuit of each building). Molson excluded by spec. |
| 1b | Each landmark recognisable (SPEC 16.2) | unverifiable | `landmarks.jpg` shows all 13 drawn with distinct detail. I cannot do the blind match against openly licensed photos | Needs the blind reviewer step in AGENT.md. McIntyre pose `o` shows only a plain grey wall and a tower edge; it is not a recognisable view. Night summer scene is nearly black (below). |
| 2 | Bike: call (B), "E Ride" prompt, mount, ride, hop, steer, dismount | met | `bike.call` bike 1.5 m away; prompt "E Ride"; mounted; bike HUD visible; W 3 s moved 13.6 m; Space rose 0.61 m; A turned heading 48 degrees; E dismounted. `bike-camera.jpg` | |
| 2b | Believable slope response in the running game | unverifiable in game | Unit test `tests/player-bike-feel.test.ts` "feels the hill" passes. In game, four rides over the Lower Field slope (about 5 percent) all covered 10.5 to 10.7 m in 2.5 s, so speed did not visibly change; the one shorter ride (5.5 m) hit something | Needs a steeper real slope run or a speed-vs-grade log. `bike.slope` in the probe reports FAIL: its criterion could not be met on this gentle ground, not proven wrong. |
| 2c | Bike water check (SPEC 5.2) | unmet | `waterAt` returns null (`src/world/collision.ts:276`), so `inWater` in `src/player/bike.ts` can never be true in the game | See item 3c. |
| 3a | Snow, rain (and clear, overcast) presets | met | HUD Weather select: clear, overcast, rain, snow each applied (snapshot matches); rain streaks and snow visible. `weather-season-time.jpg` | Snow cosmetic-only (no effect on collision) rests on unit tests, not re-measured. |
| 3b | Water rendered | met | Fountain and stream drawn (`ui.jpg`, `water-*.png`) | |
| 3c | Water is non-enterable scenery (SPEC 5.1, 15) | unmet | Walked with real W through the centre of all three mapped bodies (Three Bares fountain, fountain at 143.9, 95.8, stream at -551, -103): the player crossed each one. `docs/architecture.md` states "`waterAt` still returns `null`" | Players and bikes can enter water. Needs blocking in collision. See work list 1. |
| 4a | Vegetation archetypes and seasonal variants | met | Autumn (orange leaves, brown grass), summer (green), winter (bare, snow) selectable and different. Two autumn screenshots with the avatar hidden and reduced motion are byte-identical (fixed seeds). Unit tests in `tests/weather-seasons.test.ts` | Density transitions "do not pop" (SPEC 16.2) has no automated or visual check beyond unit tests; unverifiable by still screenshots. |
| 4b | Day, dusk and night keep paths and avatar readable (SPEC 16.2) | unmet (weak) | `time-night.png` in summer: ground and avatar are almost black; the avatar is a faint silhouette, paths not distinguishable. Winter night not sampled | Raise night ambient or add a readable-contrast check. Reviewer to judge. |
| 5a | Character: name up to 24 | met | typed 30 chars, field holds 24; saved on blur and on Esc | |
| 5b | Character: preview, reset, persistence, look code | met (partial) | Coat teal gives look code `c.teal.<name>`; after reload coat and name restored; Reset gives red and empty name. Coat changes the in-world avatar live | No separate 3D preview with drag rotate and wheel zoom (spec 7.3): 0 canvases in the Character tab. |
| 5c | Character: body, top, hair and clothing options | unmet | Tab holds only name, coat select, look code. In-game note reads "Body, top and hair mesh options wait on a render hook" (FEAT-205.2 is [B]) | Needs render hooks in `src/render/character/`; also the note is shown to players and should go. |
| 6 | Touch controls for light exploration (SPEC 6.3) | met in emulation | Chrome mobile context 390x844, touch, coarse pointer forced: controls visible, minimap 108 px; real touch drag on stick moved 9.1 m; Jump rose 0.80 m; one-finger drag moved the camera 1.33 m; pinch changed distance 4.46 to 3.51 m; Bike long press calls (1.5 m) and tap mounts; minimap tap opens the map, tap plus Teleport moved 113 m; Settings opens. `touch.jpg` | Physical phone feel and frame rate are OPS-900.1 (unverifiable here). The bike call needs a 450 ms long press; no on-screen hint says so (label "Ride or call bike"). |
| 7 | Campus Dash (Regular): start H, HUD, any order, results, 20-run history | met | H starts; HUD "Campus Dash 0.7 s · 0/5 · Redpath Museum 4 m · Hold H to abandon"; five checkpoints visited in order 3,1,5,2,4: captured 5/5, finished, results line shown; after 22 more runs `mcgill.dash.history.v1` holds 20. `ui.jpg` | Hold-to-abandon exercised only inside the history loop. No capture-effect pixel check. |
| 8 | Performance/QA overlay | met | Backquote shows fps, p95, draws 146, tris 1.4 M, geometries, heap, quality, chunks, position; second press hides it. `debug-overlay.png` | Measured 15 to 28 fps here, 27 fps at Low, Medium and High alike while walking (p95 50 ms): no budget asserted, PERF-501 owns it. A real Intel GPU is in use, so AGENT.md does not let a frame-rate miss be waived as "no GPU". Reviewer to decide. |
| 9a | Searchable non-3D directory (`?view=directory`) | met | Search "Redpath" lists Redpath Hall, Redpath Library, Redpath Museum plus address entries; map shown. `ui.jpg` | 130 matches include street-address buildings; fine but noisy. |
| 9b | High contrast | met | High-contrast class set; focus rings and borders thicker in `high-contrast-game.png` | Not measured with a contrast ratio. |
| 9c | French UI (SPEC 7.5) | met (machine check); review unverifiable | `html lang=fr`, HUD and hint line French (`french-hud`) | UX-201.3 "review French text" needs a fluent human. |
| 9d | Dialog keyboard handling (SPEC 14.1) | met | Inactive settings and full map `hidden`; Esc opens settings with focus inside, stays inside after Tab | |
| 9e | Repeated menu/play has no leak | met | `ui-menu-memory`: 20 cycles flat | |
| 9f | Fixed-pose screenshots per quality | met | `ui-quality-poses`: 15 captured and checked | |
| 10 | Camera presets, shoulder, first person, no clipping | met | F cycles explore, cinematic, poster, ultrawide; V toggles first person; walking into the Arts wall in each preset: 0 of 160 samples with the camera inside a building. `bike-camera.jpg` | Shoulder swap checked only as "no error" (no snapshot field). |
| 11 | Discovery features in the Phase 2 task list (photo, emotes, wayfinding, passport, where-is, share, barriers) | met | Existing `*.browser.ts` all pass (photo-emotes, wayfinding, passport, whereis, share, activities incl. sled and snowball) | Barriers covered by unit tests and CI smoke only. |
| 12 | No console errors or warnings in the probe | met | 0 distinct errors or warnings across all probe pages | |

## Counts

Of 25 rows: met 19 (1a, 2, 3a, 3b, 4a, 5a, 5b, 6, 7, 8, 9a to 9f, 10, 11, 12; 5b and 6 are partial as noted), unmet 4 (2c, 3c, 4b, 5c), unverifiable 2 (1b, 2b). Phone feel and rate (OPS-900.1) and the French review are further human-only items.

## Prioritised work list

1. Make water non-enterable (rows 3c, 2c). Return a body from `waterAt` in `src/world/collision.ts` (and `src/world/propCollision.ts` pass-through) from `data/water.json`, block the player capsule and the bike (`src/player/controller.ts`, `src/player/bike.ts` already handle `inWater`), keep `teleportPlayer`, `callBike`, `share/start.ts` and `dash.ts` refusing water. Update `docs/architecture.md` line 112 and 133. Add a test that walking at each mapped body stops at its edge. Check the Three Bares prop and spawn routes still work.
2. Character body, top and hair options and a 3D preview (rows 5b, 5c): `src/render/character/`, `src/ui/characterSettings.ts`, `index.html` Character tab; remove the "wait on a render hook" text.
3. Night readability (row 4b): `src/render/environment.ts`, `weatherLight.ts`; check summer and winter night paths and avatar silhouette; add a measurable contrast check.
4. Slope evidence for the bike (row 2b): log speed against grade on a steeper path, or add a browser check on the Arts steps approach.
5. Blind recognition review with openly licensed photos (row 1b); replace pose `o` (McIntyre) in `src/render/poses.ts` with a view that shows the building.
6. Frame rate (row 8): run `npm run perf` at the three quality levels; PERF-501 decides what is waivable given a real GPU is present.
7. Touch discoverability: a hint for the Bike long press (`src/ui/touchControls.ts`, `locale.ts`).
8. Human-only: French review (UX-201.3); phone frame rate and feel (OPS-900.1).
