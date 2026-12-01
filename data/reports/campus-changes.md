# DATA-001.5 changes on campus since each capture date

Web sources read 2026-12-01. **This is not a complete inventory:** it lists changes found in citable public pages by a limited search. Absence here does not mean nothing changed. Nothing was checked on site or by comparing rasters, and no page was matched to coordinates or footprints. Interior work is left out.

## Capture dates

| Source | Capture | How known |
|---|---|---|
| NRCan HRDEM mosaic (shipped terrain; surface-based building heights) | Late 2023. Over campus it matches NRCan project `QC-600023_52_CMM_2023` ([terrain-sources.md](terrain-sources.md)). The Quebec LiDAR index gives 2023-11-21 for the four point-cloud tiles that meet the campus box; the Quebec 1 m DTM tile lists 2023-11-17, -21 and -25 with about 4% from April and May 2024 | Measured match plus publisher indexes. The NRCan item's nominal time is 2023-12-02. Which flight date covers each campus pixel was not established |
| Montreal LiDAR 2015, and the city's surface and terrain models made from it | 2015-11-24 to 2015-12-08 | City catalogue and product sheet |
| Montreal LOD2 2016 and 2020 | 2016 and 2020 editions | Dataset names; the city's method text cites aerial imagery of those years (DOC-001.2). Exact capture dates not checked |
| OSM extract (shipped footprints and ways) | State at 2026-12-01 | `data/raw/osm-campus.info.json`. OSM reflects when someone edited, not when the ground changed |

## Changes found

"After" says which captures predate the change, so do not show it.

| Change | When, per source | After | Matters for | Source |
|---|---|---|---|---|
| Upper Main Road rebuilt, from the former Y-intersection to the McCall MacBain Arts Building, including a **slope reduction** near that building | Planned June 2024 to October 2025; reported reopened 2025-09-18, "over two months ahead of schedule" | 2015, 2016, 2020, **2023** | Campus terrain and paths. The shipped terrain predates it | [Reporter, 2025-09-18](https://reporter.mcgill.ca/mcgill-reopens-upper-main-road/); [Facilities list, 2024-06-04](https://www.mcgill.ca/facilities/article/ongoing-and-upcoming-construction-projects-mcgill-summer-2024) (plan dates) |
| McGill Sustainability Park (former Royal Victoria Hospital): most postwar buildings and the main electrical substation demolished | Reported 2025-09-24 as done in "recent weeks"; 2026-02-13 as "decontamination and major demolition are complete" | 2015, 2016, 2020, **2023** | Footprints, heights and ground north of Pine Avenue | [Reporter, 2025-09-24](https://reporter.mcgill.ca/the-mcgill-sustainability-park-is-taking-shape/); [Reporter, 2026-02-13](https://reporter.mcgill.ca/mcgills-sustainability-park-is-entering-its-next-phase-construction/) |
| Same site: blasting and rock excavation, geothermal drilling, crane assembly, slab demolition in Pavilions A, E and L listed as under way; opening expected 2029 | Page undated (copyright 2026) | all | Site is in flux; any ground there is stale | [Plans and progress](https://www.mcgill.ca/sustainability-park/construction-updates/plans-and-progress); [Reporter, 2026-02-13](https://reporter.mcgill.ca/mcgills-sustainability-park-is-entering-its-next-phase-construction/) |
| McTavish pumping station, city works. Phase 1 (summer 2025 to autumn 2027) includes reshaping the embankment, with a new parking lot, retaining wall and temporary site building, and partial repair of a Rutherford Park path. The wider project runs to the end of 2033; the page calls it the second part of work begun in 2020 | Page updated 2025-07-25. These are announced plans; what has been built was not confirmed | 2015, 2016, 2020, **2023** (planned works) | Escarpment, walls and paths at Docteur-Penfield and McTavish | [Ville de Montréal](https://montreal.ca/articles/mise-niveau-de-la-station-de-pompage-mctavish-12784) |
| Roddick Gates renovated (2017); lower section of the main road upgraded (2019) | Stated in a 2024 McGill page | 2015, 2016 | Entrance geometry; both predate the 2023 survey | [Facilities list](https://www.mcgill.ca/facilities/article/ongoing-and-upcoming-construction-projects-mcgill-summer-2024) |
| Sainte-Catherine Ouest rebuilt in sections, summer 2025 to autumn 2030; Peel to de la Montagne under way since August 2025 | Page updated 2026-11-24 | 2023 and earlier | Street surface at most at the south edge of the box; overlap with the box not checked | [Ville de Montréal](https://montreal.ca/en/articles/sainte-catherine-ouest-phase-1-12543) |

## Announced, not a change yet

- McGill College Avenue public square, between Cathcart and Sherbrooke: the city page (updated 2026-03-17) says the redevelopment is planned for spring 2028 ([source](https://montreal.ca/en/articles/avenue-mcgill-college-new-public-square-heart-downtown-97449)).

## Not established

- **McLennan-Redpath (Fiat Lux):** a 2022 article expected construction from mid-2024 ([Reporter](https://reporter.mcgill.ca/libraries-infrastructure-updates/)). No page found says whether exterior work has started.
- Exterior restoration projects in McGill's [2024 list](https://www.mcgill.ca/facilities/article/ongoing-and-upcoming-construction-projects-mcgill-summer-2024) give planned dates only; their current state was not checked, and they are mostly envelope repairs.
- Private construction inside the box, trees, and small features such as stairs, walls and furniture were not researched.

## What this means

1. The shipped terrain (2023) is much newer than the 2015 city data, but **predates** the Upper Main Road regrading and the Sustainability Park demolition. Neither the terrain nor surface-based heights should be treated as current in those places. Whether OSM footprints there were updated was not checked.
2. A switch to Montreal 2015 LiDAR or its derived models would go back eight years.
3. Re-check this list before any release, and when NRCan or Quebec publish a newer survey.

## Method

Web searches for McGill and City of Montreal construction news; the pages cited for the changes above were then fetched and their relevant sentences compared with these statements. Two pages tried (an older New Vic timeline address and a library project address) returned HTTP 404. These pages are cited for facts only; nothing was copied into the app.
