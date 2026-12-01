# Pixel look: frame times (ART-102.5)

Measured 2026-12-01 on a shared, busy machine. Not reviewed. This covers the pixel look over the gray-box geometry with the `duskLight` layer only. It is not `PERF-501` or `ART-114.3`.

## Summary

- **RTX 5060 Laptop:** with Chrome's normal pacing, the median frame interval was 16.7 ms (60 Hz) at 720p and 1080p, on and off. 0.4% to 4.0% of frames were late, with the machine's 1-minute load between 12 and 29.
- **GPU time for the game's draw calls:** at 1080p the median was lower with the look on, on both GPUs (Intel 4.0 ms on, 6.4 ms off; NVIDIA 0.12 ms on, 0.77 ms off). At 720p on and off were close (means within 0.04 ms).
- **60 Hz on the Intel integrated GPU: unverified.** The machine's load rose from 11 to 44 during that run and many frames were late with the look both on and off.

## Setup

- 24 CPU threads; NVIDIA GeForce RTX 5060 Laptop and Intel Arrow Lake-U integrated graphics (Mesa). Linux 7.0.
- Chrome 151.0.7922.173, headless, `--ignore-gpu-blocklist --use-angle=gl`, device scale factor 1. The renderer string of each run is quoted below.
- Other agents were running browsers, tests and other jobs at the same time. The load figures are Linux 1-minute load averages.
- Production build, the five fixed poses, 3 rounds, on and off alternating in order. Each page skips 60 frames and then records about 300, so each row has 4500 frame intervals.
- With the look on, the canvas is 640x360 at both sizes, with a 4x multisampled target of the same size and one grading pass. With it off, the canvas is the window size with the browser's antialiasing, as before this change.

## Method

`npm run build && node tools/measure-pixel.ts paced` (add `GPU=nvidia` for the NVIDIA card on this hybrid laptop).

- **Frame interval:** time between `requestAnimationFrame` callbacks. A frame is late above 17.7 ms.
- **GPU time:** an `EXT_disjoint_timer_query_webgl2` query around the game's own frame callback. It leaves out the browser's upscale and compositing. Timings can include other processes' work on a shared GPU, and an idle GPU may run at a low clock.

## Paced, NVIDIA

`ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 5060 Laptop GPU/PCIe/SSE2, OpenGL 4.5.0)`. Load 29.1 at the start, 11.6 at the end. Times in ms.

| Window | Look | Interval median / p95 / p99 | Late of 4500 | GPU mean / median / p95 / p99 |
|---|---|---|---:|---|
| 1280x720 | on | 16.7 / 17.4 / 19.6 | 179 | 0.29 / 0.11 / 0.84 / 1.26 |
| 1280x720 | off | 16.7 / 17.3 / 19.5 | 150 | 0.27 / 0.20 / 0.76 / 1.06 |
| 1920x1080 | on | 16.7 / 17.0 / 17.2 | 18 | 0.24 / 0.12 / 0.72 / 1.04 |
| 1920x1080 | off | 16.7 / 17.0 / 17.3 | 27 | 0.86 / 0.77 / 1.36 / 1.61 |

## Paced, Intel integrated

`ANGLE (Intel, Mesa Intel(R) Graphics (ARL), OpenGL 4.6)`. Load 10.9 at the start, 44.4 at the end.

| Window | Look | Interval median / p95 / p99 | Late of 4500 | GPU mean / median / p95 / p99 |
|---|---|---|---:|---|
| 1280x720 | on | 17.5 / 30.0 / 52.7 | 2165 | 4.25 / 3.96 / 8.90 / 15.32 |
| 1280x720 | off | 18.1 / 32.0 / 60.3 | 2449 | 4.21 / 4.18 / 7.74 / 13.94 |
| 1920x1080 | on | 32.4 / 51.2 / 80.3 | 3863 | 5.13 / 4.04 / 10.67 / 32.45 |
| 1920x1080 | off | 35.5 / 58.6 / 97.6 | 3657 | 6.72 / 6.35 / 12.26 / 35.61 |

## Synchronised, Intel integrated (inconclusive)

`finish` mode: vsync and the frame limit off, with a one-pixel read-back after each frame so the interval includes drawing. An earlier version of the script without the GPU timer. Load 13.1 at the start and 27.4 at the end.

| Window | Look | Median | Mean | p95 | p99 |
|---|---|---:|---:|---:|---:|
| 1280x720 | on | 6.9 | 19.5 | 55.6 | 263.1 |
| 1280x720 | off | 7.0 | 14.9 | 30.6 | 130.7 |
| 1920x1080 | on | 9.4 | 21.0 | 44.1 | 196.6 |
| 1920x1080 | off | 10.2 | 16.0 | 36.7 | 41.1 |

The medians are level or slightly lower with the look on, but the means and tails are higher. These runs cannot tell whether the tails come from the look or from the load. The paced Intel run above did not show the same one-sided tail. **Repeat on an idle machine before drawing a conclusion about stalls.** An earlier run of this mode, with load falling from 47 to 8, was noisier still (means 33 to 39 ms in all four rows).

## Discarded runs

- Unlimited frame rate without a read-back: 0.5 ms median in all four rows. The intervals did not wait for the GPU.
- A first GPU timer that spanned a whole frame interval: it read 12 to 15 ms, close to the 16.7 ms period, because it counted idle time.

## Not measured

- An idle machine, a headed window on a real display, or a display faster than 60 Hz.
- Walking with the HUD, minimap and camera movement; the poses hold the camera still.
- The sky, ground, facade and prop layers being built in parallel.
- The browser's cost of upscaling and compositing the canvas, on the GPU timer.
- Device pixel ratios other than 1, phones, Firefox and Safari.
