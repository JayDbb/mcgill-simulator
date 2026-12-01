# UX-201 Accessibility and QA pass

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p2-polish/TASKTREE.md
Spec: SPEC.md §14.1, §16, §17

## Goal

Close accessibility gaps and verify polish.

## Done When

Accessibility checklist and visual checks pass with evidence on the available machine.

## Notes

- UX-201.1/.3/.4 [Q] (justin-codex). UX-201.2 [Q] (justin-cursor).
- UX-201.5 (2026-12-01): main-menu return + `tests/ui-menu-memory.browser.ts` (20 cycles); check+smoke; reviewer APPROVE → [Q].

## Verification

- UX-201.5: `npm run check`, `npm run smoke`, `node tests/ui-menu-memory.browser.ts` — passed; independent reviewer APPROVE.
