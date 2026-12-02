# Performance budgets: landmark triangles (PERF-503)

## Why triangles

On the Intel integrated GPU the frame is bound by triangles, not by shader work or resolution
(`data/reports/performance.md`, PERF-502). The facade mesh (`buildings`) takes about half of the GPU time,
and the hand-built landmarks are about two thirds of that mesh. The pixel look renders only 427x240 to 640x360
pixels, yet the frame draws 1.2 to 1.9 million triangles into it: most triangles are smaller than a pixel and
cost vertex work and rasteriser set-up for nothing. Landmark fidelity (FEAT-215, ART-115) grew the count, so
growth is now capped by a test.

Measure with `npm run landmarks:tris` (exact counts, CPU only, no GPU timing). `SCENE=1 npm run landmarks:tris`
also draws the five fixed poses in headless Chrome (`--use-angle=gl`) after `npm run build` and records the
whole-scene triangles in `tests/golden/scene-triangles.json`. Landmarks are merged into the one buildings mesh
and material, so a landmark adds no mesh, no material and no draw call (the report's `adds` column, checked by
the test); its triangles are drawn as part of the 384 m ground cells it lies in.

## Ceilings (`tests/triangle-budget.test.ts`, tiers in `tools/landmark-budget.ts`)

Tiers are by prominence and assigned by name, not by count, so a landmark that grows cannot promote itself.
A landmark not listed is **minor**.

| Tier | Ceiling per landmark | Who | Largest today |
| --- | --- | --- | --- |
| hero | 13,500 | the ten destination buildings that fill the poses: arts, macdonald-engineering, burnside, duff-medical, mcintyre, otto-maass, james-administration, strathcona-music (and the two below) | see report |
| hero, own ceiling | libraries 30,000, strathcona 18,500 | far heavier than the rest, four wings each | see report |
| medium | 7,000 | named full facades (leacock, redpath-museum, wong, gates, schulich, ...) | see report |
| minor | 3,000 | houses, halls, statues, fields, anything new | see report |

Whole set: **262,000** triangles (all landmarks). Whole scene at the fixed poses (vista, gates, path, mountain,
downtown): see `SCENE_CEILING` in the test; they sit just above the measured values.

Ceilings were set just above the measured values (after the lossless reductions below), to stop growth, not to
set a target. A landmark seen close may have more detail than one that is a backdrop, hence tiers; a tier
ceiling is a cap, not an allowance to fill.

## How to stay inside the budget (fidelity swarm)

1. Run `npm run landmarks:tris` before and after your change; the test fails with the offenders and their numbers.
2. Spend triangles where a player sees them: a feature is worth it if it is at least one art pixel (the picture
   is 427x240 to 640x360) from the 15 to 50 m a player stands at. Below that it is invisible and only costs.
3. Do not emit faces that cannot be seen: faces touching the ground, faces flush against a neighbour,
   backs of ornaments against a wall, interior faces of boxes merged into a wall. Prefer one quad over several
   coplanar ones.
4. Repeat windows with the kit's panel helpers instead of one framed box per window; cap repeated frames to what reads
   at 30 m (a frame of 4 bars is one textured quad at that distance).
5. Prefer vertex colour and the facade shader's texture to geometry (weathering is already vertex colour only).
6. If you must go above a ceiling: first reduce something else in the same landmark; then raise the ceiling in the
   test, with the measured numbers and the reason in the commit and here. Never raise it to make a run pass.
7. Keep the shape of collision solids as they are unless you regenerate the goldens
   (`UPDATE_GOLDEN=1 npx vitest run tests/golden.test.ts`) and review the diff.

## Record

| Date | Change | Landmarks total | Largest hero / medium / minor |
| --- | --- | --- | --- |
| 2026-12-02 | before PERF-503 | 261,240 | 29,144 / 6,632 / 2,751 |
