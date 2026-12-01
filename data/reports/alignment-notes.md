# DATA-002.5 notes on the result

Written by hand after the run, 2026-12-01. Numbers are in [alignment.md](alignment.md); the method and limits in [alignment-method.md](alignment-method.md) were committed (`f90bec4`) before the first run on real data and were not changed afterwards.

## Result

- Met the limits: pooled offset 0.22 m (limit 1.5 m); largest qualifying region 1.12 m, north-east (limit 2.5 m). All four validity checks passed.
- **The check remains UNVERIFIED** (AGENT.md): nobody has shown that OSM footprint positions are independent of this survey, and neither side has been compared with a surveyed reference. It is not evidence of absolute position or height accuracy.
- No shift or datum transformation is recommended from this result. The pooled offset is small compared with the estimator's own variation between variants (up to 0.71 m).

## Read with care

- **C4 passed narrowly.** With a 3 m band the pooled estimate moved by 0.71 m (limit 0.75 m), mostly in grid north. Do not quote the pooled offset to better than about 1 m.
- **Zero and best scores are almost equal** (0.366 and 0.367): the data cannot distinguish "no shift" from 0.22 m.
- The north-east and north-centre regions lean about 0.7 to 1.1 m the same way. The cause was not investigated. They are inside the limit.
- **A pooled pass does not clear single buildings.** Of 196 buildings of at least 400 m2 with an interior peak, the median individual offset is 2.2 m, the 90th percentile 8.2 m, and 67 exceed 3 m. The method calls a single-building estimate weak where neighbours or trees touch it. These were **not inspected**, so it is unknown which are mapping errors, changed buildings or estimator noise.
- Listed outliers that are on or beside campus, to look at first: McLennan Library (8.6 m), Faculty of Education (9.7 m), Linguistics (11.3 m), Wilson Hall (6.9 m), New Music Building (4.9 m), McConnell Engineering (3.5 m), Davis House (3.2 m), Leacock (3.2 m), Stewart Biology (3.1 m) and the unnamed `way/143798697` (9.4 m). This list was picked by hand and may be incomplete. A building missing from the list is not thereby confirmed.

## Terrain

Only surface minus terrain was matched. The DTM's horizontal position is tied to this result only through the shared source grid. The pack's terrain and footprints are placed with the same latitude/longitude conversion (`toLatLon`, then `toSource`), which the existing projection tests cover. How well the 4 m grid follows the 1 m DTM is measured in [terrain-features.md](terrain-features.md).

## Survey date

[terrain-sources.md](terrain-sources.md) found that over campus this mosaic matches NRCan's `QC-600023_52_CMM_2023` project, flown in late 2023. OSM data is as of 2026-12-01. Buildings changed between those dates add noise; see [campus-changes.md](campus-changes.md).

## Next step (suggested, not done)

Overlay the listed campus footprints on a surface-model hillshade and classify each as mapping offset, changed building or noise. An absolute check needs a reference with a clear licence and known independence; none is in hand (see `OPS-900.5` for the related height problem).

## Review

An independent subagent reviewed the method and code before the run: revision 1 rejected (the estimate locked to whole metres, shown on synthetic data), revision 2 approved. A second independent reviewer later approved the result and these notes (without rerunning the tool), keeping the status UNVERIFIED.
