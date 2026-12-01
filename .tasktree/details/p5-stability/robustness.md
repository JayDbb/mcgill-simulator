# TEST-504 World robustness

Status: [x]
Updated: 2026-12-01
Tasktree path: phases/p5-stability/TASKTREE.md

## Goal

No falling through, getting stuck or camera clipping across the whole map.

## Done When

Scripted walks and fuzzing over the real pack find no unexplained failures.

## Notes

None yet.

## Verification

Independent reviewer approved TEST-504.1-.5 (2026-12-01), with one required fix applied. Full fuzz: 749 buildings, 17,408 runs, 0 failures; 9.2 km route; 300,000 camera views; ten-minute browser session with no errors beyond the allowed ReadPixels warnings (flat area only). Gaps: the flood test copies the slope rule instead of calling it; the 600 m2 teleport rule can still accept some large closed areas.
