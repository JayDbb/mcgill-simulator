# DATA-101.6 interpretation

Written by hand, 2026-12-01, from [tree-canopy.md](tree-canopy.md). **Not yet independently reviewed.** Nothing was checked on site or against a measured tree.

## Findings

- **Canopy is detected at most mapped trees.** 92.5% of the 1540 sampled positions have something at least 2 m above the terrain model within 2 m, against 56.4% of control points away from mapped trees. Where present at trees, the middle value is 8.4 m (10th to 90th percentile 3.5 to 17.0 m). The control share is high because controls cover the whole box and can sit under unmapped trees or beside structures missing from OSM; what they hit was not identified.
- **Position match is only coarse.** The share holds within 1 to 2 m of the mapped positions and falls by 4 m. It does not peak sharply at zero, and the 2 m search radius itself blurs the test. This does not measure OSM or raster position accuracy. The source datum offset here is about 1 to 2 m (`tools/pipeline/terrain/projection.ts`) and was not corrected.
- **No sign that crowns lifted the terrain model.** At trees with canopy the median bump is -0.011 m, and bump does not rise with canopy height (correlation -0.084). The scatter at trees is larger than at open controls (median size 0.11 against 0.04 m; 8.8% against 3.1% reach 0.5 m). Mapped trees without canopy show similar scatter (0.095 m, 7.0%, 115 points), which suggests it comes from where trees stand (banks, planters, path edges) more than from the canopy; that cause was not checked. This test cannot find a smooth offset over a wide wooded area, and says nothing about how accurate the ground under trees is.

## Limits on using these heights

- **Season.** The survey over campus is from late November 2023 (a small share of a related product is from spring 2024; see [campus-changes.md](campus-changes.md)). That is likely leaf-off for deciduous trees, so their surface-model tops may be low or patchy. The size of that effect is unknown.
- **Not one tree each.** The value is the highest pixel within 2 m. Neighbouring crowns, poles and vehicles count. The maximum is 49.4 m and 3 positions exceed 30 m, which is unlikely for these trees.
- **Changes since the survey** (felling, planting, construction) are not seen.
- **No reference.** Four nodes carry the OSM tag `height=15`. Three could be sampled and read 9.9 to 10.7 m. Neither value is verified.
- 283 of 1823 mapped nodes were not sampled (building rule or box edge).

## Decision on height data

**No height data was added to the pack or props.** The sampling is reproducible offline (`node tools/analysis/tree-canopy.ts`), but per-tree values are not established by it, and using them would change the props format and tree drawing, which belong to the render lane. If someone does use them: take only broad size classes, reject values over about 30 m, keep the current size where canopy is under 2 m, and treat the result as part of the ODbL derivative database with the OGL-Canada credit (see DOC-001.1, mixing risk).

The 5 to 8 m reference ring may lie under the same or neighbouring crowns, so the bump test can also miss leakage as wide as a large crown. It does not validate ground accuracy.
