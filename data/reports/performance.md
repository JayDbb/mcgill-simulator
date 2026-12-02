# Performance report (PERF-501, PERF-101.3-.5, ART-102.2, ART-102.5)

Measured by hand on 2026-12-01. Not reviewed. **Partial:** measuring stopped when another run needed the machine. This file is not generated.

## Tools

- `npm run perf` builds, then runs `tools/perf-report.ts`: cold load, fixed views (12 spots, weathers and seasons; 720p and 1080p; High, Medium and Low; pixel look on and off) and a fixed 2,768 m route over mapped ways, with draw calls, triangles and memory. `node tools/perf-report.ts load views` runs single parts. `ROUTE_MINUTES=10 ROUTE_SPEED=6` repeats the route for PERF-101.4.
- `npm run perf:pan` runs `tools/perf-pan.ts` (ART-102.2).
- Chrome is **headless by default** (real GPU, `--use-angle=gl`, 60 Hz pacing). **`HEADED=1` is an explicit opt-in: it opens visible windows, so ask whoever is at the machine first.** `GPU=nvidia` selects the NVIDIA card. A software renderer stops the run. Do not run beside `tools/smoke.ts`.
- Each view row records the load, the Intel clock and the share of the Intel GPU used by other programs (`otherGpu`). The last was added **after** the baselines below. The headless default was also set afterwards and **the tools have not been run since that change**.
- Output goes to `artifacts/perf/` (not committed).
- The developer overlay (backquote) now also shows JS heap, quality, shadow cadence and visible world chunks, which completes the SPEC 12.4 list. Not checked in a browser.

## Conditions

- 24-thread laptop, Linux 7.0, Chrome 151.0.7922.173, **headed** (these runs predate the headless default) on a 165 Hz display, so frame intervals step by 6.06 ms. Device scale factor 1, frame cap off. Power profile **power-saver** (not changed).
- Intel: `ANGLE (Intel, Mesa Intel(R) Graphics (ARL), OpenGL 4.6)`. NVIDIA: `ANGLE (NVIDIA ... GeForce RTX 5060 Laptop GPU, OpenGL ES 3.2)`, through ANGLE's `gl-egl` backend; with `gl`, a headed offload window fell back to SwiftShader.
- Build: `4143843` plus this change's overlay, test hook and frame-time fix. Rendering is otherwise unchanged.
- Load (1 min): NVIDIA baseline 2.3-3.8; Intel baseline 1.2-2.8.
- The desktop was in use. **Another project's jobs used about 72% of the Intel GPU** when checked at 13:26. Intel runs before and after the baseline gave GPU times for one view that differed by up to 3x. The Intel baseline (13:09-13:22) was consistent between settings, but other GPU use was not recorded during it, so treat Intel timings as indicative.
- Times are ms, median / p95 / p99, pooled over the 12 views, 240 frames each, one round, standing still. GPU time is a timer query around the game's frame callback; it leaves out compositing.

## Views, NVIDIA RTX 5060

| Size | Quality | Look | Frame interval | GPU | Max draws | Max triangles |
|---|---|---|---|---|---:|---:|
| 720p | High | on | 6.1 / 6.2 / 12.1 | 1.23 / 1.81 / 2.11 | 135 | 1,271,753 |
| 720p | High | off | 6.1 / 12.2 / 12.2 | 1.81 / 2.58 / 5.86 | 149 | 1,271,766 |
| 720p | Medium | on | 6.1 / 6.2 / 12.2 | 1.18 / 1.68 / 1.96 | 135 | 1,271,753 |
| 720p | Medium | off | 6.1 / 12.2 / 12.2 | 1.76 / 2.59 / 5.84 | 149 | 1,271,766 |
| 720p | Low | on | 6.1 / 6.2 / 12.1 | 1.20 / 1.69 / 1.87 | 135 | 1,271,753 |
| 720p | Low | off | 6.1 / 12.2 / 12.2 | 0.64 / 1.70 / 2.10 | 134 | 1,271,751 |
| 1080p | High | on | 6.1 / 12.1 / 12.2 | 1.34 / 1.90 / 5.01 | 135 | 1,271,753 |
| 1080p | High | off | 12.1 / 18.2 / 24.2 | 2.37 / 5.90 / 6.85 | 149 | 1,271,766 |
| 1080p | Medium | on | 6.1 / 12.2 / 12.2 | 1.32 / 1.89 / 2.30 | 135 | 1,271,753 |
| 1080p | Medium | off | 12.1 / 18.2 / 24.3 | 2.30 / 5.69 / 6.67 | 149 | 1,271,766 |
| 1080p | Low | on | 6.1 / 12.1 / 12.2 | 1.27 / 1.86 / 4.81 | 135 | 1,271,753 |
| 1080p | Low | off | 12.1 / 18.2 / 24.2 | 0.83 / 2.08 / 3.99 | 134 | 1,271,751 |

## Views, Intel integrated

| Size | Quality | Look | Frame interval | GPU | Slowest view: frame p95 |
|---|---|---|---|---|---|
| 720p | High | on | 12.1 / 18.2 / 24.2 | 9.81 / 12.94 / 17.59 | spawn 18.3 |
| 720p | High | off | 12.2 / 18.2 / 24.3 | 11.09 / 14.63 / 18.84 | spawn 18.3 |
| 720p | Medium | on | 12.1 / 18.2 / 18.3 | 9.20 / 13.44 / 16.63 | gates 18.2 |
| 720p | Medium | off | 12.1 / 18.2 / 24.2 | 10.65 / 14.30 / 18.78 | spawn 18.3 |
| 720p | Low | on | 12.1 / 18.2 / 18.3 | 9.09 / 12.58 / 16.54 | libraries 18.2 |
| 720p | Low | off | 12.1 / 18.2 / 24.2 | 9.34 / 12.61 / 17.20 | libraries 18.3 |
| 1080p | High | on | 18.1 / 18.3 / 24.3 | 10.76 / 13.92 / 18.65 | spawn 24.2 |
| 1080p | High | off | 24.2 / 30.3 / 30.4 | 18.00 / 22.62 / 27.94 | spawn 30.4 |
| 1080p | Medium | on | 18.1 / 18.3 / 24.3 | 10.87 / 14.12 / 19.24 | spawn 24.2 |
| 1080p | Medium | off | 18.2 / 24.3 / 30.3 | 14.22 / 18.04 / 24.69 | spawn 24.3 |
| 1080p | Low | on | 18.1 / 18.3 / 24.3 | 10.17 / 13.32 / 17.84 | spawn 24.2 |
| 1080p | Low | off | 18.2 / 24.2 / 24.3 | 12.11 / 15.61 / 20.69 | spawn 24.3 |

- **ART-102.5:** the pixel look lowers GPU time, most at 1080p (Intel High p95 13.9 on, 22.6 off; NVIDIA 1.90 on, 5.90 off). Pixel look off at High and Medium also runs bloom and FXAA, so "off" is not only the larger canvas.
- Heaviest spots by draw calls and triangles: spawn, gates and libraries (up to 135 draws and 1.27 million triangles with the look on). Rain, summer, autumn and night views drew no more.
- **Chunk culling (PERF-501.2):** distance culling kept 96-105 of 111 cells at these spots, before three's frustum test. No run with culling off was made, so its gain is unmeasured.

## Load (cold cache, localhost, 1080p, three runs per GPU)

- Title first paint 272-936 ms. Play enabled at 7.0-7.9 s (an independent run measured 7.80-7.91 s).
- Compressed: world pack 0.30 MiB, game JS and CSS 0.27 MiB, props 0.02 MiB.
- Long tasks after the title paints: several over 100 ms in every run, the longest 3.8-4.3 s, then about 1.3 s, then several of 0.3-0.4 s (one Intel run did not record the longest). After Play was enabled, none over 100 ms in these three-second windows.

## Route and memory (one early run, weak evidence)

Intel, 720p, High, 231 s at 12 m/s, from the first version of the tool on the unmodified build, 12:42-12:50, load 1.4-3.6. Other GPU use was not recorded, and this was a period of unstable timings. Use the memory and counts, not the times.

| Look | Frame interval | Max draws | Max triangles | Long tasks > 100 ms | JS heap | Tab PSS | GPU process PSS | Textures + render buffers | Vertex buffers |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| on | 18.2 / 42.4 / 48.5 | 142 | 1,322,192 | 0 | 157 MiB | 210 MiB | 129 MiB | 45 MiB | 138 MiB |
| off | 18.2 / 48.4 / 72.7 | 156 | 1,321,349 | 0 | 158 MiB | 214 MiB | 121 MiB | 63 MiB | 138 MiB |

14 and 13 of about 11,000 route moves were refused by teleport. The browser does not report GPU memory: texture and buffer figures add up the sizes the game allocates, without the canvas buffers or driver overhead. In the view runs the largest figure seen for textures was 82 MiB and for render buffers 16 MiB (1080p Medium, look off).

## Camera-move stability (ART-102.2)

**Rerun 2026-12-01 with a saved still-camera control.** Intel GPU (ANGLE, Mesa ARL), on `origin/main` `4f2a460` (the later Low-profile change leaves High as it was), headless Chrome with `--use-angle=gl`, no window, 1280x720 screenshots (credits bar cropped), High, Reduced motion on (snow and clouds held), five poses (`vista`, `gates`, `path`, `mountain`, `downtown`), pixel look on and off, 60 consecutive frames per row. Moves: **still** (the control: the camera never moves), **turn** (0.1 art pixel per frame, at 360 lines) and **sidestep** (0.01 m per frame). The camera depends only on the frame number. Machine load average was 4-28 during the runs (`uptime` at start 10.5; recorded per row in the JSON); frame content does not depend on load, and a 30-frame and a 40-frame repeat of the same rows gave the same numbers to the last digit. The tool is `npm run perf:pan` (`MOVES`, `LOOKS`, `POSES`, `QUALITIES`, `FRAMES`, `STILL`, `TAG` and `EXTRA` select a part; `TAG=x` writes to `data/reports/shimmer-x/`). NVIDIA, Low and Medium were not rerun.

Saved for a reviewer in `data/reports/shimmer/`: `intel-metrics.json` (every row, with the number of visibly changed pixels in each frame pair, so the control can be checked frame by frame) and 20 annotated crops, `intel-<pose>-<look>-<move>.png`. A crop is 128x72 pixels of frame 0 enlarged 4 times, with a yellow frame; **red marks a pixel that flickered at least once in the 60 frames**. It is the block of the turn with the most flicker, and the still crop is the same block, which stays free of red. Pixels that never flickered keep their grey. In the densest blocks red covers nearly everything, so read the crops for where, not how much. Raw frames are not committed (`artifacts/perf/pan/` has those of `vista`, on this machine only).

**Noise floor (the control): zero.** In all 10 still rows (5 poses, look on and off) not one pixel changed between any two frames: mean change 0, stepping 0 %, flickering 0 %. The renderer is deterministic for a fixed camera, so with Reduced motion on nothing but camera movement changes the picture, and everything below is real movement-caused change. (A control that is exactly zero cannot show how noisy a real display or a different GPU is; see the human list.)

Means over the five poses (percent of pixels per frame; "edge" scores only pixels beside a luma step over 24 in frame 0, 7-19 % of the picture):

| Move | Look | Mean change /255 | Stepping by more than 16, % | Flickering (step undone within 3 frames), % | Edge stepping, % | Edge flickering, % |
|---|---|---:|---:|---:|---:|---:|
| still (control) | on | 0 | 0 | 0 | 0 | 0 |
| still (control) | off | 0 | 0 | 0 | 0 | 0 |
| turn | on | 1.027 | 2.354 | 0.594 | 8.09 | 2.32 |
| turn | off | 1.231 | 2.024 | 0.564 | 7.33 | 2.33 |
| sidestep | on | 0.496 | 1.103 | 0.248 | 4.00 | 1.02 |
| sidestep | off | 0.591 | 0.915 | 0.200 | 3.56 | 0.95 |

Per-pose rows are in `intel-metrics.json`. The turn flicker per pose, look on / off: vista 0.50 / 0.50, gates 0.54 / 0.63, path 0.71 / 0.59, mountain 0.53 / 0.46, downtown 0.70 / 0.65 (percent of all pixels).

**How much is real.** All of it is above the control, but that is trivial: a moving picture changes. What is not trivial is the flicker: at 0.1 art pixel per frame an edge that is simply crossing a pixel steps once and stays, so a step that is undone within 3 frames (0.3 pixel of travel) is crawling. By that measure 0.5-0.7 % of all pixels per frame, and 2.3 % of edge pixels, crawl during the turn, and 0.2-0.25 % (1 % of edge pixels) during the slow sidestep. That is real, but whether it is *visible* is not settled by a score: a reviewer must look (below). **Findings against the earlier claim:** the pixel look is **not** worse; it is about the same. Flicker with the look on against off: turn means 0.594 against 0.564 % (+5 %), sidestep means 0.248 against 0.200 % (+24 %), and by pose from 13 % lower (`gates` turn) to 19 % higher (`path` turn), so the look neither clearly helps nor clearly hurts, and the earlier one-pose reading ("20-27 % more stepping, 8-20 % more flicker") does not generalise. Stepping is counted per screen pixel and the look draws each art pixel 2x2 screen pixels, so look-on counts are inflated 4 times per art pixel against look-off for the same real change; compare the two looks only roughly. The look does lower the mean change (1.03 against 1.23).

**Where it comes from.** The flicker is not spread over the picture. In the `vista` frames over 95 % of the flicker is in screen rows 240-420, the buildings, trees and treeline; none is in the flat snow (rows 480+) or the sky. Hiding parts of the scene in the page (a temporary hook, removed again) on `downtown` and `path`, turn, look on, 30 frames:

| Hidden | downtown flicker % | path flicker % |
|---|---:|---:|
| nothing | 0.697 | 0.695 |
| all trees (props-maple, elm, spruce, oak) | 0.229 | 0.578 |
| all props (trees, lamps, benches, signs) | 0.170 | 0.567 |
| buildings and roof snow | 0.931 (the mountain behind shows) | 0.359 |
| ground, paths, curbs, stairs, snowbanks | 0.746 | 0.720 |
| sky and backdrop | 0.697 | 0.695 |
| window openings off (shader switch) | 0.666 | 0.691 |
| wall texture flat (shader switch) | 0.732 | 0.489 |

So: bare trees (twigs 2-10 cm thick, far thinner than an art pixel beyond 20 m, drawn with 4 samples) are about two thirds of the flicker on `downtown`; on `path` the buildings (roof edges, wall courses) are about half and trees little. Ground, sky and the window lights are not the cause (the window grid itself added nothing; they step as edges, not flicker). The camera is not snapped and has no sub-pixel jitter, shadows are static (fixed sun camera) and the pass changes nothing with time, so none of those is the cause; edges from depth are simply thinner than the sampling.

**A fix was tried and reverted.** A vertex-shader widening of every limb thinner than one art pixel to one pixel (a `radial` attribute in the prop kit, tests written first) lowered the turn flicker with the look on from 0.594 to 0.531 % (-11 %; `downtown` 0.696 to 0.577, `path` 0.705 to 0.667), left the look off unchanged (0.564 to 0.569 %) and the control at zero (rows in `data/reports/shimmer-widen-try/intel-metrics.json`, one crop). The screenshot showed the distant crowns visibly darker and heavier. A change to the look for an 11 % gain in a score that is not shown to be visible was not worth keeping, so it is **not in the code**. Not tried: a distance LOD that drops the finest twigs, coarser far trees, 8 samples (the MSAA step at this contrast is above the 16-level threshold even then), an art decision to give distant crowns a flat silhouette. These are for whoever owns the look.

**Verdict: ART-102.2 stays open on the numbers.** The control is saved and zero; flicker during a turn is real and measured, concentrated in trees and building edges, and not made worse by the pixel look; nothing was fixed. It cannot be approved or rejected from a score.

- A person should still watch, on a real screen at normal size, turning and walking slowly: bare tree twigs near and far (the main source), roof edges against the sky and the treeline of Mount Royal, lamp posts and lamps, window grids and mullions on the large facades, distant paths and curbs. Also with snow falling and rain, in summer grass, on Low and Medium, on NVIDIA and a phone, and with a display scale other than 1: none of these were captured here (Reduced motion holds snow and clouds). A real display adds its own scaling and pacing, which the zero control cannot show. Dithering stays off by default and was not measured.

## SPEC 12.3 budgets

| Budget | Target (stretch) | Result |
|---|---|---|
| Title render | < 4 s (2.5) | Met on localhost: 0.27-0.94 s. Broadband unverified |
| Play-ready | < 8 s (5) | Close to the limit on localhost: 7.0-7.9 s, 8 s budget. Stretch missed |
| Core packs | < 8 MiB (5) | Met, with stretch |
| JS + CSS | < 1.5 MiB (900 KiB) | Met, with stretch |
| Desktop High | p95 < 20 ms (16.7) | NVIDIA standing still: met with the look on (pooled p95 6.2-12.1 ms) and off (up to 18.2 ms; stretch missed at 1080p). Moving: unverified |
| Integrated Medium | 45 fps (60) | **Unverified.** Standing still, look on: median interval 12.1 ms (720p) and 18.1 ms (1080p), slowest view p95 24.2 ms. Look off at 1080p: median 18.2, p95 24.3 ms. The only route run was High and under unknown GPU contention |
| Mobile Low | 30 fps (45) | Unverified: no phone |
| Long tasks after title | none > 100 ms (50) | **Missed:** up to 4.3 s while loading |
| Draw calls, Medium | < 450 (300) | Met with stretch at the sampled views (at most 149) |
| GPU texture memory, Medium | < 512 MiB (384) | Estimate far below (at most about 100 MiB textures and render buffers, plus 138 MiB vertex buffers). Real GPU memory unverified |
| Tab working set | < 700 MiB (500) | About 340 MiB (tab plus GPU process) in the one 720p High route run. Other settings and the 10-minute run unverified |

## Gaps and findings

- **PERF-501.3 is not met.** With the default pixel look, Low changes only the shadow cadence: Intel GPU p95 12.58 ms Low against 12.94 High at 720p, and 13.32 against 13.92 at 1080p. With the look off at 1080p, Low does help (15.61 against 22.62). No quality level changes pixel scale, prop distance, snow or grass. Nothing was changed, because a change could not be measured before and after. A cost breakdown was started and discarded because of GPU contention.
- **PERF-101.5 is open.** The long load tasks come from building the world on the main thread in large synchronous steps. No small fix was measured.
- **Fixed, found by reading the code, not measured:** under a frame cap, the layers, the FPS readout and the overlay were given only the last animation-frame interval, not the time since the last drawn frame. On a display faster than the cap, snow and other layer animation would run slow and the frame rate would read high.

## Not measured

The route on NVIDIA; any route at 1080p, Medium or Low; the 10-minute route and its warnings and memory; moving-camera frame times without contention; headless runs of the final tools; the GPU cost breakdown; any Low improvement; chunk culling on against off; the pan capture on NVIDIA, Low and Medium; the new overlay lines and the frame-cap fix in a browser; the balanced or performance power profiles; phones, other browsers and device scale factors other than 1; `npm run smoke` on this change.

## Independent check, 2026-12-01

An independent reviewer re-ran `perf-report load` headless on the Intel GPU: play-ready 7.80-7.91 s, longest load task 4.25-4.28 s. The developer overlay shows fps, p95, draws, heap, quality, shadow cadence and chunks in a browser. Route, views and pan parts of the tools were not re-run then. The pan part was rerun later the same day with a saved still-camera control (see Camera-move stability).

## Load and Low fixes, 2026-12-01 (PERF-101.5, PERF-501.3)

Headless Chrome 151, `--use-angle=gl`, Intel `Mesa Intel(R) Graphics (ARL)` (the NVIDIA card was used only for the second table). **The machine was shared**: `uptime` 1-minute load was 5-14 for every number below, and another program used 40-68% of the Intel GPU during most view runs. Treat Intel view timings as weak evidence.

### Load (`perf-report load`, 1080p, cold cache, three runs, run 1 of each set is a cold browser start)

| Build | Load at start | Title paint | Play-ready | Longest task after title | Tasks over 100 ms |
|---|---|---|---|---|---:|
| origin/main `4f2a460` | 12.9-14.4 | 264-424 ms (cold run 8.4 s) | 7.7-7.9 s (cold 11.4 s) | 4.3 s | 6 |
| this branch | 7.5-8.8 | 180-424 ms (cold run 2.9 s) | 4.7-5.6 s (cold 7.8 s) | 0.28 s | 9-10, all 105-282 ms |

Profile (Chrome sampling profiler, 1080p) of the old load: `taken` in the stair-wall landmark (`pointInRings` against every building for every probe) 1.0-1.4 s, the landmarks built three times (collision, ground, facades), `triangle`/`vertex` array spreads about 1.5 s, then whole layers in one task (ground 1.1 s, snowbanks 0.7 s, facades 0.5 s, roof snow 0.4 s), the first still frame compiling every shader in one draw, and the chunk split 0.5 s. Fixed by: bounding boxes and a per-flight candidate list; one landmark build shared while loading; plain pushes; `core/slice.ts` steps for landmarks, facades, ground surfaces and details, snowbanks, roof snow and the chunk split (each yields to the event loop after about 8 ms); `compileAsync` before the first title frame; a yield between the GL context and the scene. Each layer now records a `layer:<name>` performance measure.

**Still over budget:** about ten tasks of 105-280 ms remain (one start task of building the scene and context, the sky layer, the tail of the facade merge and ground uploads, the chunk split of the largest mesh, the forced warm-up frame). Play-ready meets the 8 s budget and, on warm runs, the 5 s stretch at 4.7-5.1 s on a busy machine. The "none over 100 ms" budget is **not met**.

### Quality levels (`perf-report views`, 1280x720, pixel look on, spawn / lawn / libraries)

Low now means: no sun shadows (no shadow pass), at most 270 internal lines (High 480), the haze and draw distance at 0.55, paint and curbs beyond 180 m left out, props drawn out to half their distances, 35% of the snowflakes, 2x multisampling (High 4x). Medium sits between. High is unchanged (a test pins it). The settings are in `qualityProfile` (`src/ui/displaySettings.ts`).

| Measured (Intel, 3 spots) | High | Low |
|---|---:|---:|
| Canvas | 640x360 | 427x240 |
| Draw calls | 136 / 104 / 130 | 118 / 88 / 112 |
| Triangles | 1.27 M / 0.99 M / 1.25 M | 1.02 M / 0.73 M / 0.99 M |
| Render buffers + textures | 7.9 + 36.6 MiB | 2.0 + 28.1 MiB |

GPU time, three interleaved rounds: NVIDIA RTX 5060 median 0.59-0.73 ms High, 0.44-0.59 ms Low (about 20% less; load 8-15). On Intel the other program's use made High 19-54 ms and Low 13-47 ms median; the least contended pairs (under 12% other use) were 19.0 / 26.6 ms (High spawn, median / p95) against 15.2 / 23.4 ms (Low spawn), about 20% less. **Not verified:** Low restoring an integrated-GPU frame rate cleanly, at 1080p, or in motion. Re-run `QUALITIES=high,low VIEWS=spawn,libraries,lawn node tools/perf-report.ts views` on an idle machine.

## ART-114.3: 1080p views at the look gate (2026-12-01)

Run by `GPU=<card> SIZES=1920x1080 LOOKS=on QUALITIES=high,medium,low node tools/perf-report.ts views` (headless Chrome 151, `--use-angle=gl`, 60 Hz pacing, 240 frames at each of the 12 views, one round, standing still). Build `00c6edb`. Budgets unchanged. Output was `artifacts/perf/{intel,nvidia}-art114.json` (not committed).

Conditions: `uptime` load average 2.6-3.8 during all runs (below the limit of 6, so no re-run was needed for load). The Intel GPU was **not idle**: the tool recorded other programs using 13-57% of it (up to 84% in the NVIDIA runs, where Intel was only the desktop's card). The Intel numbers therefore include contention and are indicative, not clean. Power profile not changed.

Times in ms, median / p95 / p99, pooled over the 12 views.

| GPU | Quality | Frame interval | GPU time | Max draws | Slowest view (GPU p95) |
|---|---|---|---|---:|---|
| NVIDIA RTX 5060 | High | 16.7 / 16.7 / 16.8 | 0.75 / 1.50 / 4.10 | 139 | gates 2.14 |
| NVIDIA RTX 5060 | Medium | 16.7 / 16.8 / 16.8 | 0.91 / 1.47 / 1.78 | 134 | spawn 1.68 |
| NVIDIA RTX 5060 | Low | 16.7 / 16.8 / 16.8 | 0.86 / 1.36 / 1.55 | 124 | libraries 1.49 |
| Intel integrated (ARL) | High | 33.4 / 66.7 / 83.3 | 30.17 / 44.42 / 69.12 | 139 | arts 69.12 |
| Intel integrated (ARL) | Medium | 50.1 / 133.4 / 166.6 | 42.51 / 115.94 / 140.62 | 134 | libraries-night 147.45 |
| Intel integrated (ARL) | Low | 50.0 / 116.7 / 150.0 | 41.51 / 101.57 / 122.44 | 124 | spawn 131.92 |
| Intel, High re-run | High | 50.0 / 83.3 / 83.4 | 38.98 / 63.82 / 68.17 | 139 | spawn 70.92 |

Reading, honestly:

- **NVIDIA:** 60 fps held (the headless pacing is 60 Hz, so 16.7 ms is the ceiling here, not a measurement of headroom). GPU time stays near 1-2 ms.
- **Intel: this is a failure against 60 fps at 1080p, and it is slower than the earlier baseline above** (High p95 frame 18.3 ms, GPU p95 13.9 ms, measured headed). The re-run reproduced it (frame p95 83 ms). Medium and Low were not faster than High; that ordering is odd and probably reflects the contention noted above, so it is not evidence about the presets. Whether the slowdown is the build (newer content since the baseline, 139 draws and 1.35 million triangles at spawn) or the other GPU load, or the change from headed to headless, was **not separated**. No fix was attempted and no budget was changed.
- Draw calls (at most 139) are under the Medium target of 450. Triangles at most 1.35 million.
- Not measured here: long tasks, the route, the pixel look off. Frame times on a real 60 Hz display are not covered (headless).
