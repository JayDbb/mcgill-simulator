# DATA-101 Full map data pipeline

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p1-mvp/TASKTREE.md
Spec: SPEC.md §10.3-10.4

## Goal

Rebuild all MVP campus packs from versioned sources.

## Done When

One command builds validated packs plus a geometry review report.

## Notes

None yet.

## Verification

Not started.

### Reviewed 2026-12-01

[Q] (Phase 1): DATA-101.1, .2, .3, .4, .7, .8. Independent reviewers approved them; .4 data is not drawn yet; .3 `style` is separate from the facade layer's data/facade-osm-tags.json (follow-up).

**DATA-101.5 [-] not planned (reviewed):** options were building a 1 m ground-mask raster or keeping only the vectors. Chosen: no raster; nothing reads masks and they duplicate the vectors (author's one-off size measurement 83 KB, not remeasured by the reviewer). Reverse: reopen if a renderer or tool needs masks.
