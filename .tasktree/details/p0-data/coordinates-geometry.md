# DATA-002 Coordinates and first geometry

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p0-data/TASKTREE.md
Spec: SPEC.md §10.4, §19

## Goal

One local metric frame centred on Lower Field with aligned sample data.

## Done When

Avatar placed at known coordinates; height error acceptable at five checkpoints, compared against surveyed elevations that are independent of the model's input data.
Checkpoints and tolerance are reviewed before any error is measured. Without such a reference, height accuracy is unverified.

## Notes

None yet.

## Verification

Approved DATA-002.1 (docs/coordinates.md). DATA-002.3 is open: only WGS84 to local exists; projected-source and datum conversion are missing.
DATA-002.4 is [Q]: footprints are real, terrain is invented and is not a DTM. Height accuracy is unverified.

`npm run check` (36 tests, pack check, build) and `npm run smoke` passed; fresh clone from GitHub passed; remote CI run for 46b92ae succeeded.
Reviewer: independent subagent, 2026-11-30, on commit 46b92ae.
