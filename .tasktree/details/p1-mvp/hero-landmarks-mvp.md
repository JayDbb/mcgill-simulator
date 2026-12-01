# FEAT-102 Five hero landmarks

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p1-mvp/TASKTREE.md
Spec: SPEC.md §3.3, §9.5, §16.2

## Goal

Five recognisable landmarks with separate collision meshes.

## Done When

Each is recognisable from reference photos without labels.

## Notes

### FEAT-102.1 Which five (#decision)

**Reviewer: independent subagent, approved 2026-12-01.** The decision is not approved until a reviewer approves it, and the task state is unchanged.

- **Options:**
  1. The proposed five, which are the first five of the SPEC §3.3 priority list: Roddick Gates, Arts Building, Redpath Museum, the Redpath and McLennan library complex, and the Leacock Building.
  2. Swap one of them for a later entry on that list, such as Burnside Hall or James Administration.
  3. Include McIntyre or Molson Stadium. OPS-001.5 already puts McIntyre in Phase 2 and Molson in Phase 4.
- **Choice:** option 1. All five are hand-built modules in `src/render/landmarks/` (`arts`, `gates`, `museum`, `libraries`, `leacock`), which is the OPS-001.10 default of procedural first. None is imported from a model or from LOD2.
- **Reason:** they are SPEC's own highest priorities (SPEC §15 asks the MVP for five). The Arts Building and Roddick Gates are in the fixed review poses, and the other three stand around the Lower Field and the approach to it, so a player meets all five near the spawn. Openly licensed reference photographs were found for each (`docs/provenance/landmark-references.json`), though some show only a few sides, so parts of the models are guesses (each module says which).
- **Not shown by this decision:** that each is recognisable (this task's Done When, which needs a blind review), or that the rights to depict them are cleared (SEC-001.5 and OPS-900).
- **Reverse:** delete a landmark's line in `src/render/landmarks/registry.ts` and its module. Its footprints then return to the generic facade and prism collision. Then run `npm run props:build` (the prop build keeps clear of landmark prisms, so move any hand-placed prop that relied on the old shape), and update its checks in `tests/landmarks.test.ts`, `LANDMARK_POSES` in `tools/smoke.ts` and its review poses in `src/render/poses.ts`. A replacement is a new module and registry line.

## Verification

Not started.

### Blocked, 2026-12-01

Landmark-specific modelling is paused until a person decides OPS-900.6. See details/decisions/naming-rights.md. Generic OSM-based buildings and styles continue.

Unblocked 2026-12-01 by the project owner's decision (OPS-900.6).

### Blind recognition, 2026-12-01

A reviewer who saw only 8 unnamed renders and 5 unnamed openly licensed photos matched 7 of 8: Arts (2, high), Roddick Gates (2, high), Redpath Museum (high), Leacock (medium), libraries (1 low); the other library view matched nothing. Small pool of 5 candidates, so this is weak evidence. Suggested next: deeper relief and broken roofline for the libraries, narrower window bays for Leacock, basins and rounder columns at the gates. FEAT-102.7 stays open (no Y-Intersection or major-stairs work).
