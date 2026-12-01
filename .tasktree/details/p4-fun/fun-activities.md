# FEAT-402 Fun variants of activities

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p4-fun/TASKTREE.md
Spec: SPEC.md §5.5-5.6

## Goal

Fun rules for Campus Dash and tag.

## Done When

Separate local and online Fun boards; server validates Fun movement.

## Notes

- FEAT-402.2 (2026-12-01): client `checkFunMovementPlausibility` for Fun envelopes; server must call it when tag `fun: true` (lane request). Reviewer APPROVE → [Q].
- FEAT-402.1 (2026-12-01): local Fun vs Regular Dash boards via DashMode; H starts Fun when Fun Mode on; HUD labels + history filter. Online Fun board still needs server (out of this seat's edit set).

## Verification

- FEAT-402.2: independent reviewer APPROVE. Marked [Q].
- FEAT-402.1: check+smoke; reviewer APPROVE → [Q]. Online Fun board still server-side.
