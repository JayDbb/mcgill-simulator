# PERF-101 Instrumentation and budgets

Status: [ ]
Updated: 2026-12-01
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

### PERF-101.1 baseline machine #decision

**Options**
1. Keep the 2026-11-30 Arrow Lake / X11 notes as the only baseline.
2. Adopt the current Justin seat machine (Apple M5 MacBook Air) as the overnight MVP budget baseline, and keep the Arrow Lake notes as historical.
3. Declare no usable GPU and move frame-rate budgets to OPS-900.

**Choice:** option 2.

**Reason:** This clone's production smoke already runs headed Chrome on Apple M5 Metal (`ANGLE Metal Renderer: Apple M5`). It has a usable GPU, so frame-rate work stays on-tree. Reversible by editing this section.

**How to reverse:** Change the baseline block below to another machine or mark frame-rate budgets OPS-900, then re-run PERF-101.3–.5.

**Baseline (2026-12-01)**
- Device: MacBook Air (Mac17,4), Apple M5, 10 CPU cores (4P+6E), 10 GPU cores, 32 GB RAM
- OS: macOS 26.5.2 (arm64)
- Display: Built-in Liquid Retina 2880×1864
- Browser for smoke/exit route: Chrome channel via Playwright, WebGL2 ANGLE Metal (Apple M5)
- Usable GPU: yes

## Verification

PERF-101.1: independent review APPROVE (Apple M5 MacBook Air baseline; Arrow Lake notes historical).
