# Phase 2 gate (REL-201) acceptance evidence

Task REL-201.1, second run. Checked 2026-12-01/02 on `origin/main` 5080c79 plus this change (touch bike label, notes poll gated on sign-in, probe changes), production build, headless Chrome (`--use-angle=gl`, ANGLE Intel Mesa, no visible window), real key and touch input. `__sim.place` (the map's own teleport) is used only to reach a spot. This file does not pass the gate; the orchestrator and an independent reviewer decide.

The first run (25 rows: 19 met, 4 unmet, 2 unverifiable; unmet were water enterable, character options, night too dark, bike-in-water; unverifiable were landmark recognition and bike slope) is superseded by this table. Row 8 is split in two, so there are 26 rows.

Probe: `npm run build && node tests/gate-p2.browser.ts [section ...]` (sections: landmarks slope bike water weather character dash overlay perf cameras touch a11y). It prints `RESULT` lines. Logs are `artifacts/gate-p2-{a,b,c}.log` (gitignored). Changes to the probe in this run: the stream crossing is now perpendicular (the old point was off the 1.1 m stream and walked parallel to it, a probe bug, not a game bug), a bike-into-water check, and a new `slope` section.

Existing browser checks, rerun on the same build: pass (exit 0) for photo-emotes, activities, whereis, passport, hud-layout, settings-scroll, share, wayfinding, character-options, ui-quality-poses, ui-loading-redraw. `ui-social` failed on `main` and passes after the fix below. `ui-menu-memory` did not complete: see row 9e. Not run locally: `npm run smoke` (CI). CI on GitHub (public runs API, read 2026-12-02): success for 25b8ebd, 014acfc, 088d046, 3ff4f7d, 909aa32, ba81223, 2ba54ca and 8a4ecba; 5080c79 and f2c1a2b were still in progress when read. Run the CI confirm again on the pushed SHA.

Screenshots (contact sheets, committed): earlier `landmarks, weather-season-time, bike-camera, touch, ui`; new `slope-water-character.jpg` (bike on the slope, water, stream, Character tab) and `night.jpg` (night, summer and winter, three poses). Full-size ones are in `artifacts/gate-p2/` and `artifacts/night/` (gitignored).

Status key: met, unmet, unverifiable.

| # | Criterion | Status | Evidence | Gaps |
|---|---|---|---|---|
| 1a | All priority landmarks incl. McIntyre are reachable and walkable around | met | 13 poses placed, then real W for 1.5 s in 4 headings moved 4.8 to 4.9 m each | "Walk around" is shallow (5 m, not a circuit of each building). Molson excluded by spec. |
| 1b | Each landmark recognisable (SPEC 16.2) | unmet | Blind review by fresh reviewers, twice (ART-114.2, ART-115): pairing against openly licensed photos 10 of 10, then 10 of 12 with decoys, no false matches. Naming from the render alone 4 of 10, then 3 of 12 (Arts, Roddick Gates, Redpath Museum). ART-115 stays open because its naming criterion is not met. I did not repeat the blind step | The naming criterion was not relaxed by any reviewed decision. Weak: McIntyre, Strathcona, libraries, Macdonald Engineering, Schulich. See work list 2 |
| 2 | Bike: call (B), "E Ride" prompt, mount, ride, hop, steer, dismount | met | bike 1.5 m away after B; prompt "E Ride"; mounted; HUD visible; W 3 s moved 13.7 m; Space rose 0.59 m; A turned the heading 18 degrees; E dismounted | Steering is checked to a 0.3 rad threshold only |
| 2b | Believable slope response in the running game | met | `slope` section, see "Bike slope" below: flat 7.2 m/s after 3 s, uphill 14 percent 6.0 m/s (12.2 m covered), downhill 17 percent 8.4 m/s (18.4 m covered) | One slope, three runs each only once |
| 2c | Bike water check (SPEC 5.2) | met | `water.bike`: bike called, mounted, W held 3 s straight at the Three Bares fountain from 14 m: stopped at x -123.9 (centre -117) | Bike into a stream not driven |
| 3a | Snow, rain (and clear, overcast) presets | met | all four applied (snapshot matches) | Snow cosmetic-only rests on unit tests |
| 3b | Water rendered | met | fountain and stream drawn (`slope-water-character.jpg`) | |
| 3c | Water is non-enterable scenery (SPEC 5.1, 15) | met | Real W for 3 s straight at the centre of the Three Bares fountain (stopped 3.8 m before the centre), the fountain at 143.9, 95.8 (4.3 m short) and across the stream at -540, -95.7 (stopped at the bank, 0.9 m before the centre line). FEAT-214 unit tests `tests/water-collision.test.ts` | A way within 1.2 m of a stream counts as a bridge (reviewer note), the layer draws no bridge. Sledding inferred from code |
| 4a | Vegetation archetypes and seasonal variants | met | winter, autumn, summer selectable and different; two autumn screenshots byte-identical (fixed seeds) | "Density transitions do not pop" (SPEC 16.2) has no check beyond unit tests |
| 4b | Day, dusk and night keep paths and avatar readable (SPEC 16.2) | met | `tools/night-luma.ts` on this build, 3 seasons x 4 weathers x 3 poses (spawn, gates, path) = 36 rows, `tools/night-targets.ts` targets: 0 violations. Minimum ground mean 25.8 (target 24), ground p5 10.7 (9), avatar mean 80.0 (60), avatar-vs-ring contrast 12.2 (10). `night.jpg` | Margins at the minimum rows are small (contrast 12.2 vs 10). Targets come from the same task's author; a reviewer approved ART-117 |
| 5a | Character: name up to 24 | met | typed 30 chars, field holds 24; saved on blur and on Esc | |
| 5b | Character: preview, reset, persistence, look code | met | one canvas in the Character tab (live 3D preview); look code `c.teal.<name>`; reload keeps coat and name; Reset restores defaults (`tests/character-options.browser.ts` all RESULT ok) | Drag-rotate and wheel zoom of the preview not exercised by the gate probe (character-options covers the preview) |
| 5c | Character: body, top, hair and clothing options | met | selects: coat, body, top, hair, hair colour, trousers, headwear; selections persist and reset; phone layout has no horizontal overflow | Other players do not see these options yet: documented limitation, needs a look field on the wire (the other lane's protocol) |
| 6 | Touch controls for light exploration (SPEC 6.3) | met in emulation | 390x844, touch, coarse pointer: controls visible, minimap 108 px; stick drag moved 9.2 m; Jump rose 0.79 m; drag look 1.33 m; pinch 4.46 to 3.51 m; Bike long press calls (1.5 m) and tap mounts; map tap and Teleport moved 113 m; Settings opens | Phone feel is OPS-900.1. The Bike button now has the accessible label "Tap to ride, hold to call the bike" (`tests/ui-touch-bike-label.test.ts`); there is still no visible on-screen hint |
| 7 | Campus Dash (Regular): start H, HUD, any order, results, 20-run history | met | H starts; HUD "Campus Dash 0.6 s · 0/5 · Redpath Museum 4 m · Hold H to abandon"; five checkpoints in order 3,1,5,2,4: 5/5, finished; after 22 runs history holds 20 | No capture-effect pixel check |
| 8a | Performance/QA overlay | met | Backquote shows fps, p95, draws 146, tris 1.45 M, geometries, heap 345 MiB, quality, chunks, position; second press hides it | |
| 8b | Frame rate budget (SPEC 12.3) | unmet | Intel iGPU, 1280x720, walking 6 s: Low 28 fps (p95 50 ms), Medium 39 fps (p95 33 ms), High 38 fps (p95 50 ms); overlay 22 fps once. Journal: NVIDIA RTX 5060 holds 60 fps at all three; Intel High p95 67 ms at 1080p | Not waivable: a usable GPU is present, so this is a measured failure (AGENT.md). SPEC 12.3 MVP budget: Integrated-GPU Medium 45 fps (stretch 60), Desktop High 60 fps p95 under 20 ms. Medium misses 45 here; High meets it only on NVIDIA. Needs the decision in "Frame rate" below |
| 9a | Searchable non-3D directory (`?view=directory`) | met | "Redpath" gives 130 matches including Redpath Hall, Library, Museum | Noisy: street-address entries |
| 9b | High contrast | met | high-contrast class set; thicker focus rings | Not measured as a ratio |
| 9c | French UI (SPEC 7.5) | met (machine check); review human-only | `html lang=fr`, HUD and help line French | UX-201.3 needs a fluent human |
| 9d | Dialog keyboard handling (SPEC 14.1) | met | inactive settings and full map `hidden`; Esc opens settings with focus inside, stays after Tab | |
| 9e | Repeated menu/play has no leak | run in progress, not completed | `ui-menu-memory` (20 cycles): two runs both hit the time limit (400 s and 500 s) after cycle 10. Cycles 0, 5, 10: heap 25.8, 26.0, 26.2 MiB; nodes 1644 throughout; listeners 254 throughout; geometries 167; textures 24. A third run (1700 s limit) was stopped by request. The first run's 20 cycles (earlier build) were flat (24.7 to 25.1 MiB) | A full 20-cycle result on this build is missing. Each cycle now takes about 45 s (reload of the world after "main menu"), which is itself worth a look; the heap drifts about 0.04 MiB per cycle (small) |
| 9f | Fixed-pose screenshots per quality | met | `ui-quality-poses` captured and checked all poses | |
| 10 | Camera presets, shoulder, first person, no clipping | met | F cycles four presets; V toggles first person; 0 of 160 samples with the camera in a building | Shoulder swap only "no error" |
| 11 | Discovery features in the Phase 2 task list | met | photo-emotes, activities, whereis, passport, wayfinding, share, hud-layout, settings-scroll, ui-loading-redraw all exit 0 | Barriers by unit tests and CI smoke |
| 12 | No console errors or warnings in the probe | met | 0 distinct errors or warnings across the probe runs | |

## Counts

26 rows: **met 23** (1a, 2, 2b, 2c, 3a, 3b, 3c, 4a, 4b, 5a, 5b, 5c, 6, 7, 8a, 9a, 9b, 9c, 9d, 9f, 10, 11, 12; row 6 is emulation only), **unmet 2** (1b, 8b), **not completed 1** (9e), **unverifiable 0**. Human-only, not in these counts: phone feel and frame rate (OPS-900.1) and the French review (UX-201.3).

## Bike slope (row 2b)

A real steeper slope, toward the mountain: the north-west flank, found by scanning the pack's terrain for a clear straight climb with no water or building: from (-580, -170) to (-608, -198), 40 m, about 15 percent (the earlier test ground was about 5 percent). Real keys: walk 0.3 s along the slope to face it, B, E, hold W for 3 s, sample position every 0.25 s. Flat control: a level 40 m run from (-300, -270) due west.

| Run | Grade measured | Covered in 3 s | Speed per 0.25 s (m/s) | Last second mean |
|---|---|---|---|---|
| flat | 0 percent | 15.5 m | 0.6 1.7 3.0 3.9 5.1 5.5 6.1 7.0 6.8 7.1 7.7 7.3 | 7.2 |
| uphill | +14 percent | 12.2 m | 0.4 1.3 2.1 2.8 3.7 4.2 4.7 5.5 5.6 5.9 6.5 6.3 | 6.0 |
| downhill | -17 percent | 18.4 m | 0.7 2.5 3.6 5.3 5.6 7.3 7.4 7.8 8.0 8.6 8.7 8.2 | 8.4 |

The probe's pass test is: uphill and downhill grade above 8 percent, uphill at least 1 m/s slower than flat, downhill at least 1 m/s faster. It passes. `slope-water-character.jpg` shows the ride (HUD 29 km/h). Along the way: B puts the bike beside the player on the avatar's facing, not the camera yaw, so the first attempt rode the wrong way; the probe now walks first.

## Frame rate (row 8b): what the budget says and what to decide

SPEC 12.3 MVP: Desktop High 60 fps with p95 frame under 20 ms; Integrated-GPU Medium 45 fps (stretch 60); supported mobile Low 30 fps. On this machine the Intel iGPU gives 28 to 39 fps at every quality with p95 33 to 50 ms, and Medium is not faster than High, so quality levels do not buy headroom on this GPU (journal: Low barely helps with the pixel look on). The NVIDIA GPU meets the Desktop High budget. AGENT.md allows waiving only checks that need hardware the machine lacks; this machine has the Intel GPU, so the integrated-GPU Medium budget (45 fps) is a measured failure and is not waived here. I did not change a budget.

Proposal, needs a `#decision` reviewed by a fresh agent, reversible: either (a) keep the SPEC budget and make Medium and Low really cheaper on integrated graphics (render scale, shadow cadence, the pixel pass; PERF-101 and PERF-501.3), or (b) restate "integrated GPU" in SPEC 12.3 as a named reference part and resolution and record the Intel Arrow Lake iGPU at 1080p as below the line, with the owner's agreement, shipping with the miss disclosed. Option (a) is the default; (b) is a scope change and must not be taken silently. A real phone and a 60 Hz display remain OPS-900.1.

## Other findings fixed in this run

- `ui-social` browser test failed on `main`: with online features on but nobody signed in, the game fetched `/api/notes?x=..&z=..` every 5 s, sending the player's position, while the dialog promises one health check. Fix: notes are fetched only with a session (`src/main.ts`). The test is the failing-first check.
- The touch Bike button label did not say a long press calls the bike. Fixed with a failing-first test (`tests/ui-touch-bike-label.test.ts`).

## Prioritised work list for Phase 2

1. Frame rate on integrated graphics (8b): decide (a) or (b) above, then PERF-101.5 and PERF-501.3: cheaper Medium and Low on the Intel iGPU, then re-run `npm run perf` and `perf:route`.
2. Landmark naming (1b, ART-115): Strathcona, McIntyre, the libraries, Macdonald Engineering and Schulich; or a reviewed decision that pairing against photos is the criterion.
3. Finish the 20-cycle `ui-menu-memory` run (9e) on this build and find out why each main-menu cycle now takes about 45 s.
4. Review and merge-ready checks: a fresh independent reviewer of this table, and the CI result of the pushed SHA.
5. Online peers do not show character options (needs a look field on the wire, other lane).
6. A visible on-screen hint for the Bike long press (`src/ui/touchControls.ts`); a way within 1.2 m of a stream counts as a bridge but none is drawn.
7. Smaller checks: shoulder swap snapshot field, density-transition check, drag-rotate and wheel zoom of the character preview, contrast ratio for high contrast.
8. Human-only: phone feel and frame rate (OPS-900.1), French review (UX-201.3).
