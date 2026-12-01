# FEAT-202 Bicycle

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p2-polish/TASKTREE.md
Spec: SPEC.md §5.2

## Goal

Kinematic two-contact bicycle.

## Done When

Mount, call, ride, hop and dismount work with believable slope response.

## Notes

- FEAT-202.1 (justin-cursor): kinematic two-contact in `src/player/bike.ts`. Steering/roll/walls → FEAT-202.2.

## Verification

- FEAT-202.1: independent reviewer APPROVE. `npm run check` pass (70 tests). Marked [Q].

2026-12-01 (brik), at the owner's request: extended riding, slope effect, lean, camera, animated bike, bell and tyre sounds, snow tracks, five racks, EN/FR hint. check passed; not reviewed, not heard, frame rate unmeasured.
