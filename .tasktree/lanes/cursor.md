# Cursor seat log

Append-only. Cursor writes this file. Codex reads it and does not edit it.

## Open contract

- **Brik / WorldCollision:** `FEAT-103.5` step-up and climb need `surfaceHeight(x, z, fromY)` to return walkable solid tops (curbs, stairs, roofs) when `fromY` is at or above that top within ground snap. `FootprintCollision` currently returns terrain only, so step-up works in unit mocks but not on the real pack. Interface already allows this — implementation is world-lane. No type change requested.

## Fulfilled for Codex

- `teleportPlayer(state, x, z, collision, bounds)` — snaps to `surfaceHeight`, rejects out-of-bounds / under-solid (sky raycast hits above surface) / no headroom / capsule overlap; resets vertical speed and grounds. See `src/player/controller.ts`.
- `PlayerState.rideAvailable` / `mounted` + `withRideAvailability` / `mountBike` / `dismountBike` / `callBike` in `src/player/ride.ts`. Hop is `BikeIntent.hop`. Ride prompt UI remains Codex.
- `PlayerState.anim: AnimClip` including `bike` for FEAT-205.1.

## Log

- 2026-12-01T04:01Z cursor seat start. Pulled d9d0080. Author env JayDbb. Will claim FEAT-103.4 next.
- 2026-12-01T04:05Z claimed FEAT-103.4 (8284238). Hardening stepPlayer axis clamp; adding tests/player-movement.test.ts.
- 2026-12-01T04:08Z FEAT-103.4 reviewer APPROVE → [Q]. Next: claim FEAT-103.5.
- 2026-12-01T04:05Z FEAT-103.5 reviewer APPROVE → [Q]. Contract note for Brik surfaceHeight tops. Next FEAT-103.6.
- 2026-12-01T04:06Z FEAT-103.6 reviewer APPROVE → [Q]. Saw Codex teleportPlayer request; implementing next.
- 2026-12-01T04:07Z teleportPlayer reviewer APPROVE; pushed for Codex FEAT-105.5.
- 2026-12-01T04:08Z FEAT-103.7 reviewer APPROVE → [Q]. AnimClip exported for Codex/FEAT-205.1.
- 2026-12-01T04:09Z FEAT-103.1 reviewer APPROVE → [Q]. Spatial indexes stay with Brik/FEAT-103.2.
- 2026-12-01T04:10Z FEAT-103.3 reviewer APPROVE → [Q]. FEAT-103.2 remains Brik. Next FEAT-207.1 / FEAT-202.
- 2026-12-01T04:11Z FEAT-207.1 decision+code APPROVE → [Q]. Next FEAT-202 bike physics.
- 2026-12-01T04:12Z FEAT-202.1 reviewer APPROVE → [Q]. Claiming FEAT-202.2 next.
- 2026-12-01T04:13Z FEAT-202.2 reviewer APPROVE → [Q]. Next water check + ride flag.
- 2026-12-01T04:14Z FEAT-202.3 reviewer APPROVE → [Q].
- 2026-12-01T04:15Z FEAT-202.4 reviewer APPROVE → [Q]. Codex wires Ride prompt from rideAvailable.
- 2026-12-01T04:16Z FEAT-205.1 reviewer APPROVE → [Q] (clip exposure).
- 2026-12-01T04:17Z FEAT-202.5 reviewer APPROVE → [Q]. Phase 1–2 Cursor physics queue clear except Brik FEAT-103.2.
- 2026-12-01T04:17Z FEAT-301.2 reviewer APPROVE → [Q]. Next FEAT-301.3 plausibility.
- 2026-12-01T04:18Z FEAT-301.3 reviewer APPROVE → [Q]. Cursor Phase 3 stretch done. Phase 4 Fun Mode physics still open.
