# TEST-101 Tests, deployment and MVP gate

Status: [ ]
Updated: 2026-12-01
Tasktree path: phases/p1-mvp/TASKTREE.md
Spec: SPEC.md §15, §16, §17

## Goal

Prove the MVP with a local production build. Publishing is in OPS-900.

## Done When

10-minute route with no terrain fall-through, camera clipping or long task over 100 ms after warm-up.

## Notes

`tools/exit-route.ts` walks Campus Dash–style waypoints (Roddick → Arts → Redpath → Lower Field → Roddick) for `EXIT_ROUTE_SECONDS` (default 600). It samples camera-inside-building, fall-through, and PerformanceObserver long tasks after a 5 s warm-up. JSON is written to `artifacts/exit-route.json` (gitignored).

## Verification

TEST-101.6 exit route (2026-12-01T06:14:11.818Z):

- Command: `npm run build && EXIT_ROUTE_SECONDS=600 node tools/exit-route.ts`
- Renderer: ANGLE (Apple, ANGLE Metal Renderer: Apple M5, Unspecified Version)
- Duration: 600.5 s requested/elapsed; 1162 samples at 500 ms
- Camera inside building: 0/1162
- Terrain fall-through events: 0
- Long tasks >100 ms after warm-up: 0 (observer installed; none reported)
- Final mode: ground; draw calls: 4
- Result: pass
