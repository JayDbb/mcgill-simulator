# Height checkpoints for DATA-002.2

Status: **approved by the independent reviewer on 2026-12-02 with six changes, measured once, result FAIL** (see "Measured result"). `tools/check-checkpoints.ts` refuses to run unless `status` starts with "approved" and `approvedHash` (SHA-256 of the points, tolerance factor and limits) matches, so editing a point or limit after approval blocks it. Tolerances were not changed after the measurement and must not be changed to pass.

## Source and permission

- Source: Natural Resources Canada, Canadian Geodetic Survey, passive control station reports (URLs in the JSON). Fourteen reports were read on 2026-12-02 with the client name `campus-sim-dev/0.1`, one request every 2 seconds, saved outside the repository and read as untrusted text. Each says "Use of Canadian Geodetic Survey products and data is subject to the Open Government Licence - Canada"; each page was last modified 2024-08-06.
- The owner decided on 2026-12-02 (OPS-900.7) that published reference heights may be used. That is the owner's decision. It is not a confirmation of any licence: NRCan's Terms and Conditions were not read, and 11 of the 14 marks (3 of the 6 used) were established by the City of Montreal, so the statement's coverage of them is unconfirmed. Only the station id, one height each and a citation are kept; no sheet is copied.
- Use: verification of the terrain only. The heights are never an input of the terrain model. Independence is by method (first-order levelling, 1917 to 1991 data, adjusted 2013), not proved: it is unknown whether the lidar projects behind HRDEM used these marks for their own quality control.
- Attribution: "Contains information licensed under the Open Government Licence - Canada."

## Datum

Station heights are CGVD2013 (2010.0), published 2013, "approximate because calculated from historical levelling data". The HRDEM 1 m DTM is CGVD2013 (`hrdem.json`, `hrdem-outer.json`, both with "no datum shift"), so no conversion is applied. CGVD28 minus CGVD2013 is 0.34 m at these marks, so this check **cannot detect** a CGVD28/CGVD2013 mix-up. The datum is established from the metadata, not by this check.

## What the pages give, and what they do not

- Heights: three decimals, order "1st". No numeric accuracy is given anywhere; I assume 0.1 m (one sigma) for the published value.
- Positions: "scaled from map", rounded to 0.001 degree (about 110 m north-south, 78 m east-west; an earlier note said an arc-second, which is wrong). They are not used for placement beyond a cross-check; each mark is placed from its written description.
- Mark-to-ground offset: stated for one mark only (17L808, 67 cm above the sidewalk). Wall marks say "course below the water-table" with no height; manhole piers say "tablet in top" with no depth. The offsets in the JSON are assumptions, each with a wide sigma, and are **unverified**.
- Status: 70L1244 (McGill College and Sherbrooke, the only mark on that side of campus) is Destroyed (inspected 2018). The NRCan map layer showed it Good, so the report decides.

## Which marks are on campus

Of the 14 read, within about 600 m of the campus centre and Good: **two** (27L548A, 70L1284). Both are on the north-west, upper side. The next Good mark is 770 m away. So no mark exists for the lower field, the Pine Avenue side or the slope between, and Sherbrooke's only mark is destroyed. The six checkpoints therefore are not spread over campus as hoped:

| # | Mark | Part | Grid | Radius | Expected ground (CGVD2013) | Tolerance |
|---|---|---|---|---:|---:|---:|
| 1 | 27L548A | Upper campus, Macdonald Engineering west wall (CGS, wall) | inner 4 m | 12 m | 46.753 - 0.6 = 46.15 m +/- 0.4 | 1.3 m |
| 2 | 70L1284 | NW campus edge, University and Milton (City, manhole) | inner 4 m | 15 m | 44.924 + 1.5 = 46.42 m +/- 0.8 | 1.9 m |
| 3 | 70L1240 | East, Jeanne-Mance and President-Kennedy, ~800 m (City, manhole) | outer 16 m | 25 m | 32.702 + 1.5 = 34.20 m +/- 0.8 | 2.6 m |
| 4 | 17L809 | Lower town, cathedral west transept, ~960 m (CGS, wall) | outer 16 m | 20 m | 37.754 - 0.6 = 37.15 m +/- 0.5 | 2.3 m |
| 5 | 17L808 | Lower town, Windsor Station north wall, ~1140 m (CGS, wall) | outer 16 m | 25 m | 33.798 - 0.67 = 33.13 m +/- 0.15 | 2.1 m |
| 6 | 70L1304 | Lower town, Cathedral Street at Dorchester, ~770 m (City, manhole) | outer 16 m | 30 m | 35.607 + 1.5 = 37.11 m +/- 0.8 | 2.6 m |

Point 6 was added by the reviewer. Its published scaled position is about 75 m from the placement, more than the 0.001 degree rounding explains, so its junction reading is less certain. Points 3 to 6 are outside the drawn campus. They check the 16 m outer terrain (8 m block averages of the same DTM), not the playable ground, and give a trend down the slope. A second source for the lower field, Pine Avenue and the slope is still needed (a human could ask the Ville de Montreal or McGill for surveyed spot heights, or someone could survey with GNSS); until then the campus's playable terrain is verified at two upper-campus points only.

The marks read but not used are listed in the JSON with reasons: three are Destroyed (70L1244, 70L1299, 69L558), and the rest are manhole piers 1.0 km or more away.

## Placement

Each mark is placed from its description against the OSM footprint and street geometry in the repository's extract (and one polite Overpass read of street and building outlines around points 3 to 5, saved outside the repository; OSM is used for map positions only, never heights). The buildings and streets lie on the Montreal grid, rotated about 36 degrees from true north; "west" and "north-west" in the descriptions are read in grid terms. If a description means true compass directions, points 1 and 4 would be on a different wall about 40 m away. The radius covers the identified ambiguities but not that one. Point-by-point caveats are in each `notes`.

## Tolerance and reasoning

Per point: tolerance = 2 x hypot(height sigma, mark-offset sigma, grid sigma), rounded up to 0.1 m.

- Height sigma 0.1 m: first-order levelling is far better than this, but the CGVD2013 value is "approximate", old, and the marks may have settled; no figure is published.
- Mark offset sigma: 0.15 m where stated (17L808); 0.4 to 0.5 m for wall marks without a height; 0.8 m for manhole piers (depth below the street unknown, assumed 1.5 m).
- Grid sigma: 0.5 m for the 4 m grid (stairs, terraces and walls are smoothed; the DTM beside buildings can be interpolated); 1.0 m for the 16 m outer grid (8 m averages plus 16 m bilinear).
- Factor 2 gives about 95 percent coverage if these were independent normal errors; they are guesses, so it is a convention, not a probability.

Approved rule (reviewer's change 1): a point passes if the **median** signed error (terrain minus expected ground) over its radius is within its tolerance. The smallest absolute error in the radius ("closest") is shown for information only, because it is lenient on slopes (my first draft decided on it). The median of the two fine-grid points (27L548A and 70L1284) is reported separately with no limit.

Overall: the median over the six points of the point medians must be within **1.0 m**, and all six points must pass. Why not 0.3 m (the earlier proposal) or 0.2 m: the median of errors that each carry 0.65 to 1.3 m of uncertainty has about 0.6 m of standard error from the references alone, so 0.3 m would often fail a correct terrain.

What a pass would prove: no gross error (a datum shift of metres, a DSM instead of a DTM, a flipped axis, a wrong origin elevation) at six places and no bias above about 1 to 1.5 m. It would **not** show decimetre accuracy, detect the CGVD28 difference, verify stairs and terraces, or cover the lower field or Pine Avenue, and HRDEM's own vertical control may have used these marks, so independence is not proved.

## Measured result (one run, 2026-12-02, pack decoded sha256 285a05ac...58d0)

Run once with `npm run data:check-checkpoints` after approval. Errors are terrain minus expected ground, metres.

| Point | Expected ground | Min / median / max error | Closest (info) | Tolerance on median | Pass |
|---|---:|---|---:|---:|---|
| 27L548A (inner) | 46.15 | -0.08 / +0.49 / +0.78 | 0.00 | 1.3 | yes |
| 70L1284 (inner) | 46.42 | -1.38 / -1.14 / -0.70 | 0.70 | 1.9 | yes |
| 70L1240 (outer) | 34.20 | -1.99 / -0.92 / +0.29 | 0.00 | 2.6 | yes |
| 17L809 (outer) | 37.15 | -3.17 / -2.66 / -1.67 | 1.67 | 2.3 | **NO** |
| 17L808 (outer) | 33.13 | -0.12 / +0.40 / +2.72 | 0.00 | 2.1 | yes |
| 70L1304 (outer) | 37.11 | -1.44 / -1.21 / +0.39 | 0.02 | 2.6 | yes |

- Median of the point medians: **-1.03 m** against the limit of 1.0 m: **FAIL**, by 0.03 m. Point 17L809 also fails (-2.66 m against 2.3 m).
- Fine-grid median (the two upper-campus marks, no limit): **-0.32 m** (+0.49 and -1.14).
- **Result: FAIL.** No tolerance or point was changed afterwards, and none should be to make it pass.

### Reading of the failure (not tested, no number was adjusted)

- The three manhole piers (70L1284, 70L1240, 70L1304) all have the terrain 0.9 to 1.2 m below the expected ground. Their expected ground assumes the tablet lies 1.5 m below the surface, an assumption with no source. A depth nearer 0.3 to 0.6 m would remove the whole offset; the same sign at three places points at that assumption, not at the terrain. This is a hypothesis; the depth is unknown.
- 27L548A (+0.49) and 17L808 (+0.40, with a stated offset) have the terrain slightly above the expected ground, the opposite sign. So the terrain is not uniformly low or high, which argues against a datum or origin-elevation error: those would shift all six alike. Errors of metres in the DSM-for-DTM sense (building heights) are absent: every median is within 3 m.
- 17L809 is the outlier: the terrain is 1.7 to 3.2 m below the expected ground everywhere in its 20 m radius, so a better placement inside the radius would not help. Plausible causes, none checked: the cathedral stands on a raised plinth or terrace on the Dominion Square slope, the DTM is smoothed or interpolated beside the large building on the 16 m grid, the description's west and north were read the wrong way (a compass reading would put the mark on another wall), or the OSM way assumed to be the cathedral is the wrong outline.
- The campus's playable ground is represented only by points 1 and 2, whose medians are +0.49 and -1.14 m (the latter inheriting the manhole-depth assumption).

What to do next (for the owner or a reviewer): a decision on the manhole depth would need a source (City of Montreal levelling notes or a site visit); a different reviewed plan would need new points fixed before any further measurement. Re-running with changed limits is not an honest verification.

## Risks and unverified items

1. Mark-to-ground offsets are assumptions (all but 17L808); the median result inherits their bias.
2. Placement ambiguity: grid versus compass reading, stepped facades, unidentified buildings (point 2's building, the Windsor Station footprint), partly garbled text for 70L1240.
3. Points 3 to 6 test the outer grid in dense downtown, where the DTM may be interpolated under buildings.
4. Licence coverage of City-established marks and NRCan's Terms and Conditions page are unconfirmed (owner decision only).
5. Independence from HRDEM's own vertical control is not proved.
6. Levelling is 1917 to 1991 data; walls and ground may have changed.
7. `tools/pipeline/check-heights.ts` (older, needs `data/checkpoints.json`, which does not exist, and reads the source raster for points outside the pack) is untouched; `npm run data:check-checkpoints` is the proposed replacement and a reviewer should decide whether to retire the old one.
