# DATA-002.5 alignment check: method and acceptance limit

Written before the comparison was run. Do not tune anything here after seeing a result; a change is a new, dated version with its reason, and the earlier result is still reported.

Revision 2, 2026-12-01, still before any run on real data. An independent reviewer rejected revision 1: all samples sat on pixel centres, so the estimate locked to whole metres (shown on synthetic data); the integer injections of C1 hid this; the reason given for A1 was wrong; A2 could pass with no qualifying region; and the effect of unverified independence was not stated. All are changed below. The limit values are unchanged.

**Not wholly blind:** the pipeline's height rules and `building-heights.md` had already compared DSM minus DTM with unshifted footprints (for example, how many were mostly open ground). No offset had been searched.

## Question

How far, horizontally, would the OSM building footprints have to move to line up best with the buildings in the elevation data?

## What this can and cannot show

- **Under AGENT.md "Measure honestly" this check stays UNVERIFIED even if it passes,** because the independence of its reference is not established (see the second point). A "pass" means only that the stated limits were met.
- A pooled or regional pass can hide single buildings that are wrong enough to matter for collision.
- It measures **relative** horizontal registration between OSM footprints and the NRCan HRDEM raster. It does **not** verify the absolute position of either: a shared error cancels.
- The raster is not independent of the whole pack: its terrain and most building heights come from it. It is not an input to footprint positions. How OSM contributors traced these footprints is **not verified**, so independence is assumed, not shown.
- Only the surface-minus-terrain difference (nDSM) is compared. The terrain model (DTM) has no feature that OSM buildings are matched to here. The only link between terrain and this result is that DTM and DSM share one grid (same STAC item, same pixel window, checked by the build); their co-registration is **assumed**.
- It says nothing about vertical accuracy.
- Possible causes of a non-zero offset include: no datum shift between WGS84 and NAD83(CSRS) (about 1-2 m, per docs/coordinates.md, not measured by this project), tracing error and building lean in the imagery behind OSM, roof overhangs, tree canopy, and buildings that changed between the survey and the OSM extract.

## Inputs

The committed extracts only: `data/raw/osm-campus.json.gz` (through the pack pipeline's `normalize`), `data/raw/hrdem-campus.tpk.gz` and `data/raw/hrdem-campus-dsm.tpk.gz`. No network.

## Selection

All `solid` buildings in the pack with outline area (even-odd) of at least 100 m2 whose vertices all lie at least 20 m inside the raster window. No building is dropped for how well it matches.

## Score

1. A pixel is *elevated* (1, else 0) when DSM - DTM >= 2.5 m (`SURFACE_RULES.minHeight`). Missing data stays missing.
2. Footprints are converted to raster metres with the pipeline's `toWindowRings`.
3. For each building, take one sample point in every 1 m cell of the raster window, placed in the cell by a fixed integer hash of the cell indices (`jitter`), and keep those within 5 m of that building's outline, inner rings included. Jitter gives all sub-pixel phases; with every point at the same phase the bilinear score peaks only at whole metres. A point is *inside* or *outside* by the even-odd rule on that building. An outside point that lies inside any other pack building (solid or not) is dropped.
4. For a trial offset (east, north) applied to the footprints, read the elevated indicator at each sample point plus the offset, bilinearly between the four pixel centres. A point with any of the four missing is skipped.
5. **Score = mean over inside points minus mean over outside points**, pooled over the points of all buildings in the group.
6. Search east and north in [-10, 10] m in 0.5 m steps, then in 0.1 m steps within 0.5 m of the best coarse offset. The estimate is the best fine offset. Ties take the offset of smallest length.

Sign: a positive east or north value means the OSM footprint must move east or north to match the raster. These are the raster's grid axes (EPSG:3979), which at Montreal are rotated well away from true north. The report gives grid components and true east/north components (rotated using the pipeline projection at the origin).

## Groups

- **Pooled:** all selected buildings (primary estimate).
- **Regions:** the campus bounds (`campusBounds()`) cut into 3 x 3 equal cells in local x and z; a building belongs to the cell of the vertex mean of its first outer ring, clamped into the grid. A region **qualifies** with at least 30 selected buildings. A2 is usable only with at least 3 qualifying regions that together hold at least 50% of selected buildings, each with a finite score and a best coarse offset not on the search edge; otherwise the result is **inconclusive**.
- **Halves:** selected buildings sorted by id, alternate ones in each half.
- **Per building** (reported, never gated): selected buildings of at least 400 m2.

## Validity checks (if any fails, the result is **inconclusive**, not a pass or a fail)

- **C1 injected offsets:** move every footprint by (east +4.3, north -2.7) and by (-5.4, +2.2) in raster metres and sample again; the new pooled estimate must equal the original minus the injection within 0.3 m. This checks that the estimate does not lock to the sampling lattice. It is no evidence of accuracy, and it cannot catch a sign error shared by the shifting and scoring code; the synthetic test covers signs.

**Resolution, from synthetic data only** (`tests/alignment.test.ts`): 36 rectangles at non-integer positions, rasterised by pixel centre, with true offsets (1.4, 0), (0.3, -0.7), (1.6, 0.4) and (-1.5, 0.9), must each be recovered within 0.25 m on each axis. This shows recovery in those synthetic cases only; it is not a general error bound, and real data will be worse.
- **C2 split half:** the two half estimates differ by at most 0.5 m (vector length).
- **C3 distinct peak:** the pooled best coarse offset is not on the edge of the search window, and the best score exceeds the best score among coarse offsets 5 m or more away by at least 0.03.
- **C4 sensitivity:** rerun the pooled estimate with the elevation threshold at 2.0 m and at 4.0 m, and with the 5 m band at 3 m and at 8 m (one change at a time). Each must lie within 0.75 m of the primary estimate.

## Acceptance limit

Both must hold, with all validity checks passing:

- **A1:** the pooled offset has length **<= 1.5 m**.
- **A2:** every qualifying region's offset has length **<= 2.5 m**.

Reasons for A1: 1.5 m is the footprint shrink of the height pipeline (`SURFACE_RULES.edgeShrink`), which is meant to cover **both** mixed edge pixels and the datum offset. A systematic shift of 1.5 m uses that whole allowance; above it, pixels from outside the surveyed building can enter shipped height estimates even with no other error. For walking, 1.5 m is several times the player capsule's radius but under the width of a typical footway gap between buildings; this part is a judgement, not a measurement. The coordinate document expects a datum difference of 1-2 m, so an expected shift between 1.5 and 2 m **would fail**; that is intended, and the response would be to examine a datum transformation. A2's extra 1 m is a judgement allowing for noisier regional estimates; it is not derived from the number of buildings. These are engineering limits for a game, not a survey tolerance.

If A1 or A2 fails, the report says so and recommends a next step. No shift is applied to the data as part of DATA-002.5.

## Reported, not gated

Pooled and region scores at zero offset and at the best offset; per-building offset length median, 90th percentile and every building above 3 m (excluding those whose peak is on the search edge, which are counted); the number of selected buildings and sample points.

## Run

`node tools/analysis/alignment.ts` writes `data/reports/alignment.md`.
