# ART-111 Campus life

Status: [x]
Updated: 2026-12-01
Tasktree path: phases/p1v-look/TASKTREE.md

## Goal

Small movement so the campus does not feel empty, offline.

## Done When

Ambient life is visible, never blocks the player and can be turned off.

## Notes

- ART-111.1 (2026-12-01): path walkers + instanced figures in `src/life/`; enable with `?life=1` until smoke DRAW_LIMIT +1. Reviewer APPROVE → [x].
- ART-111.2 / .4 (2026-12-01): squirrels flee on shared mesh; `lifeDensity` display setting. Reviewer APPROVE → [x].
- ART-111.3 (2026-12-01): roof steam puffs; same `?life=1` gate. Reviewer APPROVE → [x].

## Verification

- ART-111.1–.4: `npm run check` + `npm run smoke` passed; independent reviewer APPROVE.
- Parent close (2026-12-01): children all [x]; `npm run check` exit 0; independent reviewer APPROVE → [x].
