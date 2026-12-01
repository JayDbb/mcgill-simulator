# DOC-002 Spec corrections

Status: [ ]
Updated: 2026-12-01
Tasktree path: phases/decisions/TASKTREE.md
Spec: SPEC.md whole spec

## Goal

SPEC.md stops contradicting itself once the decisions are made.

## Done When

SPEC.md is updated and an independent reviewer approved the changes.

## Notes

2026-12-01: SPEC.md edited to match `product-decisions.md`. New statements are labelled `RECOMMENDED (McGill...)` or sit in McGill plan lists (§3.3 priority list, §15, §18). No line labelled CONFIRMED or INFERRED was changed. **Reviewer: pending (DOC-002.1).**

| Task | Problem | Fix | SPEC sections |
|---|---|---|---|
| DOC-002.2 | MVP boundary versus a landmark list with McIntyre and Molson; the list also exceeds the MVP's five heroes | The list is campus priority; Pine stays the north edge; west edge includes McIntyre; Molson to Phase 4 | 3.3, 15 |
| DOC-002.3 | Fun Mode "phase 3" (5.4) versus Phase 4 (15, 20); Fun boards and tag before Fun Mode exists | Phase 4; Phase 3 boards and tag Regular only | 5.4, 5.5, 5.6, 15 |
| DOC-002.4 | The McGill title inherits a live online count, but offline builds have no server | Offline builds and unreachable sessions hide it; no fake values | 4.1 |
| DOC-002.5 | No French UI requirement or Quebec privacy review | English and French UI; Law 25 review before collecting personal information | 7.5 (new), 14.2, 15 |
| Follows OPS-001 | Points left open or unstated | Audience, interiors, Macdonald (replaces the OPEN line), swimming, snow, mobile, extent, art | 3.2, 3.3, 5.1, 6.3, 9.5, 15, 18 |
| Found while editing | §9.2 said real weather "can be phase 3"; §15 puts live weather in Phase 4 | Phase 4 | 9.2 |

DOC-002.5 limits: this adds the requirement for a review. It is not the review and states no Law 25 obligation or compliance. The names (Law 25 is 2021, c. 25; the private-sector act is CQLR c. P-39.1, https://www.legisquebec.gouv.qc.ca/en/version/cs/P-39.1) were checked through web search results only; the statute text was not read. Whether French-language law applies to this UI was not researched. A French UI exists in `src/ui/locale.ts` (UX-101.2 is `[Q]`); its text is unreviewed (UX-201.3).

Not changed: SPEC §5.1's confirmed list and `WorldCollision.waterAt`; the §13.2 protocol sketch (a note in §5.6 covers its `fun` field).

Reverse: revert the SPEC.md commit, or edit the labelled paragraphs after a new decision.

## Verification

Written; awaiting independent review. The author read `git diff SPEC.md`: no CONFIRMED or INFERRED line appears as removed or changed.
