# Height reference candidates for DATA-002.2

Research only, read 2026-12-01. No data was added to the repository, nobody was contacted, no account was made and no agreement was accepted. Only catalogue pages, small metadata responses and eleven single-station reports were fetched, with the client name `campus-sim-dev/0.1`; downloads stayed outside the repository and were never executed.

**Need.** A reference for the NRCan HRDEM 1 m DTM (OGL-Canada 2.0, CGVD2013) that is independent of it (not HRDEM and not lidar-derived), has a licence that allows use and attribution here, and gives heights at points on or near campus. Centre used for distances: 45.5048 N, 73.5772 W. Station positions in the source are rounded to the arc-second (about 30 m), so counts "within 1.5 km" are approximate at the edge.

**Already rejected, not used or fetched again:** the Quebec geodetic station sheets (licence unclear). The Quebec "Points geodesiques" layer is checked below only from its catalogue record, to explain why it cannot help.

## Verdict in one line

One usable source was found: the **NRCan Canadian Geodetic Survey passive control service**, whose every station report states "Use of Canadian Geodetic Survey products and data is subject to the Open Government Licence - Canada". It gives levelled CGVD2013 heights for 16 vertical marks within 1.5 km, one of them on campus. Three limits matter (below); a reviewer must accept the licence reading and the tolerance. See the recommendation at the end.

## Candidates

### A. NRCan Canadian Geodetic Survey, passive control marks (recommended)

- **URL.** Search: `https://webapp.csrs-scrs.nrcan-rncan.gc.ca/geod/data-donnees/passive-passif.php?locale=en`. One station report: `https://webapp.csrs-scrs.nrcan-rncan.gc.ca/geod/data-donnees/station/report-rapport.php?id=27L548A&locale=en` (the same page offers CSV, KML and PDF for selected stations).
- **Licence text, quoted.** On the search page: "Use of Canadian Geodetic Survey products and data is subject to the Open Government Licence - Canada" (link `http://open.canada.ca/en/open-government-licence-canada`). The same sentence closes each station report that was fetched (11 of 11). The licence page (version 2.0, last modified 2022-12-02) grants "a worldwide, royalty-free, perpetual, non-exclusive licence to use the Information", including to "Copy, modify, publish, translate, adapt, distribute or otherwise use the Information"; it excludes "third party rights the Information Provider is not authorized to license"; the default attribution is "Contains information licensed under the Open Government Licence – Canada." The search page states no separate attribution rule and no disclaimer; it links "Terms and conditions" (`https://www.nrcan.gc.ca/terms-and-conditions/10847`), which was **not read** (the fetch tool could not see it). A reviewer should read it.
- **Independent of HRDEM?** In method, yes: first-order spirit levelling (reports list order "1st", published project H13ML1311, 2013 adjustment of levelling done 1917 to 1991), not lidar. Not proved: whether the lidar projects behind HRDEM used these marks for their own vertical quality control. Nothing found says so.
- **Vertical datum.** Each report gives CGVD2013 (2010.0), CGVD28 and IGLD85, so no conversion tool is needed (HRDEM is CGVD2013). The report warns: "The CGVD2013 height reported in the Vertical Data table is approximate because it is calculated from historical levelling data and not from the combination of GNSS and a geoid model." The CGVD28 minus CGVD2013 difference at these marks is 0.340 to 0.342 m.
- **Coverage.** One POST of the service's own search (bounding box 45.4913 to 45.5183 N, 73.5965 to 73.5579 W, about 3 km by 3 km) returned 20 vertical marks (network "PVC"), 1 horizontal-only mark (09200 "ROYAL", status BAD, no height) and no Canadian Base Network or High Precision 3D marks. **16 vertical marks lie within 1.5 km** of the centre (computed from the rounded positions); 8 within 1 km; 3 within 300 m. The 11 reports read:

| Mark | Distance | CGVD2013 (m) | Mark type, from the report | Report status |
|---|---:|---:|---|---|
| 27L548A | 109 m | 46.753 | Tablet in the west wall of the McGill Macdonald Engineering Building, 2.29 m from the NW corner, second stone course below the water-table; established 1927 by CGS | Good |
| 70L1284 (MON-885) | 156 m | 44.924 | Tablet on a concrete pier in a manhole, NW corner of University and Milton, 8.4 m SE of a building corner; City of Montreal, 1970 | Good |
| 70L1244 (MON-441) | 282 m | 42.626 | Manhole pier, SW corner of McGill College and Sherbrooke | **Destroyed** |
| 70L1299 (MON-1060) | 633 m | 35.966 | Manhole pier, Metcalfe and Ste-Catherine | **Destroyed** |
| 70L1304 (MON-1172) | 773 m | 35.607 | Manhole pier, SE corner of Cathedral and Dorchester | Good |
| 70L1240 (MON-351) | 805 m | 32.702 | Tablet in a pier at the NW corner of Jeanne-Mance and President-Kennedy | Good |
| 69L558 | 805 m | 31.818 | Tablet in the north wall of a metro entrance, 61 cm above ground | **Destroyed** |
| 17L809 | 958 m | 37.754 | Bolt in the west transept wall of St-James Cathedral (Dominion Square), first course below the water-table | Good |
| 70L1247 (MON-473) | 1050 m | 36.295 | Manhole pier, Dorchester and de la Montagne | Good |
| 70L1208 (MON-56) | 1137 m | 39.275 | Manhole pier, Dorchester and Bishop | Good |
| 17L808 | 1140 m | 33.798 | Bolt in the north wall of Windsor Station, 7.9 m west of Stanley Street, 67 cm above the sidewalk; CGS, 1917 | Good |

  Not read: 70L1232 (1340 m), 69L1022, 69L1025 and 70L1305 (1060 to 1435 m) and 70L1303 (1430 m). **Important:** the map layer marked all 20 marks "GOOD" while three of the eleven reports say "Destroyed", so the report, not the map, must decide.
- **How to cite.** "Natural Resources Canada, Canadian Geodetic Survey, passive control station report for `<id>`, `<URL>`, retrieved `<date>`. Contains information licensed under the Open Government Licence – Canada." Record the retrieval date and the report's own "Date modified" (2024-08-06 on the one checked).
- **Risks.**
  1. *Licence scope.* The statement is on NRCan's page about "Canadian Geodetic Survey products and data". Seven of the eleven marks were established by the City of Montreal and carry a province label "Quebec"; the Quebec sheets were rejected for unclear licence, and these may share underlying survey data. The strongest marks for licence purposes are the CGS-established ones (27L548A, 17L808, 17L809). A human may confirm by email to `GeodeticInformation-InformationGeodesique@NRCan-RNCan.gc.ca` (listed on the page; not done).
  2. *Position.* The published coordinates are "scaled from map" and rounded. On campus slopes of 5 to 10 percent, 15 to 30 m of position error is 1 to 3 m of height. Each point must be placed from the written description against the OSM footprint (for example the NW corner of the Macdonald Engineering Building), not from the printed latitude and longitude.
  3. *Mark versus ground.* The mark is not the ground. 27L548A and 17L809 give no height above ground, manhole piers lie below the street by an unstated depth, 17L808 is 67 cm above the sidewalk. This offset is the main uncertainty and sets the tolerance (see proposal).
  4. *Age and change.* Levelling is 1917 to 1991, "approximate" in CGVD2013; local settlement or rebuilt walls are possible. Buildings may have been altered since 1927.
  5. *Access.* No documented API or bulk download. The search page's own endpoint was used once. A reviewer may prefer the per-station CSV or PDF that the page offers; no scraping is needed for five stations.

### B. Quebec "Points geodesiques" layer, donneesquebec.ca (cannot help)

- URL: `https://ouvert.canada.ca/data/fr/dataset/b75d8ae7-130d-442d-8ba2-1a991dccd36e` (mirror of the Donnees Quebec record). Licence: "Licence Creative Commons 4.0 Attribution (CC-BY) – Québec".
- Fields listed: "Le numéro d'origine; Le numéro de matricule; L'état du point géodésique; Le thème auquel il appartient." No height field. Heights exist only on the station sheets that link from it, which is the material already rejected. The layer is therefore both height-free and not a way around that rejection.
- Independent of HRDEM: not applicable. Coverage: provincial. Not used.

### C. Ville de Montreal open data (donnees.montreal.ca / donneesquebec.ca) (nothing usable)

- Searches (French and English, standard and extended) found no benchmark, control point, spot-height or curb-height dataset. The catalogue holds the 2015 DTM (TIN, lidar, CC BY 4.0), the 2015 surface model, the Geobase road network (no height), and "Cotes altimetriques des corridors visuels exceptionnels" (PUM 2050; its page could not be read, method unknown, and it concerns view corridors, not checkpoints).
- The DTM and surface model are lidar-derived, so they are **not independent**; they are already compared in `data/reports/terrain-sources.md`.
- Montreal's own marks appear only inside the NRCan reports above (candidate A, "Established by the city of montreal").
- Search is not proof of absence; the portal itself was not browsed by keyword.

### D. Canadian Hydrographic Service benchmark (rejected)

- `https://marees.gc.ca/fr/stations/15520/benchmark/62bd9ec43d6370635550454f`: a tide-gauge benchmark "ville de montréal", 45.500108 N, 73.556636 W (about 1.6 km from the centre, in the Old Port), elevation 8.063 m. The datum is "Inconnu"/chart datum code, the coordinate precision is "APPROXIMATE" and the page shows no licence text. One point, unclear datum, no licence: not usable.

### E. OpenStreetMap `ele` tags (not independent, count not obtained)

- The OSM wiki (`https://wiki.openstreetmap.org/wiki/Key:ele`) says sources "can be signs or values from literature", warns that values read from gridded elevation data "can easily be [off] as much as 50 metres", and requires metres above the EGM96 geoid, not CGVD2013. OSM data is ODbL 1.0 (attribution "© OpenStreetMap contributors"; the project already carries it).
- Independence cannot be shown: contributors often copy DEM or map values, and no tag here records a survey source. The committed campus extract (`data/raw/osm-campus.json.gz`) contains no `ele` tag. A count within 1.5 km could **not** be obtained: three Overpass endpoints returned HTTP 502 or timed out. Not recommended: wrong datum, unknown origin, 50 m warning.

### F. NRCan HRDEM, Quebec and Montreal DTMs, point clouds (excluded by the brief)

All lidar-derived or HRDEM itself. Not independent.

### G. Provincial geodetic data from other provinces

The searches surfaced Alberta's open-licensed survey control spreadsheets; they are for Alberta, not near campus.

## Recommendation

**Use candidate A, subject to review.** Proposed checkpoints (IDs are NRCan unique numbers; positions to be fixed from the written description against the OSM footprint and approved before any sampling, as `tools/pipeline/check-heights.ts` requires):

| # | Mark | Distance | CGVD2013 (m) | Placement and mark-to-ground handling |
|---|---|---:|---:|---|
| 1 | 27L548A | 109 m, on campus | 46.753 | West wall of Macdonald Engineering, 2.29 m from NW corner; ground just outside the wall; height above ground unstated |
| 2 | 70L1284 | 156 m | 44.924 | NW corner of University and Milton; manhole pier, tablet below street surface by an unstated depth |
| 3 | 70L1240 | 805 m | 32.702 | NW corner of Jeanne-Mance and President-Kennedy; pier, same caveat |
| 4 | 17L809 | 958 m | 37.754 | St-James Cathedral west transept wall, first course below the water-table; height above ground unstated |
| 5 | 17L808 | 1140 m | 33.798 | Windsor Station north wall, bolt 67 cm above the sidewalk; subtract 0.67 m for ground |

All five have status Good in their reports and cover about 33 to 47 m of elevation, from the campus upland to the lower town. Two are walls with stated or near-ground context, so the median test is not biased one way (wall marks sit above the ground, manhole piers below it).

**Proposed tolerance, for review:** each |error| <= 1.0 m and |median signed error| <= 0.3 m. The earlier agreed 0.5 m and 0.2 m cannot be supported by this reference, because the mark-to-ground offset is unknown to several decimetres for four of the five points and the ground beside a wall or manhole may differ from the DTM cell by a few decimetres. A reviewer may instead keep 0.5 m / 0.2 m and accept that points 1 to 4 then carry only a gross check. In either case, say in the report that the check detects datum shifts and gross terrain errors, not centimetre accuracy. Do not widen the limits after seeing a result.

**What a reviewer must decide before use:** (1) accept that the OGL-Canada statement on the CGS report pages covers the marks used, preferring CGS-established marks (points 1, 4, 5); (2) read NRCan's terms and conditions page; (3) approve the five points and limits; (4) record a provenance file (source, licence, retrieval date, transformations) before the values enter the repository, as `SPEC.md` 10.4 requires.

**If the reviewer rejects the licence reading,** the answer becomes "none found". A human would then need to request, in writing, a confirmation from NRCan that the passive control report heights, including those of marks established by the City of Montreal, may be redistributed under OGL-Canada (contact above), or a written permission from the Quebec geodetic service for its station sheets, or from the City of Montreal's geomatics division (`donneesouvertes@montreal.ca`) for its levelling benchmark values. This research did none of that.
