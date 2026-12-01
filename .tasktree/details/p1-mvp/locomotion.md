# FEAT-103 Character physics and collision

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p1-mvp/TASKTREE.md
Spec: SPEC.md §5.1, §16.1

## Goal

Deterministic 60 Hz kinematic controller with interpolation.

## Done When

Same behaviour at 30-120 fps; Roddick to upper campus without collision failure.

## Notes

- FEAT-103.4 (justin-cursor): walk/strafe/sprint/jump live in `stepPlayer`. Intent axes clamp to [-1, 1]. Work ahead of REL-001 on stand-in terrain.
- FEAT-103.5 (justin-cursor): stepHeight/climbHeight auto-elevate; MoveMode includes climb; ledge drop beyond groundSnap. Needs world surfaceHeight solid tops.

## Verification

- FEAT-103.4: independent reviewer APPROVE. `npm test -- tests/player-movement.test.ts tests/physics.test.ts` pass; `npm run check` pass (45 tests). Marked [Q] until REL-001.
- FEAT-103.5: independent reviewer APPROVE. step-up/climb/ledge in stepPlayer; `npm run check` pass (51 tests). Real-pack tops need Brik surfaceHeight. Marked [Q] until REL-001.
- FEAT-103.6: independent reviewer APPROVE. ceiling clamp in air; sweep/wall tests. Marked [Q] until REL-001.
- FEAT-103.7: independent reviewer APPROVE. AnimClip on PlayerState.anim. Marked [Q] until REL-001.
- FEAT-103.1: independent reviewer APPROVE (consumer). Spatial indexes remain world/FEAT-103.2. Marked [Q] until REL-001.
- FEAT-103.3: independent reviewer APPROVE. FixedStepper + main lerp. Marked [Q] until REL-001.
