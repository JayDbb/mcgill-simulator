# DATA-001.3 Montreal 2015 LiDAR over the campus

Done 2026-12-01. Provenance: `docs/provenance/montreal-lidar-2015.json`. Nothing from this dataset is in the app or the repository. An independent reviewer approved it (without rerunning the count). Counting only: no accuracy or classification-quality check.

## Getting the tiles

- The four 1 km tiles that meet the campus box are `298-5040`, `298-5041`, `299-5040` and `299-5041`.
- The city's tile index ([dataset](https://donnees.montreal.ca/dataset/lidar-aerien-2015)) links one LAZ per tile (`..._2015_2-5-6.laz`). All four of those links returned **HTTP 404** (tried over HTTPS).
- They were read instead from `LAS2015_classifiees_295-299.zip` (28,470,506,643 bytes, ETag `"6a0f97493-569a784155a00"`, modified 2018-04-12) with range requests. Only the four members were fetched: 1.35 GB transferred, about 3.0 GB unpacked, as **uncompressed LAS** (the catalogue labels the resource LAZ).

| File | sha256 |
|---|---|
| 298-5040_2015.las | `4b695ab2e9743b29d08852423436bd31b4091edabc24a3d8129928a1cf84467d` |
| 298-5041_2015.las | `2b8cc89bb5b4671430f3e0d9e9a9b2e9cfc2c7ad2f7022a925f25f39091a3be4` |
| 299-5040_2015.las | `47316d4cbf221c8350a40b15f778cee2a7de36f34fcbea8a7952d73e0886e8b8` |
| 299-5041_2015.las | `6745ecb487a88854bdf93a10712c746110256762b0418b704ce221d12efff2c9` |

GeoTIFF keys in all four headers: EPSG:2950, "NAD83(CSRS) / MTM zone 8" (geographic EPSG:4140, CSRS98), vertical unit metres. **No vertical datum is recorded in the files**; the catalogue says CGVD28. Survey dates, per the catalogue: 2015-11-24 to 2015-12-08. Per-point times were not read. The headers' creation dates are 2016, except 2017 for `299-5040`; why that tile differs is unknown.

## Counts

From `node tools/analysis/lidar-density.ts <four .las files>`. "Campus box" is the pack bounds; "McGill grounds" is inside OSM way/19912449. All returns are counted.

| File | Points |
|---|---:|
| 298-5040 | 33,652,136 |
| 298-5041 | 27,181,637 |
| 299-5040 | 24,453,744 |
| 299-5041 | 20,313,399 |

| Class | Catalogue meaning | All four tiles | Campus box | McGill grounds |
|---:|---|---:|---:|---:|
| 1 | unassigned | 25,629,959 | 7,251,591 | 1,597,938 |
| 2 | ground | 30,383,917 | 9,439,925 | 2,283,745 |
| 3 | low vegetation | 125,707 | 37,485 | 982 |
| 4 | medium vegetation | 512,753 | 165,448 | 23,618 |
| 5 | high vegetation | 10,980,069 | 3,331,721 | 654,273 |
| 6 | building | 34,420,578 | 10,611,900 | 3,346,162 |
| 7 | low point | 113,993 | 49,774 | 10,098 |
| 28 | **not listed** | 3,433,940 | 959,239 | 283,130 |
| | total | 105,600,916 | 31,847,083 | 8,199,946 |

| Area | m2 | All points per m2 | First returns per m2 | Ground points per m2 | 1 m cells with no point |
|---|---:|---:|---:|---:|---:|
| Campus box | 1,094,247 | 29.1 | 25.6 | 8.6 | 1.0% |
| McGill grounds | 261,439 | 31.4 | 28.1 | 8.7 | 0.3% |

Ground points in open 1 m cells (not in or within 1 m of an OSM building **way**; relation buildings are not removed):

| Area | Open cells | With >= 1 ground point | With >= 4 | Median per cell | 5th percentile |
|---|---:|---:|---:|---:|---:|
| Campus box | 685,166 | 92.6% | 89.2% | 13 | 0 |
| McGill grounds | 153,800 | 92.3% | 89.7% | 14 | 0 |

## Reading

- **Density is high:** about 29 to 31 points per m2 overall, above the 10 points per m2 that the city's surface-model record and Quebec's acquisition metadata give for this survey. Those may be nominal pulse or planning densities; this was not resolved.
- **About 8% of open cells have no ground point.** Vegetation, vehicles, overhangs and buildings missing from the mask are possible reasons; not examined.
- **Classes.** The catalogue lists classes 1 to 8. The product sheet (updated 2016-05-27) and the per-tile link names say 2, 5 and 6. The catalogue describes the bulk ZIP read here as holding the **raw data with all classes**, which probably explains why these files hold more than 2, 5 and 6 (an inference; the per-tile files could not be fetched to compare). The files hold 1 to 7 plus **class 28**, about 3% of points, which no page read explains. Class 8 does not occur.
- Usable for a one-time look at 2015 geometry (for example wall or roof heights). It is older than the shipped terrain's late-2023 survey and predates later campus works ([campus-changes.md](campus-changes.md)); [terrain-sources.md](terrain-sources.md) recommends the newer Quebec 2023 cloud if a point cloud is needed.

## Not done

Class correctness, noise, strip alignment, heights against the terrain models or any survey, return intensity and per-point acquisition times.
