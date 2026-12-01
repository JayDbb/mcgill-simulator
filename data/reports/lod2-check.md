# Montreal LOD2 2020 buildings: first inspection

A partial look toward DATA-001.1 and .2, 2026-11-30. **Both tasks are still open.** Nothing from this dataset is in the app. Provenance: `docs/provenance/montreal-lod2.json`.

- **Dataset:** "Bâtiments 3D 2020 (Maquette LOD2 avec textures)", Ville de Montréal, CC-BY 4.0 per the city catalogue. The 2016 edition was not inspected.
- **File inspected:** `VM12_2020_GML.zip` (313 MB), one member of the city's 2.48 GB `vm_2020_gml_07_12.zip`, read with HTTP range requests. One 56 MB CityGML file and 211 JPEG textures (308 MB). 211 model objects, each with one roof, one wall and one ground surface.
- **Catalogue notes** (the GML names no coordinate system): NAD83(CSRS), MTM zone 8; heights CGVD28, which differs from the terrain's CGVD2013; roof accuracy ±30-40 cm; walls extrapolated.

## Footprint coverage by model object

Share of a 1 m sample grid inside each OSM outline that falls inside each object's ground polygons (outlines projected to MTM zone 8 with proj4; shares under 3% omitted; `G` abbreviates `Groupe`). **Model objects do not match OSM buildings one to one:** a building may be split, and an object may serve two buildings, sharing its geometry and texture.

| OSM building | Covered % | Objects |
|---|---:|---|
| Arts | 93 | G9132550 29%, G9132545 23%, G9132552 23%, G9132551 19% |
| Leacock | 95 | G9132545 52%, G9132540 43% |
| Redpath Museum | 99 | G9132539 99% |
| McLennan Library | 99 | G9132554 99% |
| Redpath Library | 99 | G9132553 99% |
| Burnside Hall | 95 | G9132547 95% |
| Macdonald Stewart Library | 97 | G9132556 97% |
| Macdonald-Harrington | 99 | G9132558 62%, G9132559 36% |
| Macdonald Engineering | 92 | G9132559 47%, G9132561 39%, G9132560 7% |
| McConnell Engineering | 93 | G9132559 86%, G9132557 7% |
| Morrice Hall | 99 | G9132543 81%, G9132544 18%, G9132542 4% |
| James Administration | 98 | G9132520 98% |
| Strathcona Anatomy and Dentistry | 95 | G9132537 28%, G9132528 27%, G9132526 20%, G9132527 17%, G9132536 4% |
| Bronfman | 99 | 1339459 99% |
| Strathcona Music, McIntyre Medical, Stewart Biology, Roddick Gates | 0 | Not in this tile; other tiles not inspected |

Molson Stadium was not tested. The campus bounds' rectangle also overlaps tiles VM07, VM08, VM11 and VM18 by their rectangular extents (not verified by the reviewer).

## Sample objects

These are single objects, not whole buildings.

| Object | Main use | Roof polygons | Wall polygons | Vertices | Texture |
|---|---|---:|---:|---:|---|
| G9132551 | part of Arts | 350 | 205 | 2340 | 1 file, 0.6 MB |
| G9132540 | part of Leacock | 31 | 42 | 328 | 1 file, 1.7 MB |
| G9132539 | Redpath Museum | 236 | 253 | 2106 | 1 file, 1.2 MB |

The G9132551 texture atlas shows aerial photographs of copper roofs, a cupola and a portico. A reviewer also viewed the other two; Leacock's shows tarps and construction equipment. **No model was rendered in 3D**, so geometry and texture mapping are not visually verified.
