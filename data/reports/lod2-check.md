# DATA-001.1 and .2: Montreal LOD2 buildings, data inspection

Inspected 2026-11-30 (first look, one tile) and 2026-12-01 (both editions). Sections up to "Rendered inspection" are a data inspection. Three landmarks were later rendered offline (see that section). Nothing was imported into the app. Landmark modelling was paused at the time of writing; the owner has since allowed it, which is not McGill's permission (`OPS-900.6`). Provenance: `docs/provenance/montreal-lod2.json` and `montreal-lod2-2016.json`. See "Review" at the end.

- **Datasets:** "Bâtiments 3D 2016" and "Bâtiments 3D 2020 (Maquette LOD2 avec textures)", Ville de Montréal, CC BY 4.0 per the city catalogue ([2016](https://donnees.montreal.ca/dataset/batiment-3d-2016-maquette-citygml-lod2-avec-textures2), [2020](https://donnees.montreal.ca/dataset/batiments-3d-2020-maquette-lod2-avec-textures)).
- **Catalogue notes:** roofs by photogrammetry, ±30-40 cm; walls extrapolated from roofs down to three metres below ground; CMM aerial photos of the edition year projected as textures; NAD83(CSRS) MTM 8; heights CGVD28 (the shipped terrain is CGVD2013). **The GML files name no coordinate system.**
- **Licence limit:** do not use the textures (DOC-001.2, unclear item 2).

## What was read

Tiles VM07, VM08, VM11, VM12 and VM18 of both editions. These were chosen because their extents overlap the campus bounds box; that the five cover the whole box was **not** shown, and other tiles or boroughs were not read. Only the CityGML was extracted, except 2020 VM12, where the whole 313 MB member was fetched (its sha256 matches the first inspection's). For the others, range reads or an early-stopped stream transferred about 8 to 38 MB each. Run: `node --max-old-space-size=8192 tools/analysis/lod2-inspect.ts <label> <five .gml files>`.

| Edition | Objects in VM07 / 08 / 11 / 12 / 18 |
|---|---|
| 2016 | 560 / 136 / 542 / 171 / 307 |
| 2020 | 578 / 140 / 589 / 211 / 422 |

## DATA-001.1: does it cover the campus?

Share of a 1 m grid inside each OSM outline that falls inside any ground polygon (outlines projected to MTM 8 with proj4; no datum shift). Checked: the 125 OSM buildings whose first outer ring's vertex mean lies inside OSM's McGill grounds outline (`way/19912449`), plus McGill-area extras matched by name. McGill buildings outside that outline are otherwise **not** checked. No Molson Stadium building matched in the OSM extract.

| Edition | Covered >= 80% | 20 to 80% | Under 20% |
|---|---:|---:|---:|
| 2016 | 104 | 2 | 19 |
| 2020 | 103 | 2 | 20 |

**Mostly yes, with gaps.** Named buildings under 20% in **both** editions: New Music Building, Strathcona Music Building, Royal Victoria College, Roddick Gates and 3438 McTavish Street (7%). Power House Support Building is 0% (2016) and 16% (2020). The rest under 20% have no name in OSM; they were not identified.

The first inspection (VM12 only) found Strathcona Music, McIntyre Medical, Stewart Biology and Roddick Gates absent. **McIntyre Medical and Stewart Biology are in VM18** (94 to 98% covered, both editions), as are Duff Medical, the Neurological Institute, Chancellor Day Hall, the Sports Complex and several houses.

Coverage says a ground polygon lies under the OSM outline. It does not say the roof or walls are right, or that the building has not changed since (see [campus-changes.md](campus-changes.md)).

## DATA-001.2: three sample landmarks (Arts, Leacock, Redpath Museum)

**Objects do not match buildings one to one.**

- **2016:** all three landmarks, and many neighbours, are inside **one** object, `Groupe9999426` (VM12): 6,247 roof, 4,458 wall and 1,063 ground polygons, about 12.6 million characters of GML, with a single 58 MB texture of 8836 x 9648 pixels. Using it per building would mean cutting it apart.
- **2020:** Arts spreads over four objects (one shared with Leacock), Leacock over two, the Museum is one.

Objects holding at least 5% of a landmark's footprint:

| Edition | Object | Landmark (share) | Roof / wall / ground polygons | Vertices | Triangles | Texture JPEG, bytes (pixels) |
|---|---|---|---|---:|---:|---|
| 2020 | Groupe9132550 | Arts 29% | 42 / 62 / 1 | 362 | 152 | 883,281 (1159 x 1436) |
| 2020 | Groupe9132545 | Arts 23%, Leacock 52% | 239 / 89 / 1 | 1,076 | 418 | 1,548,419 (1537 x 2441) |
| 2020 | Groupe9132552 | Arts 23% | 110 / 116 / 47 | 864 | 318 | 1,381,123 (1360 x 1617) |
| 2020 | Groupe9132551 | Arts 19% | 350 / 205 / 1 | 1,784 | 672 | 631,959 (917 x 1327) |
| 2020 | Groupe9132540 | Leacock 43% | 31 / 42 / 1 | 254 | 106 | 1,746,365 (1597 x 2097) |
| 2020 | Groupe9132539 | Redpath Museum 98% | 236 / 253 / 1 | 1,614 | 638 | 1,203,777 (1328 x 1650) |
| 2016 | Groupe9999426 | all three (93-98%) | 6247 / 4458 / 1063 | 37,510 | 13,978 | 58,264,235 (8836 x 9648) |

Vertices exclude each ring's repeated closing point (the first inspection counted it, hence larger numbers there). "Triangles" is the count a triangulation of every polygon would have (vertices, minus 2 per polygon, plus 2 per hole); no triangulation was performed. Texture sizes come from the ZIP directories and pixel dimensions from each JPEG header, read with a one-off script that is not committed.

**Geometry checks:**

- No polygon of area 0.01 m2 or more is more than 0.1 m out of plane.
- Slivers under 0.01 m2: 54 in `Groupe9132551`, 14 in `Groupe9132539`, 497 in the 2016 object, none in the other samples.
- Edges shared by exactly two polygons (vertices matched at 1 mm): 99 to 100% as rounded. A value that rounds to 100% is not proof of a watertight solid; orientation and self-intersection were not checked.

**Roof heights against the late-2023 surface model**, a different survey and method. LOD2 minus surface model on a 1 m grid inside the OSM outline, taking the highest non-near-vertical LOD2 roof. Heights are in different datums and were **not converted**; the other CGVD28 products sit about 0.32 to 0.37 m above the mosaic ([terrain-sources.md](terrain-sources.md)).

| Landmark | Edition | Samples | Median m | Median spread about it m | p90 spread m | Over 2 m from the median |
|---|---|---:|---:|---:|---:|---:|
| Arts | 2016 / 2020 | 2,527 | 0.67 / 0.67 | 0.33 / 0.33 | 1.09 / 1.10 | 4% |
| Leacock | 2016 / 2020 | 1,723 | 0.37 / 0.37 | 0.34 / 0.34 | 1.99 / 1.99 | 10% |
| Redpath Museum | 2016 / 2020 | 869 | 0.30 / 0.30 | 0.12 / 0.11 | 1.77 / 1.77 | 8% |

Roof shapes broadly agree with an independent survey for most samples. The tails may be edges, trees over roofs, chimneys or errors; they were not examined. Why Arts has a median about 0.3 m above the other two is unknown. The 2016 and 2020 figures are nearly identical, so the editions may share roof geometry here; **that was not tested** polygon by polygon.

**Textures:** sizes and pixel dimensions only in this pass. In the first inspection, one atlas was viewed (`Groupe9132551`: aerial photographs of copper roofs, a cupola and a portico) and a reviewer viewed two others (Leacock's showed tarps and construction equipment).

## Rendered inspection (2020 edition, 2026-12-01)

`node tools/analysis/lod2-render.ts <VM12_2020.gml> docs/screenshots/lod2` draws the objects in the table above (three.js in headless Chrome, software GL, orthographic views, polygons triangulated with `ShapeUtils`; ground polygons are not drawn). The tile was downloaded again to a temporary folder outside the repository; the member's sha256 (`afc6faaa...`) and the GML's (`5aae5aa4...`) match the provenance record. The six textures' byte sizes and pixel dimensions were re-read from JPEG headers and match the table.

| Sheet | Objects | Roof and wall polygons (with texture coordinates) | Triangles drawn | Extent E-W x N-S x height, m |
|---|---:|---:|---:|---|
| [arts.png](../../docs/screenshots/lod2/arts.png) | 4 | 1213 (1213) | 1443 | 93.0 x 141.4 x 32.7 |
| [leacock.png](../../docs/screenshots/lod2/leacock.png) | 2 | 401 (401) | 474 | 45.8 x 109.2 x 40.9 |
| [redpath-museum.png](../../docs/screenshots/lod2/redpath-museum.png) | 1 | 489 (489) | 559 | 43.8 x 38.0 x 26.1 |

Heights run from the lowest wall point, which the catalogue puts below ground, to the highest point, so they are not building heights. The Arts and Leacock sheets share `Groupe9132545`, and each sheet therefore includes parts of neighbouring buildings. The extents are of whole objects.

The committed sheets show geometry only. Textured sheets were made with `--textures`, viewed locally by the author, and **not committed** (DOC-001.2, unclear item 2). A reviewer who wants to check the texture findings must download the tile and render them.

**What was seen** (the author's visual judgement; no reference photo was put beside the renders, so likeness is **not verified**):

- **Geometry, all three:** closed-looking massing with sloped and flat roofs; no obvious holes or stray faces were noticed in these views (600 x 480 pixels each). Faces are drawn double-sided, so wrong face orientation would not show. Walls are flat planes: no window recesses, columns or doorway openings are modelled.
- **Arts:** the central cupola is present but crude, a faceted drum and cap with a knot of thin triangles under it. The central portico is only a shallow flat-fronted block. The top view shows narrow slots between some volumes; they may be real gaps or parts held by objects under the 5% cut, and were not checked. As plain geometry the long wall reads as boxes: most of what identifies the front is in the texture.
- **Leacock:** the best massing of the three: the tower, its set-back top storey, the low wedge-shaped link with its rows of rooftop boxes. The tower walls are blank planes without texture.
- **Redpath Museum:** the strongest shape: the rounded end (as many flat facets), the long pitched roof, chimneys and the gabled front. The front columns are not modelled; the entrance steps are a plain raised block.
- **Triangulation:** many long thin triangles, and very dense fans on curved parts. This would need cleaning for a game mesh; no performance was measured.
- **Textures, roofs:** the sharpest part. Roof materials, skylights and equipment are readable.
- **Textures, walls:** uneven. Some upper facades are good (the Leacock tower window grid, the museum's front and rounded end). Many lower walls are smeared or carry things that are not the wall: white sheeting and equipment at the foot of the Leacock tower, tree foliage and branches on Arts and museum walls, stretched streaks on narrow faces. Strong shadows are baked in and shaded sides are nearly black. Small coloured figures on the museum forecourt may be people. They are unsuitable as they are for the project's look, and their rights remain unclear.

**Verdict:** usable as a shape and proportion reference or as a starting mesh for the roofs and massing. Not usable unchanged as landmark models: facade relief is missing, and one object does not equal one building. This does not reopen DATA-001.7.

## Task status

- **DATA-001.1:** the coverage question is answered for these tiles, with the gaps and limits above.
- **DATA-001.2:** structure, counts, sizes, planarity and roof heights were inspected as data, and the 2020 edition of the three landmarks was rendered with and without textures. The 2016 object was not rendered. **The rendered inspection and the earlier fix (Museum figure, provenance wording) await independent review.**

## Review

2026-12-01, independent reviewer: **DATA-001.1 approved** (done-when met for the McGill grounds, with the gaps above; the coverage tables were reproduced). **DATA-001.2 rejected as complete** and kept open; the reviewer also required a corrected Museum figure and provenance wording, both fixed here. The reviewer did not verify the 2016 texture size or dimensions.

## Verification gaps

Walls were not compared with any measurement or photograph. No horizontal accuracy test of the LOD2 itself. The 3DM, FGDB and DWG variants were not read. Licence files inside the archives were not checked.

2026-12-01, later review of the rendered inspection: **DATA-001.2 approved** after status-text corrections; geometry sheets regenerated byte for byte.
