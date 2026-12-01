# DOC-001 Data licences and attribution

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/decisions/TASKTREE.md
Spec: SPEC.md §10.4, §18.2

## Goal

Every shipped dataset has recorded provenance and a license we can comply with.

## Done When

A provenance record with all DataProvenance fields exists for every source used, shipped or not.

## Notes

None yet.

## Verification

Approved DOC-001.3 and .4 for the sources used so far (OpenStreetMap and the stand-in terrain). New sources need their own records.

`npm run check` (36 tests, pack check, build) and `npm run smoke` passed; fresh clone from GitHub passed; remote CI run for 46b92ae succeeded.
Reviewer: independent subagent, 2026-11-30, on commit 46b92ae.

### Re-approval, 2026-11-30

The stand-in terrain record was removed with the stand-in. The independent reviewer re-approved DOC-001.4 for the sources now used or inspected: OpenStreetMap, NRCan HRDEM (`docs/provenance/hrdem.json`) and Montreal LOD2 tile VM12 (`docs/provenance/montreal-lod2.json`, inspected only). The MRNF station sheets were rejected as unclearly licensed and their values are not used.
