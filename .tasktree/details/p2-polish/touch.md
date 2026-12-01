# FEAT-206 Touch controls

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p2-polish/TASKTREE.md
Spec: SPEC.md §6.3

## Goal

Real mobile layout.

## Done When

Touch flows pass in browser emulation in Low. Emulation is not a phone frame-rate result; that is OPS-900.1.

## Notes

- FEAT-206.1–.3: coarse stick/jump/bike, drag look + pinch, 132/108 minimap + safe-area layout.
- FEAT-206.4 (2026-12-01): Playwright Chrome mobile context `390x844` + `hasTouch` + forced `(pointer: coarse)` showed `#touch-controls` visible, `body.touch-hud`, minimap 108×108. Screenshot `artifacts/feat-206-4-mobile.png` (gitignored). Phone frame-rate remains OPS-900.1.

## Verification

- FEAT-206.1–.3: check + smoke + reviewer APPROVE → [Q].
- FEAT-206.4: browser emulation evidence above + reviewer APPROVE → [Q].
