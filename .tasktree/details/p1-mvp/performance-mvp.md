# PERF-101 Instrumentation and budgets

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p1-mvp/TASKTREE.md
Spec: SPEC.md §12.3-12.4, §16.3

## Goal

Measure before optimising.

## Done When

MVP desktop budgets are measured and met on the documented available machine. Other hardware is OPS-900.1.
If it has no usable GPU, say so and leave frame-rate budgets unverified; add them to OPS-900.

## Notes

Early measurement, 2026-11-30, not a budget check. Gray-box prototype before the review fixes, production build, headed Chrome 151 under automation, one laptop's Intel Arrow Lake integrated GPU on X11 (NVIDIA RTX 5060 idle when queried afterwards). requestAnimationFrame intervals, ~150 frames, median / p95 ms:

| Viewport | Empty WebGL clear | Campus |
|---|---|---|
| 320x180 | 6.1 / 12.1 | 6.1 / 12.2 |
| 1280x720 | 12.1 / 24.2 | 12.2 / 24.3 |
| 1920x1080 | 12.2 / 24.3 | 18.2 / 30.3 |

Headless Chrome was much slower (campus median 33 ms) and is not a useful frame-rate measure here. At 1080p this does not hold 60 fps at p95.

## Verification

Not started.
