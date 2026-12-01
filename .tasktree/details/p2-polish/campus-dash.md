# FEAT-207 Campus Dash

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p2-polish/TASKTREE.md
Spec: SPEC.md §5.5

## Goal

Offline five-checkpoint activity.

## Done When

Any-order run completes with results and local history of 20 runs.

## Notes

- FEAT-207.1 #decision (justin-cursor): adopt SPEC §5.5 recommended checkpoints — Roddick Gates, Arts steps, Redpath Museum, Y-Intersection, Three Bares. Stored in `src/player/dash.ts` as `DASH_CHECKPOINTS` with lat/lon. Reversible by editing that list.
- Safety = not water + `teleportPlayer` accepts. Reachable = sprint steering from Lower Field spawn (0,0) within 90 s / 3 m.

## Verification

- FEAT-207.1: independent reviewer APPROVE (decision + code). `npm run check` pass (66 tests). Marked [Q].

- FEAT-207.2–.4: reachable via TEST-502.3 (H start, hold abandon, markers, capture flash, results+history). Independent review APPROVE → [Q] 2026-12-01.
