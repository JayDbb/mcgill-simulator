# FEAT-205 Character customization

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p2-polish/TASKTREE.md
Spec: SPEC.md §7.3

## Goal

Procedural customizable avatar.

## Done When

Choices preview live and persist locally.

## Notes

- FEAT-205.1 (justin-cursor): clip exposure via PlayerState.anim (includes bike). Codex draws meshes.

## Notes (continued)

- FEAT-205.2 [B]: body/top/hair mesh variants need Brik hooks in src/render/character (cannot edit render from this seat). Coat clothing uses existing OUTFITS.
- FEAT-205.3 (2026-12-01): name ≤24 in Character tab; reviewer APPROVE → [Q].
- FEAT-205.4 (2026-12-01): look code, reset, persistence (incl. mcgill.outfit.v1 / ?coat=), live coat rebuild preview; reviewer APPROVE → [Q].

## Verification

- FEAT-205.1: independent reviewer APPROVE (Cursor half). `npm run check` pass (81 tests). Marked [Q].
