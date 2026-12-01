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

NVIDIA, 1280x720 screenshots, High, `vista` pose only, 60 consecutive frames per row, Reduced motion on. The turn is 0.1 art pixel per frame; the sidestep is 0.01 m per frame. These are pixel values, not timings. The tool was stopped later in the same run; the saved frames of this pose were complete and were scored afterwards with `tools/perf/shimmer.ts`.

| Move | Look | Mean change /255 | Pixels stepping by more than 16, % per frame | Pixels flickering (step undone within 3 frames), % per frame |
|---|---|---:|---:|---:|
| turn | on | 0.841 | 1.837 | 0.538 |
| turn | off | 0.962 | 1.527 | 0.500 |
| sidestep | on | 0.300 | 0.631 | 0.196 |
| sidestep | off | 0.371 | 0.496 | 0.163 |

- With the look on, the mean change is lower, but 20-27% more pixels make visible steps and 8-20% more flicker. On this pose the look does **not** reduce shimmer by these measures.
- **The still-camera control was not saved**, so the part that is not caused by camera movement (for example drifting cloud) is unknown. Other poses, Low and Intel are unmeasured.
- A person should still watch, while turning and walking slowly on a real screen: window grids and mullions on the large facades, bare tree twigs, lamp posts and lamps, roof edges against the sky, the cross and treeline on Mount Royal, stars, and distant paths and curbs. Also watch with snow falling and in summer grass, which these captures leave out. A score cannot say whether crawling is objectionable.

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

The route on NVIDIA; any route at 1080p, Medium or Low; the 10-minute route and its warnings and memory; moving-camera frame times without contention; headless runs of the final tools; the GPU cost breakdown; any Low improvement; chunk culling on against off; the still-camera control and the other pan poses; the new overlay lines and the frame-cap fix in a browser; the balanced or performance power profiles; phones, other browsers and device scale factors other than 1; `npm run smoke` on this change.

## Independent check, 2026-12-01

An independent reviewer re-ran `perf-report load` headless on the Intel GPU: play-ready 7.80-7.91 s, longest load task 4.25-4.28 s. The developer overlay shows fps, p95, draws, heap, quality, shadow cadence and chunks in a browser. Route, views and pan parts of the tools were not re-run, and ART-102.2 stays blocked because its still-camera control was not saved.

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
