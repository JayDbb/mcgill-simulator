# DATA-001 Source data evaluation

Status: [ ]
Updated: 2026-11-30
Tasktree path: phases/p0-data/TASKTREE.md
Spec: SPEC.md §10.3, §10.4

## Goal

Find out which open data really covers the campus and is good enough.

## Done When

A written choice of terrain, building and tree sources, backed by inspected files.

## Notes

Nothing downloaded yet; based on search summaries (all reported CC-BY 4.0 unless noted):
- LiDAR 2015: https://www.donneesquebec.ca/recherche/fr/dataset/vmtl-lidar-aerien-2015
- 1 m surface model (includes buildings and trees, not ground): https://www.donneesquebec.ca/recherche/dataset/vmtl-modele-numerique-de-surface-mns
- LOD2 2016 (roofs +/-30-40 cm, walls extrapolated; campus coverage unverified): https://www.donneesquebec.ca/recherche/dataset/vmtl-batiment-3d-2016-maquette-citygml-lod2-avec-textures2
- LOD2 2020: https://www.donneesquebec.ca/recherche/dataset/vmtl-batiments-3d-2020-maquette-lod2-avec-textures
- Quebec LiDAR: https://www.donneesquebec.ca/recherche/dataset/donnees-lidar-du-quebec
- Quebec 1 m DTM (licence not confirmed): https://www.donneesquebec.ca/recherche/dataset/produits-derives-de-base-du-lidar

## Verification

Approved DATA-001.6 only: versioned OSM extract and data/reports/osm-quality.md. 750 buildings; 622 use the default height.

`npm run check` (36 tests, pack check, build) and `npm run smoke` passed; fresh clone from GitHub passed; remote CI run for 46b92ae succeeded.
Reviewer: independent subagent, 2026-11-30, on commit 46b92ae.

### Update after real terrain

Terrain in use: NRCan HRDEM 1 m DTM (OGL-Canada-2.0). It was not in the original comparison list; DATA-001.4 is still open because the other sources were not downloaded or compared.

Montreal LOD2 2020, tile VM12: partial inspection in data/reports/lod2-check.md. DATA-001.1 stays open (2016 and other tiles unchecked); DATA-001.2 approved 2026-12-01: three landmarks rendered offline (data/reports/lod2-check.md, docs/screenshots/lod2/).
