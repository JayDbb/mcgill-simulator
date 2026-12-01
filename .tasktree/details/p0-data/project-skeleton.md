# INF-001 Project skeleton

Status: [x]
Updated: 2026-11-30
Tasktree path: phases/p0-data/TASKTREE.md
Spec: SPEC.md §11.2, §19

## Goal

A minimal, deterministic build. Proposed: one Vite app plus tools/, split into packages later.

## Done When

A clean clone builds and tests with documented commands.

## Notes

### Decision INF-001.1 (2026-11-30, Brik's lane): single app first

- **Options:** one Vite app plus `tools/`; or the eight-package monorepo in SPEC.md §11.2.
- **Chosen:** one app. Nothing is built or deployed separately yet, and two people can split by folder.
- **Reverse:** move a `src/` folder into a package when something needs its own build, such as the server in Phase 3. `src/world/types.ts` is already the boundary between lanes.
- **Reviewer:** independent subagent approved the decision (docs/architecture.md).

## Verification

Approved INF-001.1 to .5 and the parent: a fresh clone builds and tests with the README commands.

`npm run check` (36 tests, pack check, build) and `npm run smoke` passed; fresh clone from GitHub passed; remote CI run for 46b92ae succeeded.
Reviewer: independent subagent, 2026-11-30, on commit 46b92ae.
