# TEST-501 Keep main green

Status: [ ]  # parent open; .1 still [R]
Updated: 2026-12-01
Tasktree path: phases/p5-stability/TASKTREE.md

## Goal

An overnight run stays shippable.

## Done When

check and smoke exit 0 on main and in CI.

## Notes

None yet.

## Verification

- TEST-501.2 (2026-12-01): CI smoke step added; awaiting first green Actions run → [Q].
- TEST-501.3: `npm run verify` → [x].
- TEST-501.4: `npm run ci:confirm` / confirm-ci.mjs → [x].
- TEST-501.5: `npm run pack:identity` → [x].
- Independent reviewer APPROVE for .2–.5 tokens above.
