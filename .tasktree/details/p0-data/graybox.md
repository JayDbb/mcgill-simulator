# FEAT-001 Gray-box walkable prototype

Status: [Q]
Updated: 2026-11-30
Tasktree path: phases/p0-data/TASKTREE.md
Spec: SPEC.md §15, §19

## Goal

Prove the data works by walking on it.

## Done When

Avatar traverses a gray-box Lower Field and Arts Building; minimap and world agree.

## Notes

None yet.

## Verification

Approved: FEAT-001.3 to .7. [Q]: FEAT-001.1, .2 and the parent, because the terrain is stand-in and DATA-002 is open.
The avatar walks 231 m from Lower Field to the Arts Building wall; the minimap matched footprints at 303/303 sampled points.

`npm run check` (36 tests, pack check, build) and `npm run smoke` passed; fresh clone from GitHub passed; remote CI run for 46b92ae succeeded.
Reviewer: independent subagent, 2026-11-30, on commit 46b92ae.

### Update after real terrain

Approved [x]: FEAT-001.1 and .2 on real terrain, after fixing two defects the reviewer found: ground sampling now follows the mesh triangles, and wall bases follow the terrain along whole edges. The parent stays [Q] until DATA-002 closes. Independent reviewer, 2026-11-30.
