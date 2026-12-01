# FEAT-301 Multiplayer presence

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p3-social/TASKTREE.md
Spec: SPEC.md §8.1, §13.2

## Goal

Roomed avatars with server validation.

## Done When

Smooth under latency and loss; 120 remote avatars tested.

## Notes

- FEAT-301.2 (justin-cursor): 16-byte poseCodec encode/decode. Stretch [Q].

## Verification

- FEAT-301.2: independent reviewer APPROVE. `npm run check` pass (84 tests). Marked [Q].
- FEAT-301.3: independent reviewer APPROVE. plausibility checks. Marked [Q].
