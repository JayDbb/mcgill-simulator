# Height checkpoints for DATA-002.2 (proposal, not measured)

Status: **proposed**. Nothing has been compared with the terrain. `tools/check-checkpoints.ts` refuses to run until a reviewer sets `status` in `height-checkpoints.json` to a value starting with "approved", and it was tested only on synthetic terrain (`tests/checkpoints.test.ts`). Do not change the points, radii or limits after a measurement.

## Source and permission

- Source: Natural Resources Canada, Canadian Geodetic Survey, passive control station reports (URLs in the JSON). Fourteen reports were read on 2026-12-02 with the client name `campus-sim-dev/0.1`, one request every 2 seconds, saved outside the repository and read as untrusted text. Each says "Use of Canadian Geodetic Survey products and data is subject to the Open Government Licence - Canada"; each page was last modified 2024-08-06.
- The owner decided on 2026-12-02 (OPS-900.7) that published reference heights may be used. That is the owner's decision. It is not a confirmation of any licence: NRCan's Terms and Conditions were not read, and 11 of the 14 marks (2 of the 5 used) were established by the City of Montreal, so the statement's coverage of them is unconfirmed. Only the station id, one height each and a citation are kept; no sheet is copied.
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

Of the 14 read, within about 600 m of the campus centre and Good: **two** (27L548A, 70L1284). Both are on the north-west, upper side. The next Good mark is 770 m away. So no mark exists for the lower field, the Pine Avenue side or the slope between, and Sherbrooke's only mark is destroyed. The five checkpoints therefore are not spread over campus as hoped:

| # | Mark | Part | Grid | Radius | Expected ground (CGVD2013) | Tolerance |
|---|---|---|---|---:|---:|---:|
| 1 | 27L548A | Upper campus, Macdonald Engineering west wall (CGS, wall) | inner 4 m | 12 m | 46.753 - 0.6 = 46.15 m +/- 0.4 | 1.3 m |
| 2 | 70L1284 | NW campus edge, University and Milton (City, manhole) | inner 4 m | 15 m | 44.924 + 1.5 = 46.42 m +/- 0.8 | 1.9 m |
| 3 | 70L1240 | East, Jeanne-Mance and President-Kennedy, ~800 m (City, manhole) | outer 16 m | 25 m | 32.702 + 1.5 = 34.20 m +/- 0.8 | 2.6 m |
| 4 | 17L809 | Lower town, cathedral west transept, ~960 m (CGS, wall) | outer 16 m | 20 m | 37.754 - 0.6 = 37.15 m +/- 0.5 | 2.3 m |
| 5 | 17L808 | Lower town, Windsor Station north wall, ~1140 m (CGS, wall) | outer 16 m | 25 m | 33.798 - 0.67 = 33.13 m +/- 0.15 | 2.1 m |

Points 3 to 5 are outside the drawn campus. They check the 16 m outer terrain (8 m block averages of the same DTM), not the playable ground, and give a trend down the slope. A second source for the lower field, Pine Avenue and the slope is still needed (a human could ask the Ville de Montreal or McGill for surveyed spot heights, or someone could survey with GNSS); until then the campus's playable terrain is verified at two upper-campus points only.

The nine marks read but not used are listed in the JSON with reasons: one is destroyed, five are manhole piers 0.8 to 1.4 km away (no better than the two manhole piers used) and the rest are 1.4 km or more away.

## Placement

Each mark is placed from its description against the OSM footprint and street geometry in the repository's extract (and one polite Overpass read of street and building outlines around points 3 to 5, saved outside the repository; OSM is used for map positions only, never heights). The buildings and streets lie on the Montreal grid, rotated about 36 degrees from true north; "west" and "north-west" in the descriptions are read in grid terms. If a description means true compass directions, points 1 and 4 would be on a different wall about 40 m away. The radius covers the identified ambiguities but not that one. Point-by-point caveats are in each `notes`.

## Tolerance and reasoning

Per point: tolerance = 2 x hypot(height sigma, mark-offset sigma, grid sigma), rounded up to 0.1 m.

- Height sigma 0.1 m: first-order levelling is far better than this, but the CGVD2013 value is "approximate", old, and the marks may have settled; no figure is published.
- Mark offset sigma: 0.15 m where stated (17L808); 0.4 to 0.5 m for wall marks without a height; 0.8 m for manhole piers (depth below the street unknown, assumed 1.5 m).
- Grid sigma: 0.5 m for the 4 m grid (stairs, terraces and walls are smoothed; the DTM beside buildings can be interpolated); 1.0 m for the 16 m outer grid (8 m averages plus 16 m bilinear).
- Factor 2 gives about 95 percent coverage if these were independent normal errors; they are guesses, so it is a convention, not a probability.

A point passes if some place inside its radius has terrain within that tolerance: the mark's position is only known to the radius, so it may be anywhere in it. This is lenient on slopes (a 5 percent slope across a 12 m radius spreads heights by 1.2 m). The report shows the min, median and max signed error (terrain minus expected) so a reviewer sees the spread.

Overall: the median over the five points of each point's in-radius median signed error must be within **1.0 m**, and all five points must pass. Why not 0.3 m (the earlier proposal) or 0.2 m: the median of five errors that each carry 0.65 to 1.3 m of uncertainty has about 0.6 m of standard error from the references alone, so 0.3 m would often fail a correct terrain. 1.0 m is about 1.7 times that.

What the check can say: a pass means no gross error (datum shift of metres, a DSM instead of a DTM, a flipped axis, a wrong origin elevation) at five places and no bias above about 1 m. It does **not** show decimetre accuracy, detect the CGVD28 difference, or verify stairs, terraces, the lower field or Pine Avenue. A reviewer who wants tighter limits has to accept that the references cannot support them, and the limits must be fixed before measuring.

## Risks and unverified items

1. Mark-to-ground offsets are assumptions (all but 17L808); the median result inherits their bias.
2. Placement ambiguity: grid versus compass reading, stepped facades, unidentified buildings (point 2's building, the Windsor Station footprint), partly garbled text for 70L1240.
3. Points 3 to 5 test the outer grid in dense downtown, where the DTM may be interpolated under buildings.
4. Licence coverage of City-established marks and NRCan's Terms and Conditions page are unconfirmed (owner decision only).
5. Independence from HRDEM's own vertical control is not proved.
6. Levelling is 1917 to 1991 data; walls and ground may have changed.
7. `tools/pipeline/check-heights.ts` (older, needs `data/checkpoints.json`, which does not exist, and reads the source raster for points outside the pack) is untouched; `npm run data:check-checkpoints` is the proposed replacement and a reviewer should decide whether to retire the old one.
