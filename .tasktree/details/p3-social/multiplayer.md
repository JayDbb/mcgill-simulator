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

- FEAT-301.1/.4/.5/.6 (justin-cursor): MpClient rooms/reconnect, remote poses, peer pool, Online tab. [Q].
- FEAT-301.2 (justin-cursor): 16-byte poseCodec encode/decode. Stretch [Q].
- FEAT-301.3 (justin-cursor): movement plausibility checks. Stretch [Q].
- **TEST-502.5 (2026-12-01):** `poseCodec.ts` and `plausibility.ts` wait for Phase 3 multiplayer wiring (INF-301 / FEAT-301 shell). Do not import them into the single-player `main.ts` until then.

## Verification

- FEAT-301.2: independent reviewer APPROVE. `npm run check` pass (84 tests). Marked [Q].
- FEAT-301.3: independent reviewer APPROVE. plausibility checks. Marked [Q].
- TEST-502.5: Phase 3 wait recorded here and in `integration.md`.
