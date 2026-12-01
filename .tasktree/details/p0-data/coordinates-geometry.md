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

### Update after real terrain

Approved [x]: DATA-002.3 (projection to EPSG:3979 with tests against published formulas) and DATA-002.4 (4 m grid from the NRCan 1 m DTM plus OSM footprints; reviewer's independent reader matched nodes within 0.00001 m). Independent reviewer, 2026-11-30.

DATA-002.2 is [B]. Official levelled and GNSS marks exist near campus, with heights on Quebec station sheets. The reviewer approved the measurement method but **rejected the data: the sheets' licence is unclear** (the CC-BY dataset links to them without saying it covers them). Their heights are not in the repository and no terrain error has been measured. Method agreed for a future licensed source: five points chosen by a stated rule; each |error| <= 0.5 m and |median signed error| <= 0.2 m; sampling and anti-tuning rules as implemented in tools/pipeline/check-heights.ts; new points need review before sampling. City and federal catalogue searches found no openly licensed benchmark dataset; other sources, such as NRCan station reports, were not checked. Next: OPS-900.5. **Height accuracy is unverified**, which also blocks REL-001.1.
