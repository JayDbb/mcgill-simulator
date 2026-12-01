# FEAT-403 Expansion

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p4-fun/TASKTREE.md
Spec: SPEC.md §15

## Goal

New areas only after separate decisions.

## Done When

Each expansion is decided: approved ones have their own subtree and gate; others are marked [-].

## Notes

None yet.

## Verification

Not started.

### FEAT-403 .1 to .3 #decision

2026-12-01. **Reviewer: independent subagent, 2026-12-01.** Nothing is marked `[-]` until a fresh reviewer approves. The tasktree owner sets the status. Consistent with OPS-001.4, .5, .7 and .9 in `decisions/product-decisions.md`.

If all three are approved as `[-]`, nothing is approved for building, so no expansion subtree or gate is created. This meets the parent's done-when. `[-]` means deferred here, not ruled out for good. SPEC §15 still lists these under Phase 4 "Deliver" (live weather and events only if justified); whoever owns SPEC should add a pointer to this record.

#### FEAT-403.1 Additional campus areas

- **Options:** (1) add Molson Stadium now; (2) widen the downtown bounds toward several areas; (3) add no area now; (4) leave the task open.
- **Choice:** option 3, mark `[-]`. This includes Molson Stadium. FEAT-201.8, deferred to this task by OPS-001.5, is then not planned too. McIntyre is unaffected: it is inside the current extract and stays with FEAT-201.7.
- **Reason:** OPS-001.5 found Molson north of Pine, absent from the committed extract and past the north bound. It needs a wider query, wider bounds, a new terrain window, new provenance and a rebuilt pack, which also affects pack size and draw cost (not measured). VISION puts a campus worth exploring first, and earlier phases are still open. No other area is proposed.
- **Reverse:** a new reviewed decision for a named area, with its own subtree and gate. For Molson, follow OPS-001.5's "Reverse": north bound at least 45.5113, add stadiums to the Overpass query, refetch OSM and terrain, update provenance and rebuild the pack. Verify walking access across Pine.

#### FEAT-403.2 Macdonald Campus

- **Options:** (1) build it now as a separate world and pack; (2) extend the downtown frame to include it; (3) not planned for now; (4) rule it out permanently.
- **Choice:** option 3, mark `[-]`. This is the Phase 4 decision OPS-001.4 left to this task. If it is ever built, it is a separate world and pack.
- **Reason:** the repository has no data for it; the extract covers only the downtown bounds. It would need its own sources, licence records, terrain, landmarks, checks and a way to switch worlds. VISION is met first by the downtown campus. Not building keeps every option open, so permanent exclusion is unnecessary. Option 2 contradicts OPS-001.4.
- **Reverse:** a new reviewed decision with a subtree and gate, starting with a data and licence evaluation like DATA-001.

#### FEAT-403.3 Live weather or events

- **Options:** (1) live weather from an outside service; (2) live or scheduled campus events from a feed or our server; (3) keep the player-chosen deterministic presets and add neither; (4) a clock-driven or bundled seasonal event with no network.
- **Choice:** option 3, mark `[-]`. Option 4 is not planned either.
- **Reason:** the task allows this only if operationally justified, and no operational need or owner is recorded. SPEC §9.2 recommends deterministic presets over a live API, and `src/render/environment.ts` uses no clock, live weather or randomness. Offline-first means a feed could only be optional, so it would add a second path to test. It would bring an outside provider with terms and a data licence, possibly an account or cost (human-only), and for events someone to keep content correct and moderated. OPS-001.7 keeps snow cosmetic and models no real closures; live weather must not be read as path conditions.
- **Reverse:** a new reviewed decision naming the need, the owner, the provider and its licence, the privacy effect and the offline fallback to presets. Put any account or payment in OPS-900. Live data would only choose among presets unless OPS-001.7 is also revisited.

### Independent review, 2026-12-01

FEAT-403.1-.3 approved as [-], consistent with OPS-001.4, .5, .7 and .9.
