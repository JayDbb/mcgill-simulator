# ART-114 Look gate

Status: [I]
Updated: 2026-12-01
Tasktree path: phases/p1v-look/TASKTREE.md

## Goal

Decide whether the look is good enough, from evidence.

## Done When

A fresh reviewer compares the five fixed poses with the art direction and approves; frame times are reported.

## Notes

None yet.

## Verification

2026-12-01 (brik):
- .1 after screenshots, .3 frame times and .4 morning summary are done (docs/screenshots/after/, data/reports/performance.md, docs/morning-summary.md).
- .2 blind recognition: a reviewer who saw only anonymised files matched 10 of 10 renders to their photos, but only among 10 candidates and by elimination for the weakest, so it is a weak test. Naming the building from the render alone: 4 of 10 correct (James Administration, Arts, Roddick Gates, Redpath Museum); 3 named wrongly (Morrice as Redpath Hall, Schulich as Macdonald Engineering, Burnside as Leacock); 3 unknown (libraries, Macdonald Engineering, Leacock only as green-roofed). Weakest: libraries (flat grey, loses the brutalist depth) and Macdonald Engineering (generic stone, ornament and rusticated base missing). James and Macdonald Engineering are confusable. The set lacks Strathcona and McIntyre (Commons returned HTTP 429); rerun to include them. Missing overall: stone colour variation and weathering, carved ornament, brackets and cornices.
- Frame times (1080p, headless): NVIDIA holds 60 fps at High, Medium and Low (16.7 ms is the pacing cap). Intel integrated does not: High median 33.4 ms, p95 66.7 ms; Medium and Low are worse on the last run; other programs used 13 to 57 percent of that GPU, so the cause is not isolated.
- Waiting for a fresh reviewer to compare the five poses with the art direction (the Done When).
