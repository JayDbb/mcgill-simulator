# FEAT-401 Fun Mode abilities

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p4-fun/TASKTREE.md
Spec: SPEC.md §5.4

## Goal

Optional abilities isolated behind a capability registry.

## Done When

Each ability toggles alone; normal movement tests still pass.

## Notes

- FEAT-401.5 (justin-cursor): glider physics in src/player/; mesh requested from Brik. [Q].
- FEAT-401.4 (justin-cursor): optional PlayerAbilities.doubleJump + airJumps. Stretch [Q].

## Verification

- FEAT-401.4: independent reviewer APPROVE. Marked [Q].

- FEAT-401.7 (2026-12-01): chargeJump ability + MoveIntent.chargeJump; hold/release launch. Reviewer APPROVE → [Q].
- FEAT-401.3 (2026-12-01): wallRun ability + wallrun mode + kick-off; off by default. Reviewer APPROVE → [Q].
- FEAT-401.2 (2026-12-01): webSwing ability + raycast attach, swing, zip; off by default. Reviewer APPROVE → [Q].
- FEAT-401.8 (2026-12-01): roll ability + timed dodge/landing roll; anim stand-ins; render clip lane-request. Reviewer APPROVE → [Q].
- FEAT-401.6 (2026-12-01): ledgeGrab ability + hang mode; fall attach, jump mount, releaseLedge drop; climb anim/wire stand-in. Reviewer APPROVE → [Q].
- FEAT-401.1 (2026-12-01): Fun Mode tab + master switch + ability registry (mcgill.fun.v1); fun action bindings; shell wires toPlayerAbilities. Reviewer APPROVE → [Q].
- FEAT-401.9 (2026-12-01): conditional touch Swing/Glider via setFunButtons; hidden unless Fun enables them. Reviewer APPROVE → [Q].
