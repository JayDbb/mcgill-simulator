# DATA-001.4 terrain source comparison

Read 2026-12-01. Samples: campus windows read with HTTP range requests by `node tools/analysis/terrain-sources.ts <dir>`; the city DTM was downloaded whole (34 MB) and read by `node tools/analysis/mtl-tin.ts <xml>`. Downloads are not committed. An independent reviewer approved it.

**Agreement between these rasters is not accuracy.** Most come from a few airborne surveys (2015, 2018, 2023) or from each other, and none was compared with an independent surveyed reference. Height accuracy stays unverified.

## Main finding: what the shipped terrain actually is

Over the campus box, the HRDEM 1 m mosaic that the pack uses matches NRCan's per-project product **`QC-600023_52_CMM_2023`**: the terrain (DTM) values are identical at all 68,774 sample points (4 m spacing), and the surface (DSM) values differ by under 5 mm, which is the rounding of the committed centimetre extract. The Quebec indexes tie that project code to the CMM 2023 survey (flight session `23_600023-52_325-1`) and give 2023-11-21 for the four campus point-cloud tiles. So the shipped terrain over campus is late-2023 data, not the city's 2015 survey. The match was tested only inside the campus box.

NRCan's catalogue lists four projects whose extents meet the box: this one, the 2015 city one, `QC-Fleuve_St_Laurent_2018` (data at about 21% of sample points) and `QC-DIF_Grand_Montreal_2018` (no data at any).

## Candidates, from publisher metadata

| | NRCan HRDEM mosaic (in use) | Quebec MRNF 1 m DTM tiles (RGQ) | Quebec MRNF 1:20,000 DTM `MNT_31H12SE` | Montreal DTM 2015 |
|---|---|---|---|---|
| Form | 1 m raster, DTM and DSM, cloud-optimized | 1 m raster, DTM, tiled GeoTIFF | 1 m raster, DTM, tiled GeoTIFF | TIN of key points (LandXML, CityGML), by borough |
| Survey over campus | Late 2023 (see above) | Two tiles: 2023-24 (15 pulses/m2; 2023-11-17, -21, -25, about 4% in April-May 2024; no snow) and 2018 (4 pulses/m2) | The acquisition-metadata polygon at the origin says 2015, 10 points/m2, owner Montreal (checked at that one point) | 2015 LiDAR (the record also offers a 2009 photogrammetric model) |
| CRS | EPSG:3979 | Quebec Lambert NAD83(CSRS) (EPSG:6622 parameters) | MTM 8 (EPSG:2950) | NAD83 CSRS; the numbers are MTM 8 |
| Vertical datum | CGVD2013 | CGVD 1928 | CGVD28 (HTv2.0) | CGVD28 |
| Stated accuracy | Not re-read for this report | None for these DTM tiles in the index; the 2023 point-cloud tiles say about 15 cm planimetric, 8 cm vertical | Not found | About 20 cm planimetric and vertical |
| Licence | OGL-Canada 2.0 | CC BY 4.0 (also in each index row) | CC BY 4.0 (catalogue record) | CC BY 4.0 (city catalogue) |
| Campus access | Range requests (a few MB) | Range requests; whole files 517 MB (2023) and 125 MB (2018) | Range requests; whole file 638 MB | Whole borough: 34 MB zip, 219 MB unpacked |

Records: [HRDEM](https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b), [STAC](https://datacube.services.geo.ca/stac/api/search?collections=hrdem-lidar&bbox=-73.585,45.5005,-73.571,45.5095), [Quebec DTM and indexes](https://www.donneesquebec.ca/recherche/dataset/produits-derives-de-base-du-lidar), [Quebec LiDAR and tile index](https://www.donneesquebec.ca/recherche/dataset/donnees-lidar-du-quebec), [Montreal DTM](https://donnees.montreal.ca/dataset/modele-numerique-de-terrain-mnt). The licences are as stated by the catalogues; see DOC-001.2 for licence-wide terms and open points. The city's surface model ([MNS](https://donnees.montreal.ca/dataset/modele-numerique-de-surface-mns), metadata only, not sampled) is 2015, keeps only ground and building layers and gives its accuracy as undetermined.

## Samples against the shipped mosaic

Candidate minus mosaic, in metres. No datum conversion was applied, so the **median** includes the CGVD28 to CGVD2013 difference where the candidate uses CGVD28. The spread columns are of |difference - median|. Campus box, open ground and buildings together (DTMs interpolate under buildings, which inflates the tails).

| Candidate | Points compared | Median difference | Median spread | p95 spread | Max spread |
|---|---:|---:|---:|---:|---:|
| NRCan `QC-600023_52_CMM_2023` DTM | 68,774 | 0.000 | 0.000 | 0.000 | 0.00 |
| Quebec 1 m DTM 2023-24 | 68,774 | +0.358 | 0.012 | 0.11 | 10.2 |
| Quebec 1 m DTM 2018 | 14,674 | +0.367 | 0.048 | 1.42 | 15.9 |
| Quebec `MNT_31H12SE` (2015) | 68,774 | +0.333 | 0.046 | 0.89 | 15.8 |
| NRCan 2015 city project DTM (CGVD2013) | 68,774 | -0.062 | 0.042 | 0.85 | 14.3 |
| NRCan 2018 St. Lawrence DTM | 14,730 | -0.007 | 0.052 | 4.00 | 16.0 |
| Montreal DTM 2015, TIN vertices | 77,339 vertices | +0.321 | 0.119 | 1.27 | 12.4 |

(The Montreal row compares the TIN's own vertices, which cluster where the ground changes, so its spread is not directly comparable.)

- The Quebec 2023 tile tracks the mosaic closely after a nearly constant 0.36 m. That fits the same survey delivered in the older vertical datum. **The datum explanation was not verified** with a conversion grid or tool.
- The 2015-based products differ more in the tails. Whether that is real change, processing or error is unknown.
- Local differences of 10 to 16 m exist between products. Where they are was not mapped.

## Making our own DTM from LiDAR

| Point cloud | State |
|---|---|
| Montreal 2015 | Fetched and counted ([lidar-check.md](lidar-check.md)). Older than the shipped terrain, so not useful for a newer DTM |
| Quebec CMM 2023 | Index only, **not downloaded**: four LAZ 1.4 tiles meeting the campus box, about 1.07 GB, 15 pulses/m2, classes listed as 1, 2, 6, 7 (some tiles also 17), CC BY 4.0. Needs a LAZ decoder this project does not have. Same survey as the shipped terrain |
| Quebec 2018 | Index only; 4 pulses/m2; the campus-box tiles include raw, unclassified ones |

Ground filtering and gridding of our own would add work and choices of our own, and no newer ground than the shipped mosaic was found.

## Conclusion and recommendation

1. **Keep the NRCan HRDEM mosaic.** Over campus it already carries the newest survey found here, ships DTM and DSM on one grid, is in the current federal vertical datum, has a recorded licence and is small to extract.
2. The committed extracts pin its content. A future refresh should re-run the comparison, because the [catalogue record](https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b) says the mosaic is generated from the most recent datasets for a territory, so it may change.
3. The Quebec 2023 DTM is the best fallback (same period, CC BY 4.0), but needs a datum conversion with its own licence record.
4. For wall tops, roofs or finer ground, the Quebec 2023 **point cloud** is the candidate to try, not the 2015 city cloud.
5. The terrain predates later works on campus: see [campus-changes.md](campus-changes.md).

## Not done

No accuracy test (`DATA-002.2` is blocked). No datum conversion. Differences were not mapped spatially. The city's 2009 DTM and 2015 surface model were not sampled. Licence files inside archives: the city DTM zip holds only the XML.

## Reproduction record

Retrieved 2026-12-01. Window hashes, byte sizes and Last-Modified times are written to `terrain-sources.json` in the download directory; the provenance records under `docs/provenance/` hold the source revisions. City DTM zip sha256 `e703935bd32b91ded62d485a3aa41c5ace2ff428cea459543aa078fc031ecfc8`. Server reads failed transiently while another download was running; the script retries, and the table is from one complete run.
