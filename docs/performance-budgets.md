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
| hero | 11,500 | the ten destination buildings that fill the poses: arts, macdonald-engineering, burnside, duff-medical, mcintyre, otto-maass, james-administration, strathcona-music (and the two below) | see report |
| hero, own ceiling | libraries 23,500, strathcona 15,000 | far heavier than the rest, four wings each | see report |
| medium | 5,500 | named full facades (leacock, redpath-museum, wong, gates, schulich, ...) | see report |
| minor | 2,700 | houses, halls, statues, fields, anything new | see report |

Whole set: **236,000** triangles (all landmarks; 234,752 measured). Whole scene at the fixed poses: vista 1,695,000, gates 1,835,000,
path 1,420,000, mountain 1,615,000, downtown 1,190,000 (`SCENE_CEILING` in the test; measured 1.69 / 1.83 / 1.42 / 1.61 / 1.19 M).

Ceilings were set just above the measured values (after the lossless reductions below), to stop growth, not to
set a target. A landmark seen close may have more detail than one that is a backdrop, hence tiers; a tier
ceiling is a cap, not an allowance to fill.

## Rule for every new landmark

A new landmark arrives with its tier, named in `HERO` or `MEDIUM` in `tools/landmark-budget.ts` with a one-line reason
(unlisted means minor, at most 2,700 triangles). At most 2,700 triangles for a house, hall or statue; 5,500 for a full
named facade; 11,500 for a destination. Measure with `npm run landmarks:tris` before pushing. The whole set has 3% or more
headroom (236,000 against 227,184 measured after the second round, 3.9%); when the set is within 1% of its ceiling, the next
landmark pays for itself first by trimming one of the same tier.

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
| 2026-12-02 | before PERF-503 (main at 270,901 with Royal Victoria College) | 270,901 | 29,144 / 6,632 / 3,957 |
| 2026-12-02 | kit: no buried undersides, no snow-covered tops, no faces flush against a wall (`kit.ts`, `flush.ts`) | 232,707 (234,752 with the next landmark) | 23,166 / 5,310 / 2,555 |
| 2026-12-02 | quoins as one front quad (a 10 cm relief is under 3 art pixels, its sides, top and underside were never seen); window sills, hoods and arch sills as a front face plus a top, no sides or underside (`Kit.sill`). Ceilings unchanged: they were not raised, and the 28,493 of headroom is for the incoming downtown towers and campus-coverage-5 | 207,507 (from 237,337; 29,830 saved) | 23,064 / 5,310 / 2,555 |

## What the lossless reductions are (round two)

- Every face of a closed prism (`prism`, `box`, `slab`) is a candidate in `flush.ts`: dropped if a wall, lid or floor of the
  same landmark faces the other way within 2 mm and covers it, or if it lies wholly inside another solid prism (3 mm in).
  Single quads (panels, window panes) never hide anything.
- Verified without a GPU: no triangle is added or recoloured; a ray test of 4,000 removed faces found them enclosed
  except 31 (0.8%) at wall ends, which are covered by coplanar walls.

## Round one

- `Kit.cap` skips an underside that lies on or under the terrain (0.02 m) at its corners, edge middles and middle.
- `Kit.slab` skips the top of a slab when its snow ledge, 3 cm above and the same size, covers it.
- `Kit.slab` records the face against its wall; `flush.ts` drops it only if a triangle of the same landmark facing the
  other way lies within 1 cm and covers its middle and three points near its corners. A cornice above an eave or a
  canopy standing off a wall is kept. Weathering draws are unchanged, so every remaining vertex colour is identical.
- Checked: every remaining triangle exists, with the same position and colour, in the build before (none added);
  18 review views differ by a mean of 0.03-0.26 of 255, the same as two runs of one build (0.14-0.19).
  The one view that differs (pose `w`) stands inside the Otto Maass footprint and used to show the backs of its slabs.
- 2026-12-02: `neurological-institute` is in the medium tier (4,032 triangles): a multipolygon with a courtyard hole and three wings whose inside walls need windows, so it cannot go under the 2,700 minor ceiling without losing the courtyard. The other new buildings of the swarm (downtown towers, Genome, Cours Mont-Royal, residence hall, pavilions) fit the minor tier.

## Load: play-ready (PERF-506)

| Measure | Budget | Measured (Intel iGPU, headless, `data/reports/performance.md`) |
|---|---|---|
| Play-ready, warm | 8 s budget, 6 s target, 5 s goal | 3.7-3.8 s (base 8.4-8.7 s) |
| Play-ready, cold (GPU process starting) | 8 s budget | 5.5-5.7 s; 3.8 s if the GPU process already runs |
| Whole campus built after Play | none; the player is kept inside the built part and the note shows | 13-16 s warm, 16-26 s cold |
| Tasks over 100 ms after Play | none | none (longest 70-98 ms); 2-3 remain before Play (first canvas size, first use of big shaders) |
| Frame p95 while it builds | the same as idle | 33.3-50 ms, equal to the idle p95 of the same run (60 Hz pacing floor 33.4) |

Rule: what a first Play needs is the 150 m round the spawn (ring 0); anything added to the load goes in a later ring or after Play, never in front of Play, and the ring test (`tests/progressive-*.test.ts`) must still show the rings together equal the whole.

## Draw calls (attribution, 2026-12-02)

Headless Chrome (`--use-angle=gl`, winter, world fully built), counting `renderer.info.render.calls` per mesh with `onBeforeRender`/`onAfterRender` at two fixed poses (libraries: review pose `g`, turned 90 degrees; gates: pose `c`), on the integrated tree (18a2167) against the pre-swarm base (8493fbe):

| Source (calls) | libraries 8493fbe | libraries 18a2167 | gates 8493fbe | gates 18a2167 |
|---|---|---|---|---|
| Total `info.render.calls` | 160 | 165 | 149 | 155 |
| Ground-detail cells (road-asphalt, walk-concrete/asphalt/pavers, curbs, paint-white, stairs, one per kind per cell in view) | 69 | 72 | 64 | 68 |
| Buildings + roof-snow + terrain cells | 36 | 36 | 32 | 32 |
| Snowbanks | 13 | 13 | 11 | 12 |
| Instanced trees (maple/elm/oak/spruce) and other props | about 25 | about 25 | about 25 | about 25 |
| `sports-snow` (one mesh, winter) | 0 | 1 | 0 | 1 |
| `winter-activities/activity-ski-signs` (instanced) | 0 | 1 | 0 | 0 |

Growth since the base is 5 calls (libraries) and 6 (gates): three (libraries) or four (gates) more ground-detail cells in view (walk-asphalt, walk-pavers and paint-white cut into more cells), one more snowbank mesh at the gates, the `sports-snow` layer (1, winter only) and, at the libraries, the ski-signs instanced mesh (1, activities code). Trees, buildings, the landmarks and the Arts/rink layer added no calls (landmarks merge into the buildings cells). The stable bulk, about 100 of 165, is one textured mesh per surface kind per 384 m cell in view; the base already measured 160 and 149 here, over the limits that were set on 659442f. Nothing was merged: the surface kinds use separate seasonal textures, so folding them into one mesh per cell needs a texture atlas, which changes the look pass and is out of scope for a quick fix. No limit was raised.

Recommendation: either accept 170 as the cap with the next measured peak (the Medium target in SPEC is 450, so this is far from the budget), or, as a separate task, merge the seven ground-detail kinds into one atlas-textured mesh per cell (about 60 calls saved per view).
