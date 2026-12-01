# DATA-002.2 height reference research

Read 2026-12-01. Full findings: `docs/provenance/height-reference-candidates.md`. Research only; no data added.

## Result

A candidate was found: the NRCan Canadian Geodetic Survey passive control reports. Each states "Use of Canadian Geodetic Survey products and data is subject to the Open Government Licence - Canada". They give levelled CGVD2013 heights (not lidar-derived) for 16 vertical marks within 1.5 km of 45.5048 N, 73.5772 W, one on campus (27L548A, Macdonald Engineering Building, 46.753 m). Nothing usable came from the City of Montreal portal, the Quebec geodetic layer (no height field), OSM `ele` (wrong datum, unknown origin) or the Hydrographic Service benchmark (no licence, unknown datum).

## Proposal for review (nothing measured)

- Points: 27L548A, 70L1284, 70L1240, 17L809, 17L808, placed from their written descriptions against the OSM footprint, because published positions are rounded and "scaled from map".
- Tolerance: each |error| <= 1.0 m, |median signed error| <= 0.3 m, because the mark-to-ground offset is unstated for four of five points. The earlier 0.5 m / 0.2 m would only be a gross check at those points.
- Reviewer to decide: whether the licence statement covers marks the City of Montreal established (prefer CGS-established marks), NRCan's terms page (not read), the points and limits, and a provenance record before any value enters the repo.
- Three of eleven reports read say "Destroyed" while the map layer says Good: always use the report.
- Independence is by method; it is not proved that HRDEM's lidar quality control did not use these marks.

If the licence reading is rejected, a human must ask NRCan to confirm redistribution of the report heights, or ask the Quebec geodetic service or the City of Montreal geomatics division in writing. Not done.
