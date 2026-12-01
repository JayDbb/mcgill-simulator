# ART-113 LOD2 geometry for landmarks

Status: [ ]
Updated: 2026-12-01
Tasktree path: phases/p1v-look/TASKTREE.md

## Goal

Use the city's CC-BY roof and wall shapes where they beat hand modelling.

## Done When

Finishes DATA-001.1, .2 and .7 first; imported landmarks render correctly with separate collision and attribution. No aerial textures unless the art direction allows them.

## Notes

None yet.

## Verification

Not started.

### Blocked, 2026-12-01

Landmark-specific modelling is paused until a person decides OPS-900.6. See details/decisions/naming-rights.md. Generic OSM-based buildings and styles continue.

Unblocked 2026-12-01 by the project owner's decision (OPS-900.6).

DATA-001.7 decided to extrude OSM and import no LOD2. ART-113 stays open until a reviewed decision marks it [-] or reverses .7.

### ART-113 .1 to .5: proposal to mark not planned #decision

2026-12-01. **Reviewer: independent subagent, 2026-12-01.** Nothing is marked `[-]` until a fresh reviewer approves. The tasktree owner sets the status.

- **Options:**
  1. Mark ART-113 and .1 to .5 `[-]`.
  2. Reverse DATA-001.7 for a few landmarks and import them (its option C).
  3. Keep ART-113 open or `[B]` for later.
  4. Narrow it to using LOD2 only as an offline shape reference for hand modelling.
- **Choice:** option 1.
- **Reason:**
  - DATA-001.7 (approved by an independent reviewer) decided to extrude OSM and import no LOD2. Its stated triggers to look again are flat roofs failing a visual or recognition review, or a newer city model. This note records neither. The landmarks are no longer all flat-roofed: hand-built modules exist.
  - The goal was to use LOD2 "where they beat hand modelling". `src/render/landmarks/` has hand-built modules, and the FEAT-102 claim chose hand-built for all five MVP heroes (`hero-landmarks-mvp.md`). No landmark is assigned to import. This does not show that they look better than LOD2 or pass recognition; that comparison was not made.
  - Import has real cost (`data/reports/lod2-check.md`, `building-approach.md`): objects do not match buildings, so they need cutting or merging; walls are flat and extrapolated; heights are CGVD28 against CGVD2013 terrain, needing a conversion with its own licence record; the GML names no coordinate system; textures are not to be used; and merging CC BY data into the ODbL-derived database is unsettled. Roddick Gates is missing from both editions.
  - Option 3 leaves a task nobody should take. Option 4 needs no pipeline work and is already allowed.
- **Not an argument against LOD2:** on three samples its roof shapes broadly agreed with an independent surface model, and its massing was judged usable as a reference or starting mesh for roofs.
- **Per child:**
  - **.1** Not done as written. The three landmarks were rendered offline for DATA-001.2 (`docs/screenshots/lod2/`), but no reference photo was put beside them, so likeness is unverified. `[-]` rejects the comparison along with the import; it does not claim it.
  - **.2 to .4** (frame and datum conversion, per-building merge, simplification, materials and collision): not started; they exist only to import.
  - **.5** No LOD2 data is in the app or the pack, so there is no in-app attribution to add. The inspection records already exist (`docs/provenance/montreal-lod2.json`, `montreal-lod2-2016.json`) and the committed renders are credited in `docs/screenshots/NOTICE.md`; both stay.
- **Why this is not avoiding hard work:** the rejection follows an approved data decision and the missing need. ART-113 is not a gate criterion: ART-114 asks for the pose comparison and frame times. `[-]` is not completion.
- **Left open elsewhere:** OPS-001.10 still allows an imported shape per landmark. Landmark recognition and accuracy stay with FEAT-102, FEAT-201 and their reviews.
- **Reverse:** reopen the same IDs by a new reviewed decision, for named buildings, when one of DATA-001.7's triggers occurs or a landmark fails review in a way LOD2 roofs would fix. Follow "To reverse" in `data/reports/building-approach.md`: separate attributed asset outside the OSM pack, no textures, recorded datum conversion and licence, own or footprint collision, pose comparison, measured size and draw cost. Its `OPS-900.6` condition has since been met by the owner's decision; that is not McGill's permission.

### Independent review, 2026-12-01

ART-113.1-.5 approved as [-]: DATA-001.7 imports no LOD2 and all five MVP heroes are hand-built. The photo comparison named in .1 was **never done**. Provenance records and credit stay. Reverse: reopen if DATA-001.7 is revisited.
