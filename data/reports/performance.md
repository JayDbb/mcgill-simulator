# Performance report (PERF-501, PERF-101.3-.5, ART-102.2, ART-102.5)

Measured by hand and rewritten as one document on 2026-12-01, after an independent review. This file is not generated. Numbers come from several runs on different builds and conditions; each section says which. Budgets are SPEC 12.3 and **no budget was changed to pass**. The owner's decision on the integrated-GPU budget is OPS-900.8. **Read the section "Clean window, 2026-12-02" at the end first: it supersedes every Intel number below, which were taken under contention (a deliberate second Chrome load alone makes a quiet 14 ms GPU median read 45 ms).**

## Summary: met, missed, not measured

**Met (on localhost, this machine):**
- Title render, core packs and JS + CSS budgets, with their stretch targets. Play-ready is inside 8 s (4.7-5.6 s on warm runs after the load work; 7.0-7.9 s before it).
- Draw calls (at most 149, budget 450) and the estimated GPU texture memory.
- Desktop High on the NVIDIA card, 720p, headless: frame p95 16.8 ms in the 10-minute scripted route. **16.7 ms is the headless 60 Hz pacing cap, not headroom.** The evidence of headroom is the GPU timer (about 0.9-1.5 ms median), not the frame interval.
- PERF-501.3 (quality levels): Low was reworked and now changes canvas size (427x240 against 640x360 for High at 720p), draws (about 13% fewer), triangles (about 20% fewer) and GPU time (12-15% less in the reviewer's runs, measured under contention). It is a modest gain, not a restored frame rate on the integrated GPU.

**Missed:**
- **The Intel integrated GPU misses the 45 and 60 fps budgets in every quality** in the runs made here (High, Medium and Low; 720p and 1080p). All were under contention from other programs on the shared iGPU (the tool's `otherGpu` field, 0-88% in the runs below). **The cause was not separated** (the build, the other GPU load, or headless against headed). Separated on 2026-12-02: mostly the other GPU load; on a quiet GPU the Intel iGPU is at 48-54 fps mean and misses only a p95 reading of 45 fps and the 60 fps stretch (last section).
- "No long task over 100 ms after the title": about ten tasks of 100-282 ms remain, mostly native waits. The 50 ms stretch is far off.
- The 5 s play-ready stretch on cold runs.

**Not measured:** the pan capture on NVIDIA, Low and Medium; phones and other browsers; a real display (all runs here are headless at 60 Hz pacing, or headed on a 165 Hz screen for the oldest tables); balanced and performance power profiles; the route at 1080p, and on Intel at Medium or Low; Low restoring an integrated-GPU frame rate on an idle machine; an hour-long run for leaks; broadband load.

**Not performance evidence:** any run on a software renderer. The tools stop when the renderer is software, so none of the numbers here come from one. Headless runs on a real GPU (`--use-angle=gl`) are used, and they show neither compositing nor display pacing.

## Tools

- `npm run perf` builds, then runs `tools/perf-report.ts`: cold load, fixed views (12 spots, weathers and seasons; 720p and 1080p; High, Medium and Low; pixel look on and off) and a fixed 2,768 m route over mapped ways, with draw calls, triangles and memory. `node tools/perf-report.ts load views` runs single parts. `ROUTE_MINUTES=10 ROUTE_SPEED=6` repeats that fixed-speed route; PERF-101.4 itself is the scripted session below (`npm run perf:route`).
- `npm run perf:route` builds, then runs `tools/perf-route.ts`: a scripted, deterministic 10-minute session with real keyboard input (script in `tools/perf/script.ts`), frame time p50 / p95 / p99, long tasks over 50 and 100 ms, draw calls, triangles, JS heap after a forced GC, `renderer.info` geometries / textures / programs and a GPU content estimate for every 30 seconds, and a growth test (`tools/perf/leaks.ts`) on what should be flat. Writes `artifacts/perf/route-<gpu>[-tag].json` and `.md`. `GPU=nvidia`, `QUALITY`, `MINUTES`, `LOAD_LIMIT` (6: it waits for the 1-minute load to fall under it, and repeats a run whose load went over), `HEAP_SAMPLING=1` (live objects by allocation site), `PERF_DIST` (serve another build, for a before and an after side by side).
- `npm run perf:longtasks` runs `tools/perf-longtasks.ts`: a cold load with Chrome's sampling CPU profiler, which prints every task over 50 ms with its heaviest functions (`INCLUSIVE=1` adds what was under them); `CHANGES=1` then presses Play and changes time, weather, season, quality and photo mode, and lists the tasks after each. `vite build --minify false` first gives function names.
- `npm run perf:pan` runs `tools/perf-pan.ts` (ART-102.2).
- Chrome is **headless by default** (real GPU, `--use-angle=gl`, 60 Hz pacing). **`HEADED=1` is an explicit opt-in: it opens visible windows, so ask whoever is at the machine first.** `GPU=nvidia` selects the NVIDIA card. A software renderer stops the run. Do not run beside `tools/smoke.ts`.
- `CULLS=on,off` (views part) loads the build with `?cull=0` for the "off" rows, to measure distance culling (PERF-501.2). `?cull=0` is for measurement only, the default is on, and it is listed in `docs/features.md`.
- Each view row records the load, the Intel clock and the share of the Intel GPU used by other programs (`otherGpu`); the oldest baselines predate it and have no contention figure. The load, views, route, long-task and pan parts have all been run headless since the headless default (the sections dated 2026-12-01 below); only the oldest tables were headed.
- Output goes to `artifacts/perf/` (not committed).
- The developer overlay (backquote) shows fps, p95, draws, JS heap, quality, shadow cadence and visible world chunks (SPEC 12.4); an independent reviewer saw it in a browser.

## Conditions

- Conditions of the oldest tables (views, load, early route): 24-thread laptop, Linux 7.0, Chrome 151.0.7922.173, **headed** (these runs predate the headless default) on a 165 Hz display, so frame intervals step by 6.06 ms. Device scale factor 1, frame cap off. Power profile **power-saver** (not changed).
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
- **Chunk culling (PERF-501.2):** distance culling kept 96-105 of 111 cells at these spots, before three's frustum test. Its gain is measured in the culling section at the end.

## Load (cold cache, localhost, 1080p, three runs per GPU)

- Title first paint 272-936 ms. Play enabled at 7.0-7.9 s (an independent run measured 7.80-7.91 s).
- Compressed: world pack 0.30 MiB, game JS and CSS 0.27 MiB, props 0.02 MiB.
- Long tasks after the title paints: several over 100 ms in every run, the longest 3.8-4.3 s, then about 1.3 s, then several of 0.3-0.4 s (one Intel run did not record the longest). After Play was enabled, none over 100 ms in these three-second windows.

## Route and memory (one early run, weak evidence)

Intel, 720p, High, headed, 231 s at 12 m/s, from the first version of the tool on the unmodified build, 12:42-12:50, load 1.4-3.6. Other GPU use was not recorded, and this was a period of unstable timings. Use the memory and counts, not the times.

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
| Desktop High | p95 < 20 ms (16.7) | NVIDIA standing still: met with the look on (pooled p95 6.2-12.1 ms) and off (up to 18.2 ms; stretch missed at 1080p). Moving, 720p, headless 60 Hz: the 10-minute scripted route gave frame p50 / p95 / p99 16.7 / 16.8 / 16.8 ms and a GPU median of 0.9 ms (two runs). That meets 20 ms and sits on the 16.7 ms stretch within the pacing's 0.1 ms. 1080p and a real display unverified |
| Integrated Medium | 45 fps (60) | **Missed on the Intel iGPU in every quality run (see Summary); cause not separated; OPS-900.8. Medium alone is thinly measured.** New: High at 720p on the Intel iGPU, scripted route, load under 2: frame p50 / p95 / p99 16.7 / 33.3 / 33.4 ms, GPU median 12.2 ms. Earlier, standing still, look on: median interval 12.1 ms (720p) and 18.1 ms (1080p), slowest view p95 24.2 ms. Look off at 1080p: median 18.2, p95 24.3 ms. The only route run was High and under unknown GPU contention |
| Mobile Low | 30 fps (45) | Unverified: no phone |
| Long tasks after title | none > 100 ms (50) | **Missed.** Loading: 2-4 tasks of 100-195 ms (was 7-10, up to 322 ms); after Play, in the change script, 1-2 over 100 ms (was 4-5, up to 580 ms). See the 2026-12-01 section at the end |
| Draw calls, Medium | < 450 (300) | Met with stretch at the sampled views (at most 149) |
| GPU texture memory, Medium | < 512 MiB (384) | Estimate far below (at most about 100 MiB textures and render buffers, plus 138 MiB vertex buffers). Real GPU memory unverified |
| Tab working set | < 700 MiB (500) | About 340 MiB (tab plus GPU process) in the one 720p High route run. Other settings and the 10-minute run unverified |

## Gaps and findings

- **PERF-501.3, Low, was reworked** (see the quality section). In the oldest tables, before the rework, Low changed only the shadow cadence (Intel GPU p95 12.58 ms Low against 12.94 High at 720p). The remaining gap is that Low does not bring the integrated GPU to its budgets.
- **The Intel iGPU misses 45/60 fps in every quality**, and the cause under contention was not separated. The budget decision is OPS-900.8.
- **PERF-101.5 is still open, with progress.** Most of the long tasks were found by profile and split (last section); a few of 100-195 ms remain, mostly native waits (canvas buffer allocation, first upload, shader links).
- **Fixed, found by reading the code, not measured:** under a frame cap, the layers, the FPS readout and the overlay were given only the last animation-frame interval, not the time since the last drawn frame. On a display faster than the cap, snow and other layer animation would run slow and the frame rate would read high.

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
| Draw calls (about 13% fewer) | 136 / 104 / 130 | 118 / 88 / 112 |
| Triangles (about 20% fewer) | 1.27 M / 0.99 M / 1.25 M | 1.02 M / 0.73 M / 0.99 M |
| Render buffers + textures | 7.9 + 36.6 MiB | 2.0 + 28.1 MiB |

GPU time, three interleaved rounds: NVIDIA RTX 5060 median 0.59-0.73 ms High, 0.44-0.59 ms Low (load 8-15). On Intel the other program's use made High 19-54 ms and Low 13-47 ms median; the least contended pairs (under 12% other use) were 19.0 / 26.6 ms (High spawn, median / p95) against 15.2 / 23.4 ms (Low spawn). The author first read that as about 20% less; the independent reviewer measured **12% under contention**, so the honest range is 12-15%, not a clean figure. **Not verified:** Low restoring an integrated-GPU frame rate cleanly, at 1080p, or in motion. Re-run `QUALITIES=high,low VIEWS=spawn,libraries,lawn node tools/perf-report.ts views` on an idle machine.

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

## Scripted route, long tasks and leaks, 2026-12-01 (PERF-101.4, PERF-101.5)

Headless Chrome 151 (`--use-angle=gl`, no window), power profile power-saver, 1280x720, High at the start. Intel: `ANGLE (Intel, Mesa Intel(R) Graphics (ARL), OpenGL 4.6)`. NVIDIA: `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 5060 Laptop GPU/PCIe/SSE2, OpenGL 4.5.0)` (the `GPU=nvidia` offload; the run stops if the renderer is not the one asked for). **The machine was shared with other agents' test runs.** The `uptime` 1-minute load was 0.4-2.1 for the matched before and after runs below, but 1-16 during the 10-minute runs. Each run's load is in its JSON and table, and the tool waits for the load to fall under 6 and repeats a run that went over it. No 10-minute run stayed under 6 for its whole length, so the quieter of two is reported, with its highest load. Headless Chrome paces frames at 60 Hz, so frame times are multiples of 16.7 ms. This says nothing about a real display.

### What the 10-minute route does

0-60 s walk (a jump every 10 s), 60-120 s sprint (a jump every 5 s), 120-240 s walk through rain, day light, summer, clear, autumn and overcast, 240-330 s three 30-second bike legs (call with B, mount with E, bell, weave), 330-390 s winter and snow and three sled runs, 390-450 s photo mode opened and closed twice, 450 s the quality profile changed to Medium from the settings sheet, 480 s the WebGL context lost and 5 s later restored (the game then drops to Low, as it is built to), 490-600 s sprint and walk with a second round of weather and seasons. Keys are real keyboard events. The map's own teleport only puts the avatar at the start of each straight stretch of a fixed route over mapped ways; 3 teleports were refused in every run.

### Intel iGPU, High, 720p (quieter of two attempts; load 3.3 to 11.9 before, 4.8 to 6.7 after)

| Build | Frame p50 / p95 / p99 | GPU timer median / p95 | Long tasks > 50 / > 100 ms | Longest |
|---|---|---|---|---|
| before (`00c6edb`) | 33.3 / 66.6 / 66.7 ms | 23.1 / 47.9 ms | 14 / 11 | 1,267 ms (context restore), 565 ms (first summer) |
| after | 16.7 / 33.3 / 33.4 ms | 12.0 / 19.3 ms | 11 / 3 | 231 ms (first frames after the restore) |

**Do not read the frame times as a gain from the code.** Two minutes of the route were run again with the load under 1.6, the before and after builds side by side (`PERF_DIST`) and alternated twice. Both builds gave frame p50 / p95 / p99 16.7 / 33.3 / 33.4 ms and a GPU median of 12.0-12.5 ms. The slower 10-minute "before" was other programs' load. The long-task counts are the real difference: same script, same machine.

Per 30 seconds (after, Intel; `artifacts/perf/route-intel-after.md` has the full table, not committed): 1,200-1,800 frames, p50 16.7 ms in every window, p95 16.7-33.4 ms (50 ms in the last window), at most 148 draw calls and 1.40 million triangles, JS heap after GC 175.5 to 186.0 MiB, geometries 173-209 (126-175 after the restore, the Low profile), textures 23-31 (20-28), programs 53-55 (33-34), GPU content estimate 192-194 MiB (the textures, render buffers and vertex buffers the game allocates; not driver memory).

### NVIDIA RTX 5060, High, 720p (after only; the before build was not run on this card)

Frame p50 / p95 / p99 **16.7 / 16.8 / 16.8 ms** (the 60 Hz pacing), GPU timer median 0.9 ms and p95 1.3 ms, 6 long tasks over 50 ms and 2 over 100 ms (110 and 346 ms, both in the first seconds after the context restore), no console warnings. `nvidia-smi` memory for the whole card, as a delta from before the page opened: 139-186 MiB in the quieter run (the other run read 344-391 MiB because something else was using the card).

### Leaks

- **None found that the test flags, one run borderline.** From 330 s on (every weather and season shown once, the sled used) geometries, textures and programs fall (the restore, and Low) or stay flat, and the second round of weather and seasons after the restore adds nothing. JS heap after a forced GC rises about 0.5-0.6 MiB a minute (2.0-3.0 MiB in the last 4.5 minutes) in every run, before and after the changes, with the same shape each time. The test flags at 0.5 MiB a minute and a rise of 3 MiB (chosen before measuring, not changed) and one NVIDIA run touched it (0.61 and 3.0). V8's sampling profiler on the live objects at the end (`HEAP_SAMPLING=1`) shows mainly the grass's ground index (about 3.4 MiB, built once when the first non-winter season is shown, then fixed), the grass tile cache (265 kiB, one entry per tile walked in summer or autumn, bounded by the campus size, so not a leak but not capped) and the debugging protocol. Part of the rest is the tool's own per-frame arrays (about 0.14 MiB a minute at 60 fps). **What is left is below what a 10-minute run can attribute; an hour-long run is needed to say whether there is a leak.**
- **A false alarm, kept for the record:** the first version of the script flagged geometries (+28), textures (+8) and heap (+8.6 MiB). That was one-time work at the first summer and autumn (grass, season textures). The script now shows every season twice and starts the test after the first round.
- The probe left timer queries waiting across the context loss and logged 257 WebGL warnings after the restore. That was the tool's bug, and is fixed.
- **A real problem the route found:** the context restore rebuilt every released array in one task of 1.2-1.3 s (the whole buildings mesh). Fixed, below: tasks of 50-230 ms, and no frame is drawn meanwhile.

### Long tasks (PERF-101.5), Intel, minified production build, matched low load (0.4-2.1), three cold loads each

| Build | Play-ready | Loading, tasks > 50 / > 100 ms | Loading, longest | After Play (13 changes), tasks > 50 / > 100 ms | After Play, longest |
|---|---|---|---|---|---|
| before (`00c6edb`) | 4.6-4.9 s | 15-16 / 7-10 | 289-322 ms | 7-9 / 4-5 | 515-580 ms |
| after | 5.0-5.4 s | 11-17 / 2-4 | 174-190 ms | 4-5 / 1-2 | 129-283 ms |

The 13 changes are time of day, weather, season (summer, autumn, winter), quality (Medium, Low, High) and photo mode open and close, 2.5 s apart. **Play-ready is about 0.4 s later** because the browser is given more turns. It still meets the 8 s budget; the 5 s stretch is missed in this run.

What the profile showed (`perf:longtasks`, 250 microsecond sampling), and what was done. Tests that failed first: `cloudMapSteps`, `backdropSteps`, `buildBuildingsSteps`, `orderByCellSteps`, `mergeSteps`, `restoreSteps`, the landmark outlines kept once, and the canvas that is not sized again (`tests/load-slices.test.ts`, `tests/render-chunks.test.ts`, `tests/render-pixel-context.test.ts`). The tests for barriers, retaining walls and the warm-up groups were written after the code.

- **Context, renderer and scene in one task of 300-400 ms:** the context is made first, the renderer (its capability queries are 30-50 ms of `getExtension` calls) next, the scene third, each in its own task. Terrain and buildings are separate, the buildings in turns of 24.
- **A full-window canvas sized first, then again by the pixel pass (50-250 ms each at 1080p with multisampling), and again on every quality change:** the pixel pass sizes the canvas alone, and not at all when it already has that size. The first allocation of 70-117 ms is still one task (a wait on the GPU process).
- **Sky layer, 140 ms** (cloud map and mountain, both procedural), **and the mountain's recolour for a season, 120-350 ms in one frame:** both in turns; the recolour is made in the background and applied when ready.
- **The first summer, 350-580 ms:** the grass built its ground index, which built every landmark again because they are dropped after loading. The outlines are now kept (they are small). The remaining 100-120 ms is the grass's first tiles.
- **Facade merge 120-225 ms, the largest chunk split 150-180 ms (65 ms of it garbage collection), barriers 85-150 ms, roof snow 90-180 ms, retaining walls 90-130 ms, props 230 ms, landmark geometry, collision:** `mergeSteps`, `orderByCellSteps` (typed arrays, not a list per cell), and the others in turns or with a turn between their steps.
- **The forced warm-up frame, 200-240 ms:** forced in groups of 400,000 vertices with a turn between them, the real view drawn again after each so that no partial frame is shown, and its progress sent to the loading bar. Shaders are compiled with everything visible, so hidden objects compile in parallel and not one by one inside the frame.
- **Dropping to Low, 220-250 ms of shaders compiled one by one:** they are compiled together first, and the frame already on screen stays until they are ready.
- **Context restore, 1.2-1.3 s:** the dropped arrays are rebuilt in turns and no frame is drawn meanwhile.
- **Tried and not kept:** `checkShaderErrors = false` to skip three's link check. The wait only moved to the next call that needs the link.

### What still misses

- **"None over 100 ms after the title" is still not met.** Loading has 2-4 tasks of 100-195 ms, all native waits: the first canvas allocation (70-117 ms), the uploads of the first drawn frame (100-120 ms), and shader links in the warm-up (about 195, 125, 140 and 115 ms; the shadow pass's programs are not covered by a compile, and Mesa links the large ones in 100 ms and more). After Play: the first summer (one run 283 ms), the switch to Low (canvas 100-250 ms and a shader link), the context restore (up to 350 ms in the first frames, every buffer uploaded again) and the audio context made at the Play click (67-97 ms, native). The 50 ms stretch is far off.
- Medium and Low on the Intel route, a 1080p route, a real display, a phone and the NVIDIA before were not run. The NVIDIA numbers are an after only.
- The grass tile cache is not capped.

## Chunk culling on and off (PERF-501.2), 2026-12-01

`?cull=0` (measurement only, default on) turns off the distance culling of world chunks (`cullByDistance`: cells beyond the fog distance, and paint and curbs beyond 420 m). Three's own frustum test stays on in both cases, so "off" means all 111 cells go to the frustum test, not that nothing is culled. Run with `GPU=<card> SIZES=1280x720 LOOKS=on CULLS=on,off QUALITIES=high ROUNDS=2 VIEWS=spawn,lawn,libraries,mcintyre,strathcona node tools/perf-report.ts views` (headless Chrome 151, `--use-angle=gl`, 240 frames per view, two rounds, the order of on and off swapped between rounds). Poses: spawn, lawn, libraries, and two far views (mcintyre, strathcona; dusk, snow, winter).

Conditions: `uptime` load average 0.8-1.9 during every run (limit 6, no re-run needed). In the NVIDIA runs Intel was only the desktop card. **The Intel iGPU was shared**: `otherGpu` showed other programs using 0-49% of it per run, so Intel timings are indicative only.

Draws and triangles are exact and the same in every round. Times are the GPU timer median over 240 frames, ms, round 1 / round 2.

| Pose | Cells shown on / off | Draws on / off | Triangles on / off | NVIDIA GPU on | NVIDIA GPU off | Intel GPU on | Intel GPU off |
|---|---|---|---|---|---|---|---|
| spawn | 105 / 111 | 139 / 142 | 1,396,611 / 1,398,535 | 1.37 / 1.37 | 1.42 / 1.31 | 38.6 / 35.3 | 19.5 / 37.4 |
| lawn | 104 / 111 | 107 / 110 | 1,127,156 / 1,129,080 | 1.24 / 1.27 | 1.26 / 1.24 | 31.7 / 29.0 | 29.2 / 30.2 |
| libraries | 101 / 111 | 133 / 137 | 1,371,158 / 1,375,132 | 1.32 / 1.36 | 1.37 / 1.37 | 37.3 / 18.8 | 36.8 / 37.1 |
| mcintyre (far) | 96 / 111 | 80 / 82 | 865,623 / 874,400 | 1.06 / 1.15 | 1.12 / 1.15 | 24.8 / 12.2 | 12.7 / 23.5 |
| strathcona (far) | 102 / 111 | 107 / 107 | 1,027,498 / 1,027,498 | 1.12 / 1.18 | 0.59 / 1.14 | 13.9 / 13.5 | 17.0 / 26.0 |

Frame interval median: NVIDIA 16.7 ms in every run (the pacing cap). Intel 16.7-50 ms, moving between rounds with other programs' load and not following the culling switch.

Reading:
- **Culling hides 6-15 of 111 cells and saves little: 0-4 draw calls (0-3%) and 0-8,800 triangles (0-1.0%).** Three's frustum test already drops most of what the distance test would.
- **Frame and GPU time: no gain can be shown.** On NVIDIA the medians differ by 0-0.1 ms in 9 of 10 pairs; the exception (strathcona, off, round 1, 0.59 ms against 1.1) is a step between runs, not an effect of the switch, since round 2 of the same setting read 1.14. On Intel the two rounds of the *same* setting differ by up to 2x (libraries on: 37.3 and 18.8) while other programs use the GPU, so any on and off difference is lost in that noise. Not measured: Intel on an idle iGPU.
- So the culling is cheap, shows only as a small drop in draws and triangles, and its frame-time benefit is below what these runs can resolve. It was left as it is; no budget depends on it.
- Not measured: 1080p, Low and Medium, a moving camera, rain or night views, a real display.

## World cell size, GPU time by pass and Medium multisampling (PERF-501.2, PERF-501.3, PERF-502), 2026-12-02

Tools: `?cell=N` and `?cell=buildings:192,terrain:768` (cell side per mesh), `?lines=N`, `?samples=N` (measurement only, in `docs/features.md`), `CELLS=` in `perf-report`, and `tools/perf-passes.ts` (one timer query per draw call, filed by render target and program; `VARIANTS`, `ROUNDS`). Headless Chrome 151, `--use-angle=gl`. **`uptime` load was 3-47 through the session (other agents' test runs); only the last Intel run was at 3-10, and the other programs used 40-85% of the Intel GPU in every Intel run (`otherGpu`).** Draw and triangle counts are exact; every Intel time is weak evidence.

### Cell size (NVIDIA, 1280x720 High, look on, counts exact; `mcintyre` far view)

| Cell | spawn draws / triangles | lawn | libraries | mcintyre |
|---|---|---|---|---|
| 192 m | 246 / 1.18 M | 193 / 0.97 M | 231 / 1.11 M | 142 / 0.67 M |
| 384 m (default) | 139 / 1.40 M | 107 / 1.13 M | 133 / 1.37 M | 80 / 0.87 M |
| 768 m | 98 / 1.55 M | 84 / 1.44 M | 96 / 1.54 M | 66 / 1.16 M |
| 1536 m | 95 / 1.55 M | 82 / 1.44 M | 93 / 1.54 M | 65 / 1.17 M |

(Counts from the build before the map grew; the later per-mesh run on the larger map gave the same shape.) 768 and 1536 m cut draws by 28-32% but raise triangles by 11-34%, over the 5% limit; 192 m cuts triangles 15-23% but adds 77% draws. GPU time cannot be told apart: NVIDIA 0.6-1.5 ms in every cell, Intel 6-93 ms at load 12-36. **The default stays 384 m.** Per-mesh cells on the larger map (draws / triangles, spawn, lawn, libraries, mcintyre): default 155 / 127 / 148 / 93 draws and 1.77 / 1.58 / 1.72 / 1.17 M triangles; `buildings:192` +25 / +20 / +23 / +15 draws and -4% / -9% / -8% / -16% triangles; adding `terrain:768` saves 4-6 draws only. Finer building cells cost more draws than the triangles they save, so nothing was adopted.

### Where the Intel GPU time goes (High, 1080p window, internal 640x360, spawn and libraries)

Shares of the summed per-draw queries (the sum is larger than the frame timer: query overhead): facades (the `buildings` mesh, 9 draws) about 50%, terrain and walkway surfaces (about 60 draws) 15-20%, other Lambert meshes (landmarks and roofs) 25-30%, the shadow pass 2-4%, the pixel upscale about 0.1%, sky, props, snow and points under 5%. The post stack is not run at the pixel look. **So the shadow cascade and the upscale are not worth cutting, and resolution is not the lever:** a run with the facade shader's window and wall texture work removed (a temporary uniform, not kept) changed the facade time from 11.2 to 10.2 ms (best of 5 rounds), and 1/4 of the pixels (`?lines=180`) was not faster. The facades are bound by triangles, not shader instructions: the frame draws 1.4-1.8 M triangles into 230,000 pixels. The `buildings` mesh holds 368,000 triangles: 245,000 are hand-built landmarks (160,000 roof, 60,000 `bare`), which are not this task's to change, and 124,000 are generic facades, 44% of them cornices; 94% of the generic ones lie more than 250 m from spawn.

### Medium multisampling 2x (shipped), what is and is not shown

Medium used 4x like High. It now uses 2x (as Low does). Side by side shots at the fixed poses are in `docs/screenshots/perf-medium-4x-left-2x-right-{vista,gates}.png`; 1.9-3.2% of pixels differ by more than 16/255 (edges), the picture is otherwise the same, High is unchanged. **The saving is not established.** Interleaved at load 3-10 (4 rounds, `otherGpu` 40-64%): Medium summed draw time 11.3 vs 11.5 ms (spawn, 2x vs 4x) and 5.8 vs 11.5 (libraries); High 2x vs 4x did not separate either. An earlier run at load 12-47 had read 43 vs 16 ms, the best round being equal (10.8 / 10.2), i.e. a difference that showed only under contention. Treat it as a possible gain on a shared GPU, not a measured one.

### Draw and triangle counts by quality (Intel run, same build)

| Quality | Canvas | Draws spawn / libraries | Triangles spawn / libraries |
|---|---|---|---|
| High | 640x360 | 155 / 148 | 1.79 M / 1.74 M |
| Medium | 640x360 | 148 / 143 | 1.73 M / 1.68 M |
| Low | 480x270 | 133 / 122 | 1.40 M / 1.34 M |

Medium saves 4% of the triangles and Low 22%. Facade time was 12-13 ms in every quality in that run (noise 6-25 ms between rounds), so **the Intel iGPU still misses 45 and 60 fps at every quality and this work did not change that.**

### What would lower the triangles, not built

Finer culling (BatchedMesh, per-cell occlusion by building prisms) and far facade LOD were not prototyped beyond the cell test. Estimated from the exact counts: dropping cornices beyond 250 m saves at most 45,000 of 1.77 M triangles (2.5%); the larger sources are the landmark roofs (160,000, other lane) and the ground surfaces (about 400,000 in 60 draws). The free-flight view (about 1.5-1.7 M triangles at any altitude) needs LOD of the ground and tree cards, which would be the first thing to build; the frame budget for the integrated GPU itself is the owner's decision (OPS-900.8).

## Clean window, 2026-12-02 (PERF-504)

The first measurements here that were mostly taken without our own contention. **Headline: on a quiet Intel iGPU the frame is about 12-15 ms of GPU time at every quality and window size, so the earlier "30-50 ms" Intel numbers were mostly our own contention (second test below: a deliberate second Chrome load alone moves High from 13.8 to 45.5 ms GPU median).** Intel then runs at about 48-54 fps on average at 1080p/720p High, with a 16.7 ms median and a 33 ms p95 in headless 60 Hz pacing. It meets 45 fps on average, misses 60 fps, and misses a p95-based reading of 45 fps (OPS-900.8 below).

### Conditions, and what else was on the machine

- Build: `5650154` (origin/main at the start; `npm ci`, `npm run build`) for views, flight and routes. The load-time comparison used three other builds (last section). Headless Chrome 151.0.7922.173 with `--use-angle=gl` for **both** GPUs, no window ever opened. Intel: `ANGLE (Intel, Mesa Intel(R) Graphics (ARL), OpenGL 4.6)`, clock 1900 MHz while rendering (1000 idle). NVIDIA: `ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 5060 Laptop GPU/PCIe/SSE2, OpenGL 4.5.0)` through PRIME render offload (`GPU=nvidia`); the run stops if the renderer is not the one asked for. Power profile power-saver (not changed). Pixel look on (default), frame cap off in views and flight, 60 on the route.
- **Gate before every run** (`uptime` at 3 or below, else wait up to 10 minutes; `otherGpu` from the tool's own fdinfo probe; `nvidia-smi`): every run started with the 1-minute load at 1.0-2.9 and the Intel GPU 1.3-1.6% used by others, except where stated. There is no `intel_gpu_top` and `gpu_busy_percent` does not exist on this kernel; the fdinfo probe (render-engine nanoseconds per client) is what is available. The desktop compositor (Xorg, gnome-shell) is excluded by the tool.
- Always present: the user's own desktop Chrome gpu-process (pid 21592, running since Nov 30, about 4% CPU, not touched), the Zed editor (1.9-4.8% of the Intel GPU), Xorg. Together 1.5-6% of the Intel GPU. NVIDIA: no other compute process (`nvidia-smi --query-compute-apps` empty, 0% busy before each run).
- **The window was not fully clean.** (1) Another agent ran `node artifacts/review4/ring.ts` (a headless Chrome on the Intel GPU) from about 05:04 to 05:20 and used 35-70% of the Intel GPU; a different set of Intel runs also saw 20-50% at times. The tool records `otherGpu` per row; **every Intel row below uses only repetitions with other use under 10%** and shows how many of the 3 (or more) were usable. I did not stop that process (not mine). The first Intel flight run and parts of the views run were taken during it and were repeated. (2) The test-fixing agent's vitest runs used 1-2 cores, so the load average reached 3-6 during some runs (route Intel 3.0-3.95, views NVIDIA 3.0-6.4). Load above 3 therefore appears in some rows; I give it per run rather than hide it. (3) Some Intel repetitions with other use under 10% still had a GPU median of 20-40 ms (for example 720p Low libraries 39 ms): something not visible in fdinfo; the medians over repetitions are given with the range so this shows.
- Repetitions: each view table row is a median over repetitions, with min-max in brackets. Intel pools up to 3 rounds from the first run, 3 from a second full run, and 3 more at 1080p High and Low from the pairing test, keeping only the clean ones. NVIDIA is 3 rounds, all kept (the Intel other-use column for NVIDIA rows is the desktop's card, not the GPU measured). Each view is 240 frames after a 0.7 s warm-up; GPU time is the timer query around the game's frame callback (leaves out compositing). Frame times are multiples of 16.7 ms because headless paces at 60 Hz.
- Raw JSON (not committed): `artifacts/perf/{intel,nvidia}-clean*.json`, `intel-pair-{clean,hog}.json`, `flight-*-clean*.json`, `route-*-clean.{json,md}`, `*-load-*.json`. New tool: `tools/perf-flight.ts` (`node tools/perf-flight.ts`, `GPU=nvidia`; free flight at fixed altitude over spawn and downtown; the altitude is held every 100 ms, the craft keeps flying at cruise speed so it drifts 75-300 m during the 240 frames, which is why draws and triangles differ between repetitions).

### (1) Views: spawn, lawn, libraries, 720p and 1080p, High / Medium / Low

Times in ms. Counts are the maximum seen. Canvas is the internal render size (pixel look): it does not change with the window size at High and Medium.


**Intel integrated (Arrow Lake, Mesa), reps with other programs under 10% of the GPU**

| Size | Quality | View | Canvas | Draws | Triangles | GPU median ms | GPU p95 ms | Frame median ms | Frame p95 ms | Frame p99 ms | Reps used | Other GPU use % (used reps) |
|---|---|---|---|---:|---:|---|---|---|---|---|---|---|
| 1280x720 | high | spawn | 640x360 | 156 | 1,760,506 | 14.45 (14.22-15.83) | 14.64 (14.36-25.33) | 16.7 (16.7-16.7) | 33.4 (33.3-33.4) | 33.4 (33.4-49.9) | 5 of 6 | 0.4-6.8 |
| 1280x720 | high | lawn | 640x360 | 128 | 1,560,535 | 13.22 (12.83-14.35) | 13.32 (13-17.33) | 16.7 (16.7-16.7) | 33.3 (16.8-33.4) | 33.4 (33.3-33.4) | 5 of 6 | 0.5-1.5 |
| 1280x720 | high | libraries | 640x360 | 148 | 1,707,026 | 13.91 (13.75-15.03) | 14.04 (13.87-19.9) | 16.7 (16.7-16.7) | 33.3 (33.3-33.4) | 33.4 (33.4-33.4) | 4 of 6 | 0.4-3.6 |
| 1280x720 | medium | spawn | 640x360 | 149 | 1,695,284 | 13.71 (13.63-21.6) | 15.75 (13.86-31.24) | 16.7 (16.7-33.3) | 33.3 (33.2-50) | 33.4 (33.3-50.1) | 6 of 6 | 0.5-4.2 |
| 1280x720 | medium | lawn | 640x360 | 127 | 1,507,495 | 12.66 (12.65-19.99) | 13.48 (12.88-20.41) | 16.7 (16.7-16.7) | 16.8 (16.7-33.4) | 33.4 (33.3-33.4) | 4 of 6 | 0.5-1.7 |
| 1280x720 | medium | libraries | 640x360 | 143 | 1,646,138 | 13.83 (13.49-25.96) | 17.39 (13.78-29.66) | 16.7 (16.7-33.3) | 33.4 (16.8-33.4) | 33.4 (33.3-50) | 4 of 6 | 0.5-0.6 |
| 1280x720 | low | spawn | 427x240 | 134 | 1,384,030 | 12.99 (12.79-21.97) | 13.1 (13.08-87.76) | 16.7 (16.7-33.4) | 16.8 (16.8-100) | 33.3 (16.8-100) | 4 of 6 | 0.5-6.1 |
| 1280x720 | low | lawn | 427x240 | 107 | 1,173,905 | 11.57 (11.13-19.31) | 11.64 (11.31-21.94) | 16.7 (16.7-16.7) | 16.7 (16.7-33.4) | 16.8 (16.8-33.4) | 5 of 6 | 0.5-1.5 |
| 1280x720 | low | libraries | 427x240 | 122 | 1,324,192 | 12.64 (12.4-39.2) | 12.69 (12.67-42.3) | 16.7 (16.7-50) | 16.8 (16.7-50.1) | 33.3 (16.8-50.1) | 5 of 6 | 0.5-0.5 |
| 1920x1080 | high | spawn | 640x360 | 156 | 1,760,506 | 14.55 (14.09-16.11) | 14.93 (14.25-33.86) | 16.7 (16.7-33.3) | 33.4 (33.4-50) | 33.4 (33.4-50.1) | 9 of 9 | 0.5-0.6 |
| 1920x1080 | high | lawn | 640x360 | 128 | 1,560,535 | 13.31 (12.85-14.02) | 13.55 (13.07-27.43) | 16.7 (16.7-33.2) | 33.4 (33.3-33.4) | 33.4 (33.4-50.1) | 9 of 9 | 0.4-0.6 |
| 1920x1080 | high | libraries | 640x360 | 148 | 1,707,026 | 14.08 (13.79-15.31) | 14.39 (13.91-16.08) | 16.7 (16.7-16.7) | 33.4 (33.4-33.4) | 33.4 (33.4-33.4) | 9 of 9 | 0.5-0.6 |
| 1920x1080 | medium | spawn | 640x360 | 149 | 1,695,284 | 13.56 (13.5-22.4) | 13.8 (13.66-41.67) | 16.7 (16.7-33.3) | 33.4 (33.4-50) | 33.4 (33.4-50.1) | 5 of 6 | 0.5-8.5 |
| 1920x1080 | medium | lawn | 640x360 | 127 | 1,507,495 | 12.37 (12.32-20.8) | 12.77 (12.46-39.51) | 16.7 (16.7-33.3) | 33.4 (33.3-50) | 33.4 (33.4-50.1) | 6 of 6 | 0.4-9.4 |
| 1920x1080 | medium | libraries | 640x360 | 143 | 1,646,138 | 13.52 (13.31-21.98) | 13.89 (13.43-40.84) | 16.7 (16.7-33.3) | 33.4 (33.4-50.1) | 33.4 (33.4-83.3) | 6 of 6 | 0.5-0.5 |
| 1920x1080 | low | spawn | 480x270 | 134 | 1,384,030 | 12.46 (12.23-29.56) | 12.58 (12.37-32.49) | 16.7 (16.7-33.3) | 33.3 (33.3-50) | 33.4 (33.4-50.1) | 7 of 9 | 0.5-0.6 |
| 1920x1080 | low | lawn | 480x270 | 107 | 1,173,905 | 11.22 (10.81-20.05) | 11.57 (10.97-41.39) | 16.7 (16.7-33.3) | 33.3 (16.8-50) | 33.4 (33.2-50.1) | 9 of 9 | 0.5-0.6 |
| 1920x1080 | low | libraries | 480x270 | 122 | 1,324,192 | 12.2 (11.91-35.91) | 12.32 (12.02-42.26) | 16.7 (16.7-33.4) | 33.3 (33.3-50.1) | 33.4 (33.4-50.1) | 9 of 9 | 0.4-1.7 |

**NVIDIA RTX 5060 Laptop, all reps**

| Size | Quality | View | Canvas | Draws | Triangles | GPU median ms | GPU p95 ms | Frame median ms | Frame p95 ms | Frame p99 ms | Reps used | Other GPU use % (used reps) |
|---|---|---|---|---:|---:|---|---|---|---|---|---|---|
| 1280x720 | high | spawn | 640x360 | 156 | 1,760,506 | 1.55 (1.5-1.58) | 1.69 (1.69-1.76) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-3.3 |
| 1280x720 | high | lawn | 640x360 | 128 | 1,560,535 | 1.44 (1.42-1.46) | 1.58 (1.57-1.71) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-38.2 |
| 1280x720 | high | libraries | 640x360 | 148 | 1,707,026 | 1.51 (1.44-1.51) | 1.66 (1.64-1.77) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-2.8 |
| 1280x720 | medium | spawn | 640x360 | 149 | 1,695,284 | 1.43 (1.28-1.47) | 1.59 (1.58-1.74) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-2.4 |
| 1280x720 | medium | lawn | 640x360 | 127 | 1,507,495 | 1.25 (1.09-1.41) | 1.56 (1.48-1.69) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-24.5 |
| 1280x720 | medium | libraries | 640x360 | 143 | 1,646,138 | 1.39 (1.37-1.45) | 1.63 (1.53-1.72) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-15 |
| 1280x720 | low | spawn | 427x240 | 134 | 1,384,030 | 1.33 (1.24-1.34) | 1.48 (1.46-1.55) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-89.6 |
| 1280x720 | low | lawn | 427x240 | 107 | 1,173,905 | 1.16 (0.74-1.22) | 1.42 (1.4-1.44) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-90 |
| 1280x720 | low | libraries | 427x240 | 122 | 1,324,192 | 1.28 (1.17-1.41) | 1.52 (1.39-1.55) | 16.7 (16.7-16.7) | 16.8 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-89.3 |
| 1920x1080 | high | spawn | 640x360 | 156 | 1,760,506 | 1.48 (1.45-1.57) | 1.63 (1.61-1.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-91.2 |
| 1920x1080 | high | lawn | 640x360 | 128 | 1,560,535 | 1.33 (1.31-1.43) | 1.55 (1.53-1.63) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 0.5-2 |
| 1920x1080 | high | libraries | 640x360 | 148 | 1,707,026 | 1.39 (1.37-1.46) | 1.6 (1.58-1.67) | 16.7 (16.7-16.7) | 16.8 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.5-1.6 |
| 1920x1080 | medium | spawn | 640x360 | 149 | 1,695,284 | 1.32 (0.93-1.56) | 1.59 (1.53-1.87) | 16.7 (16.7-16.7) | 16.8 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-74.4 |
| 1920x1080 | medium | lawn | 640x360 | 127 | 1,507,495 | 1.27 (1.26-1.35) | 1.55 (1.46-1.56) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-82.5 |
| 1920x1080 | medium | libraries | 640x360 | 143 | 1,646,138 | 1.34 (1.32-1.42) | 1.59 (1.46-1.62) | 16.7 (16.7-16.7) | 16.8 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-76.1 |
| 1920x1080 | low | spawn | 480x270 | 134 | 1,384,030 | 0.8 (0.79-1.22) | 0.84 (0.8-1.44) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-81.4 |
| 1920x1080 | low | lawn | 480x270 | 107 | 1,173,905 | 0.71 (0.7-1.23) | 0.75 (0.72-1.37) | 16.7 (16.7-16.7) | 16.8 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 0.6-2 |
| 1920x1080 | low | libraries | 480x270 | 122 | 1,324,192 | 0.77 (0.77-1.3) | 0.81 (0.78-1.51) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 1.6-2.2 |

Reading:
- **Intel (clean reps): GPU median 11-15 ms in every setting.** Window size does not matter (720p and 1080p are the same internal 640x360 canvas, same draws), Medium is within 0.5 ms of High, and Low (427x240 at 720p, 480x270 at 1080p, no shadow pass) is 1.5-2.5 ms lower (about 12-17%). The frame is bound by 1.4-1.8 million triangles, as the pass breakdown said; the quality levels change little of that on this GPU.
- **Frame interval on Intel: median 16.7 ms, p95 33.3-33.4 ms, p99 33.4 (some reps 50).** Mean frame time (clean reps, median of reps): 1080p High 20.7 ms (48 fps), Medium 19.7 (51 fps), Low 18.6 (54 fps); 720p High 18.6 (54 fps), Medium 18.2 (55 fps), Low 16.9 (59 fps). The GPU takes 12-15 ms of each 16.7 ms tick plus compositing, so a tick is missed often enough that p95 lands on two ticks.
- **NVIDIA: GPU 0.7-1.6 ms median, frame 16.7 / 16.7-16.8 / 16.8 ms**, the pacing cap, in every setting. Low at 1080p is the cheapest (0.7-0.8 ms). 16.7 ms is the headless cap, not a measurement of headroom; the GPU time is the headroom evidence.
- Draws are 107-156 and triangles 1.17-1.76 million; draws at most 156 (budget 450).

### (2) Free flight at 100 and 250 m, spawn and downtown (1280x720, High)

3 rounds each, 240 frames, looking down (pitch +0.25) and at the horizon (-0.2). Times in ms.


**Intel integrated, reps with other programs under 10%**

| Spot | Altitude | View | Draws | Triangles | GPU median ms | GPU p95 ms | Frame median ms | Frame p95 ms | Frame p99 ms | Reps used | Other GPU use % (used reps) |
|---|---:|---|---:|---:|---|---|---|---|---|---|---|
| downtown | 100 m | down | 128 (127-128) | 1436254 (1436254-1436518) | 11.74 (11.53-11.78) | 12.76 (12.61-21.93) | 16.7 (16.7-16.7) | 16.8 (16.7-33.3) | 16.8 (16.8-33.4) | 3 of 6 | 0.5-0.5 |
| downtown | 100 m | horizon | 118 (107-120) | 1383786 (1255608-1383947) | 10.95 (9.85-11.27) | 11.88 (10.93-12.28) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 4 of 6 | 0.5-1.6 |
| downtown | 250 m | down | 100 (99-119) | 1255833 (1170956-1411555) | 8.92 (8.79-11.51) | 10.36 (9.3-12.56) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 4 of 6 | 0.5-2 |
| downtown | 250 m | horizon | 88 (88-118) | 1042706 (1042514-1418152) | 9.8 (8.7-12.33) | 10.75 (9.01-12.82) | 16.7 (16.7-16.7) | 16.8 (16.7-16.8) | 16.8 (16.8-33.3) | 4 of 6 | 0.5-1.5 |
| spawn | 100 m | down | 91 (79-143) | 1144595 (953212-1616166) | 12.93 (8.42-17.18) | 20.55 (18.42-27.58) | 16.7 (16.7-16.7) | 33.4 (33.3-33.4) | 33.4 (33.4-33.4) | 3 of 6 | 0.4-0.6 |
| spawn | 100 m | horizon | 124 (124-124) | 1428914 (1428914-1428914) | 11.97 (11.97-11.97) | 12.95 (12.95-12.95) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 33.3 (33.3-33.3) | 1 of 6 | 0.5-0.5 |
| spawn | 250 m | down | n/a | n/a | n/a | n/a | n/a | n/a | n/a | 0 of 6 | n/a |
| spawn | 250 m | horizon | 82 (82-82) | 1017946 (1017946-1017946) | 13.42 (13.42-13.42) | 16.4 (16.4-16.4) | 16.7 (16.7-16.7) | 33.4 (33.4-33.4) | 33.4 (33.4-33.4) | 1 of 6 | 0.6-0.6 |

**NVIDIA RTX 5060 Laptop, all reps (the Intel share is the desktop's card and not this run's GPU)**

| Spot | Altitude | View | Draws | Triangles | GPU median ms | GPU p95 ms | Frame median ms | Frame p95 ms | Frame p99 ms | Reps used | Other GPU use % (used reps) |
|---|---:|---|---:|---:|---|---|---|---|---|---|---|
| downtown | 100 m | down | 127 (101-127) | 1436254 (1212660-1436254) | 1.29 (1.16-1.29) | 1.55 (1.42-1.59) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 56.4-68 |
| downtown | 100 m | horizon | 120 (107-120) | 1383947 (1255154-1383947) | 1.34 (1.17-1.36) | 1.48 (1.41-1.51) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 57.4-63.6 |
| downtown | 250 m | down | 100 (100-119) | 1256013 (1256013-1411555) | 1.17 (0.95-1.39) | 1.39 (1.32-1.53) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 51.3-68.7 |
| downtown | 250 m | horizon | 88 (88-118) | 1043048 (1042524-1418152) | 1.12 (0.99-1.28) | 1.24 (1.23-1.49) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 46.3-70.1 |
| spawn | 100 m | down | 143 (117-143) | 1616166 (1409496-1616166) | 1.34 (0.88-1.51) | 1.56 (1.49-1.7) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 58.6-67.9 |
| spawn | 100 m | horizon | 125 (121-125) | 1436221 (1420322-1436221) | 1.1 (0.81-1.34) | 1.54 (0.87-1.56) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 46.1-63.1 |
| spawn | 250 m | down | 120 (120-125) | 1419855 (1419801-1436046) | 1.3 (0.81-1.43) | 1.57 (0.85-1.58) | 16.7 (16.7-16.7) | 16.7 (16.7-16.8) | 16.8 (16.8-16.8) | 3 of 3 | 57.1-72.4 |
| spawn | 250 m | horizon | 102 (101-125) | 1358870 (1340282-1452183) | 1.31 (0.73-1.42) | 1.46 (0.79-1.58) | 16.7 (16.7-16.7) | 16.7 (16.7-16.7) | 16.8 (16.8-16.8) | 3 of 3 | 54.3-60 |

Reading: **Intel in flight is no worse than on foot**: GPU median 9-13 ms at 100 and 250 m over the spawn and downtown (fewer triangles when the camera looks to the horizon from 250 m over downtown, 1.04 M), frame median 16.7 ms, p95 16.7-33.4. Where there were 3 usable repetitions the p95 was 16.7-16.8 ms at downtown and 33.4 ms at spawn 100 m down. Spawn 250 m looking down has no clean repetition (all 6 had other use of 30-70% from the other agent); 6 of the 24 Intel configurations have a single clean repetition, so their spread is not shown. NVIDIA: GPU 0.7-1.5 ms, frame 16.7 / 16.7-16.8 / 16.8 ms, everywhere. Draw and triangle ranges are wide because the craft drifts (75 m on NVIDIA, up to 300 m under contention, per 240 frames) and the scene differs by position.

### (3) The 10-minute scripted route (`npm run perf:route`, once per GPU, 1280x720, High at the start)

| | Intel (ARL) | NVIDIA RTX 5060 |
|---|---|---|
| Frame p50 / p95 / p99 | 16.7 / 33.3 / 33.4 ms | 16.7 / 16.8 / 16.8 ms |
| Mean frame (fps) | 18.59 ms (53.8 fps) | 16.94 ms (59.0 fps, including the 8 s context-loss stall) |
| GPU timer median / p95 / p99 | 10.22 / 21.93 / 26.1 ms | 0.95 / 1.49 / 3.5 ms |
| Long tasks over 50 / over 100 ms | 15 / 6 | 15 / 5 |
| Of those over 100 ms | 114 and 119 ms (first summer, autumn) and 4 at the context restore (372 ms at most) | all 5 at the context restore (478 and 499 ms the longest); one of 98 ms at 180 s (first summer) |
| Draws max / triangles max | 171 / 1.88 M | 171 / 1.88 M |
| JS heap after GC, start to end | 246.9 to 259.1 MiB (0.66 MiB/min after 330 s, rise 2.5: below the flag of 3) | 246.9 to 259.3 MiB (0.57 MiB/min after 330 s, rise 2.8: below the flag of 3) |
| GPU content estimate | 259-261 MiB (232-246 after the restore, Low) | 259 MiB |
| Load, other use | 1.25-3.95; other programs 0.6% of the Intel GPU | 2.0-3.6; other programs 1% of the Intel GPU (not this GPU) |
| Teleports refused / console problems | 3 / 0 | 3 / 0 |

(The NVIDIA run's heap and per-window rows are in `route-nvidia-clean.md`; the route tool does not report tab PSS, so the working-set budget stays unmeasured.) On Intel, from the start to 450 s (High then Medium) the p50 is 16.7 ms and p95 33.3-33.4 ms in nearly every 30 s window, with 1,370-1,720 frames in 30 s (46-57 fps); after the context loss the game runs at Low and the p95 is 16.7-16.8 in most windows. The context-loss stall of the first frame is 8 s in both runs (the frame max).

### (4) Load time, long tasks over 50 and over 100 ms (`perf-report load`, 1080p, cold cache, localhost, build `9b6144b` = origin/main later in the day)

| GPU | Run | Title paint | Play-ready | Long tasks > 50 / > 100 ms | Longest |
|---|---|---:|---:|---|---:|
| Intel | 1 (cold browser start) / 2 / 3 | 160 / 56 / 48 ms | 9,047 / 8,315 / 8,573 ms | 30 / 22 / 24 and 9 / 6 / 5 | 205-217 ms |
| Intel | repeat 1 / 2 / 3 | 164 / 68 / 56 ms | 9,112 / 8,581 / 8,341 ms | 27 / 24 / 23 and 8 / 8 / 7 | 204-214 ms |
| NVIDIA | 1 / 2 / 3 | 384 / 80 / 80 ms | 8,943 / 8,553 / 8,418 ms | 24 / 22 / 22 and 9 / 8 / 7 | 427-446 ms |

**Play-ready is 8.3-9.1 s on both GPUs: over the 8 s budget, and not the 4.7-5.6 s of the 2026-12-01 load work.** The earlier figure was on a different build (that branch was a few hours old); on the build just before the PERF-503 culling it is already 7.8-8.6 s (last section), so it was not only that change. Long tasks over 100 ms: 5-9 per load, longest 205-217 ms on Intel and 427-446 ms on NVIDIA (a shader link or first upload; NVIDIA-specific and not examined). No long task over 100 ms in the 3 s after Play was enabled, except one of 66 ms.

### (2b) Contention test: was the earlier Intel slowness our own load? (yes, mostly)

Same build, same machine, back to back (1080p, look on, spawn / lawn / libraries, 3 rounds each = 9 numbers per row). First the clean window (other use 0.4-0.6%, load 1.3-2.4), then with a **deliberate second headless Chrome** (`--use-angle=gl`, a full-screen shader loop, 1920x1080, same GPU) held on during the whole run. The tool measured that second load as 43-54% of the Intel GPU (a separate 3 s probe read 71%), within the 40-85% of the earlier "contended" runs.

| Quality | Condition | GPU median ms (mean of 9) | Frame mean ms (fps) | Frame median / p95 ms |
|---|---|---:|---:|---|
| High | clean | 13.8 | 20.4 (49 fps) | 16.7 / 33.4 |
| High | second Chrome, 43-54% | **45.5** (3.3x) | **55.8** (18 fps, 2.7x) | 50 / 66.7 (up to 100 / 116.7) |
| Low | clean | 11.9 | 18.2 (55 fps) | 16.7 / 33.3 |
| Low | second Chrome, 43-45% | **28.6** (2.4x) | **41.8** (24 fps, 2.3x) | 33.3 / 50 (up to 100) |

Effect size: a competitor using 40-55% of the GPU multiplies GPU time by 2.4-3.3 and the mean frame by 2.3-2.7, and spreads the rounds (High GPU median 25-90 ms between rounds, against 12.9-14.5 clean). That reproduces the earlier published values (Intel 1080p High: GPU median 30-39 ms, frame median 33-50 ms, "slower than the baseline"), and shows the ordering Medium slower than High there was noise. **So the earlier Intel failure was mostly contention, not the build.** What is left on a quiet GPU is the 12-15 ms figure above. Not separated: headed against headless on this GPU, and the effect of a real display.

### (5) SPEC 12.3 budgets against the clean window

| Budget (MVP / stretch) | Result | Status |
|---|---|---|
| Title render < 4 s / 2.5 s | First contentful paint 48-384 ms on localhost (cold start 164-384 ms) | Met on localhost; broadband unmeasured |
| Play-ready < 8 s / 5 s | **8.3-9.1 s** on both GPUs, build `9b6144b` (7.8-8.6 s one commit before the culling) | **Missed** (MVP and stretch) |
| Core packs < 8 MiB / 5 MiB | world pack 0.40 MiB, props 0.03 MiB gzip | Met, with stretch |
| JS + CSS < 1.5 MiB / 900 KiB | 0.417 MiB gzip | Met, with stretch |
| Desktop High p95 < 20 ms / 16.7 ms | NVIDIA, 720p and 1080p, standing and in the 10-minute route: p95 16.7-16.8 ms, GPU 0.7-1.7 ms | Met, with the stretch within the 0.1 ms of the 60 Hz pacing; real display unmeasured |
| Integrated-GPU Medium 45 fps / 60 fps | Intel, quiet: Medium mean frame 19.7 ms at 1080p (51 fps) and 18.2 ms at 720p (55 fps); High 48-54 fps; the route High 720p 53.8 fps mean. Median frame 16.7 ms (60 fps) but p95 33.4 ms (30 fps) | **45 fps: met as a mean, missed as a p95. 60 fps: missed** (needs the owner's definition, OPS-900.8). Headless only |
| Mobile Low: 30 fps / 45 fps | No phone | Unmeasured |
| Long tasks after title: none > 100 ms / none > 50 ms | 5-9 over 100 ms in every load (longest 205-446 ms), 15 over 50 ms in the route, 5-6 over 100 ms in the route (4-5 at the context restore) | **Missed** (both) |
| Draw calls, Medium < 450 / 300 | at most 156 in views, 171 in the route | Met, with stretch |
| GPU texture memory, Medium < 512 MiB / 384 MiB | game's own estimate 259-261 MiB for textures, render buffers and vertex buffers (232-246 at Low) | Met by estimate; real GPU memory unmeasured |
| Tab working set < 700 MiB / 500 MiB | JS heap 247-259 MiB only; no tab PSS in this window | Unmeasured |

### (6) OPS-900.8 (integrated-GPU frame-rate budget): status with the real numbers

**Status: still open, owner's decision, but the premise changed.** The text "the Intel iGPU measures 33 ms median and 67 ms p95 at 1080p High" came from runs with other programs using 40-85% of the GPU. On a quiet GPU (other use under 10%, 3 repetitions or more per row): 1080p High **GPU 13.3-14.6 ms median, frame median 16.7 ms, p95 33.4 ms, mean 20.7 ms (48 fps)**; Medium 51 fps mean; Low 54 fps mean; 720p 54-59 fps mean; the 10-minute route 53.8 fps mean with p50 / p95 16.7 / 33.3 ms. A second Chrome using about half the GPU turns this into the old numbers (45 ms GPU, 18-24 fps mean). So:
- the 45 fps budget is met on average on the Intel iGPU when nothing else uses it, at every quality, but not as a p95 and not with any headroom (14 ms of GPU in a 16.7 ms tick; GPU p95 is 14-15 ms, so frames that take 33 ms are the ticks where compositing and the page's CPU time push past one tick); 60 fps is not met;
- any other GPU use by the player's machine (a browser tab, a video, a second game window) takes it below 45 fps, and quality levels do not help much (Low saves 1.5-2.5 ms of 14);
- options for the owner, with the real numbers: (a) keep 45 fps as a mean on a quiet GPU and document that, since it is already true; (b) fund triangle reduction (the frame is triangle-bound, 1.4-1.8 M triangles into 0.1-0.2 M pixels), where the first targets are the landmark roofs, ground surfaces and far facade LOD, a gain of tens of percent at best; (c) lower the target to 30 fps p95 for integrated GPUs, which is already met with margin. Not measured: a real display, a different iGPU, battery or balanced power profile (power-saver here), a phone.


### (7) Browser load cost of the PERF-503 face culling (`flush.ts`, commit `8bd2b42`)

Three production builds, same window rules (gate before each: load 1.9-2.8, other GPU use 1.3-2.7%, except the parent's second pass which started at 68% other use and is marked), `perf-report load` on the Intel GPU, 1080p, cold cache, 2 passes of 3 loads = 6 per build (the first load of each pass includes a cold browser start). Builds: the parent of `8bd2b42` (`83c4b6f`), `8bd2b42` itself, and origin/main (`9b6144b`, which also adds two later landmark commits).

| Build | Play-ready, median (range) | Tasks over 50 ms, median | Tasks over 100 ms, median (range) | Longest task, median (range) |
|---|---|---:|---|---|
| `83c4b6f` (before the culling) | 8,035 ms (7,846-8,566) | 27 | 5.5 (4-7) | 183 ms (151-334; 334 in the contended pass) |
| `8bd2b42` (the culling) | 8,915 ms (8,438-9,303) | 26 | 9 (6-11) | 267 ms (200-281) |
| `9b6144b` (origin/main) | 8,577 ms (8,315-9,112) | 24 | 7.5 (5-9) | 207 ms (204-217) |

The culling costs **about 0.6-0.9 s of play-ready** (8.0 to 8.6-8.9 s), 2-4 more tasks over 100 ms and a longest task 25-85 ms longer. That matches the 0.7 s measured in Node. Tasks over 50 ms are not more numerous (the cost is in fewer, larger tasks: per landmark the call is one task, since `landmarkSteps` yields between landmarks and not inside one). Together with the 8 s budget this build is over: the parent was already at 7.8-8.6 s.

**Recommendation: time-slice it with `src/core/slice.ts`, do not move it off the main thread, do not cache it at build time.**
- Off the main thread is the expensive option: the `Kit` state (buffers, volumes, solid ranges) is built incrementally by about 150 landmark functions and is not transferable cheaply, and a worker would need the whole landmark kit and the world.
- Caching at build time means storing each built landmark's removed face ranges in the pack, but the faces come from code (landmark builders) that is not part of the data pipeline; it would need a build step that runs the kit in Node and writes the result, and the pack would hold a list of ranges that goes stale on every landmark edit (the landmarks change daily). Poor fit.
- Slicing fits: `cullFlush` has one call site (`construct`, in `src/render/landmarks/build.ts`, which is already a generator run by `sliced`), and `coveredRanges` has two natural phases (build the face index, about half the cost, then test candidates one by one), so making `cullFlush` a generator that yields after the index and every few hundred candidates, called with `yield*`, gives turns of a few milliseconds and keeps the output identical (the candidates are tested in the same order, and `gone[f]` is set in order). It would not help the landmark builders themselves (`landmark.build(kit)`), which for the big landmarks (libraries) are also one task; check that with `perf:longtasks` after. I did not change the code: the change is small but wants a test that the sliced and unsliced results are equal for every landmark, and the coordinator asked for a change only when it is small and tested.


### What was not measured here

Phones and other browsers; a real display (headless 60 Hz pacing throughout); the power profiles other than power-saver; pixel look off; the route at 1080p, and at Medium or Low on Intel; an hour-long leak run; broadband loading; real GPU memory and tab working set; NVIDIA Medium and Low in motion. Intel flight configurations with fewer than 3 clean repetitions are marked in the table.

## Load time after PERF-505 (build-time face culling, sliced ground mask)

Method: `node tools/perf-steps.ts` (new: per-step performance measures, long tasks), Intel iGPU, headless `--use-angle=gl`, 1080p, cold cache, 2 passes of 3 loads alternating the build before (`cd18242`) and after, load average 2.2-3.3 before each (borderline, not clean). The first load of each pass includes the cold GPU process start (`getContext` 2.3 s) and is listed apart.

| Build | Play-ready, warm loads | First (cold) load | Tasks over 100 ms, warm | Longest task, warm |
|---|---|---|---|---|
| before | 9.2-10.0 s | 12.4, 12.7 s | 9-11 | 574-646 ms |
| after | 8.4-8.7 s | 11.2, 11.3 s | 6-7 | 228-324 ms |

Ranking before (wall, warm): ground layer 2.8 s (surfaces 1.7, mask 0.8), landmark build 0.9 s and face culling 0.95 s, snowbanks 0.7, facades 0.65, warm-up 0.68 (GPU), chunks 0.53, roofSnow 0.47. The culling is now 0.2 s (`public/data/cull-cache.json`, made by `npm run build`; a landmark whose hash differs is culled at runtime). **Play-ready is still over the 6 s target and the 8 s budget is not met on this run set**; tasks over 100 ms remain (shader compile in the warm-up, `setSize`, landmark builds of 110-140 ms). Not done: building landmarks in a worker or after Play.

## Progressive load (PERF-506): Play after the 150 m round the spawn, the rest between frames

What changed, in the order of the load: the decode worker builds the landmarks too, split with a second worker (about 1.3 s of one core, now beside the main thread: collision is exact for the whole campus from the start, so the player can be anywhere in it as far as collision goes); ring 0 (150 m round the spawn) is made before Play: facades and landmarks, the ground (surfaces, paint, curbs, stairs, stone faces, the lawn mask), roof snow and snowbanks, with sky, lighting, the avatar and the other layers as before; Play is enabled after the warm-up of that. Rings 1-4 (to 300, 500, 750 m, and the rest) are made after Play by `src/render/progressive/`, in turns of 8 ms of work after each drawn frame (16 ms while the player is within 100 m of the edge of what is built), over the same steps and the same materials as the whole-world layers, so a ring adds meshes and no shader. A ring is hidden until it is split into cells; its buffers are cut into batches of about 3 MB that are let go one per frame (one 20-40 MB upload was a task of 130-210 ms); and only then does the player's safe radius grow to it. While rings are missing the player (walking, bike, skiing, teleport) is kept inside the built part by the `Bounds` they read (`WorldBuild.safeRadius`, exact: the least distance of any item that is not built yet); flight, the dash, photo mode, the where-is clue and the shared link wait for the whole campus (a link starts a whole-world load); a quiet note ("The rest of the campus is still loading", EN/FR) shows until the last ring. Collision was chosen over the safe-radius-only option by measurement: the landmarks arrive 1.0-1.3 s after the page starts and unpacking them plus the collision index is 50 ms, so there was no reason to leave landmark collision for later.

Method: `node tools/perf-steps.ts` for the base (`b14b181`, the whole world first), `node tools/perf-progressive.ts` for this build, same machine, Intel iGPU (ARL, Mesa), headless `--use-angle=gl`, 1920x1080, one fresh browser per invocation with two loads, the first cold (new GPU process) and the second warm, three invocations; load average 1.8-2.9 before each invocation (gate: 3 or below); the user's own Chrome gpu-process was left alone. Play-ready is the time the Play button is enabled (animation-frame polling). "After Play" is until the last ring is built, with the player standing still.

| | Play-ready, cold (3 loads) | Play-ready, warm (3 loads) | Tasks over 50 / 100 ms, warm | Longest task, warm |
|---|---|---|---|---|
| base (whole world first) | 9.0, 8.5, 11.8 s | 8.6, 8.4, 8.7 s | 27-30 / 5-8 | 239-261 ms |
| this build, progressive | 5.5, 3.8, 5.4 s (reviewer: 5.5-5.7) | 3.7, 3.7, 3.8 s | 11-15 / 2-3 (none after Play) | 201-242 ms before Play, 70-98 ms after |
| this build, `?load=full` | 9.5 s | 7.6 s | 14 / 5 | 205 ms |

- **Play-ready under 5 s warm: reached (3.7-3.8 s). Cold it is 5.5 to 5.7 s (the GPU process has to start: `getContext` 2.2 s, native); 3.8 s only when the GPU process is already running, so cold is over 5 s.** The whole campus is built 13 to 16 s after the page starts warm and 16 to 26 s cold (the player stands still and the pace is 8 ms of work a frame; my own runs read 14-21 s warm).
- **No task over 100 ms: not reached.** After Play there is none (the longest is 70-98 ms). Before Play two or three remain in warm loads: `WebGLRenderer.setSize` of the first canvas (200-240 ms, a native wait on the GPU process), and the first use of the big shader programs in the warm-up (100-140 ms each; the shadow pass's programs are not covered by `compileAsync`), plus the page script itself at 90-130 ms in the first task. Removed in this work: the landmark message and the collision step (150 ms), the first draw of each ring (130-210 ms), the whole-canvas copy of a far ring's mask (100-140 ms), the paving read-back (0.4 s).
- **Frame time while the rest builds.** Frame interval p50 16.7, p95 33.3-50.0 ms, p99 50-117 ms, max 233-267 ms (not attributed: the samples include the Play click and the first game frame), main-thread time of a frame p95 3-4 ms. After the build, standing still: p50 16.7-50, p95 33.4-66.6 ms. The headless 60 Hz pacing makes every frame 16.7 or 33.3 ms, so a p95 under 33 would need under 5% slow frames, which this iGPU does not give even with nothing loading (p95 33.4 in the 2026-12-02 clean window); the build's p95 is the same as the idle p95 of the same run, in the runs where the GPU was not shared (33.3-33.4 against 33.4). The runs at 50 ms were also 50 ms afterwards: another program on the iGPU, not the build. I did not reach "p95 under 33 ms" and do not claim it.
- **What streams after Play**: facades and the landmarks' meshes of rings 1-4 (nearest ring first, each ring's buildings in cells), the ground of those rings (roads, paths, paint, curbs, stairs), their lawn mask (re-uploaded per ring), roof snow, snowbanks. Not streamed: the layers that are cheap and are seen near the player (props, barriers, flag, water, grass, weather, footprints) stay before Play; shader variants for other weathers and seasons are still compiled when the player changes them (the first summer and the first rain are 100-280 ms tasks as before).
- **Where ring 0 spends its time (warm)**: facades 80-110 ms, ground mask 90-110, edge context 60-85, surfaces 160-225, details 70-110, snow 150-220, chunks 110-170: 0.65-0.8 s in all, of which the main thread is busy; the 1.0-1.3 s before it is the wait for the landmark workers.
- **Output identical**: `tests/progressive-buildings.test.ts` and `tests/progressive-ground.test.ts` (the facades, the surfaces, the paint, curbs, stairs, stone faces and snowbanks of the rings together are the same triangles, bit for bit, as the whole), `tests/landmark-transfer.test.ts` (the worker's landmarks, and the two halves joined, equal the one build), `tests/paving-tiles.test.ts`; and `tests/progressive-load.browser.ts` (Play at once, walking, no console errors, the dash and a far teleport wait, and the five fixed poses end 0.013-0.023 of 255 from the full load, with clouds and snow held still: two full loads differ by 0.000).
- Not done: shader variants for the other weathers and seasons in the background; a fade-in for what a ring adds (the first ring has its snow, banks and paint, so nothing near the player appears late; far rings appear whole, a batch a frame, past 150 m); `requestIdleCallback` (the pace is the game's own frames).
- Robustness: a landmark worker that is killed, runs out of memory or is silent sends no error, so each worker has a timeout (20 s, 40 s on four cores or fewer) after which its landmarks are built on the main thread; a failure warns one line (`src/pack/workerReply.ts`, `tests/worker-reply.test.ts`; `tests/progressive-load.browser.ts` kills a worker and reaches the same triangle count). The prompts and quick-menu entries of what waits for the campus (dash H, fly, photo, where-is, share) are not shown while it loads; the menu lists them as "loading the campus".
