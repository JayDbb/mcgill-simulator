# DATA-003 Sample pack and validator

Status: [x]
Updated: 2026-11-30
Tasktree path: phases/p0-data/TASKTREE.md
Spec: SPEC.md §10.2, §19

## Goal

One reproducible sample pack that can be checked automatically.

## Done When

Sample pack is reproducible; decode and transform tests pass; invalid packs fail.

## Notes

### Decision DATA-003.2 (2026-11-30, Brik's lane): TPK1-style container, byte-shuffled, gzip

- **Options measured (bytes, gzip -9):** rounded JSON 131,123; TPK1 without shuffle 135,195; TPK1 with shuffle 126,355 (see data/reports/osm-quality.md).
- **Chosen:** TPK1 with shuffle. The size gain over JSON is only about 4%. The main reason is typed arrays with no per-number parsing, which should matter more as terrain grows.
- **Limits:** no other existing binary format (glTF, FlatBuffers) was measured, and parse time was not benchmarked.
- **Reverse:** only `src/pack/format.ts` and `worldPack.ts` know the layout; bump the schema and rebuild.
- **Reviewer:** independent subagent approved the choice and checked the sizes.

## Verification

Approved DATA-003.1 to .5 and the parent: the pack is reproducible, decode and transform tests pass and invalid packs fail. Its terrain is still stand-in data.

`npm run check` (36 tests, pack check, build) and `npm run smoke` passed; fresh clone from GitHub passed; remote CI run for 46b92ae succeeded.
Reviewer: independent subagent, 2026-11-30, on commit 46b92ae.
