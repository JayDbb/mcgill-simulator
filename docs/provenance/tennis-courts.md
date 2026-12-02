# Tennis courts (FEAT-221)

- Source: OpenStreetMap, ODbL 1.0, via Overpass (`data/raw/osm-campus.json.gz`, retrieved 2026-12-02; see `openstreetmap.json`). Pitch way 30176609 (`courts=4`, `sport=tennis`) outlines the block, about 34 x 57 m. Fence ways 1275806390 and 1275806391 (1.5 m default height) run around it with one opening, about 5.4 m wide, at the south-west end of the side that faces Forbes Field.
- Transformation: corners projected with `toLocal` (`src/activities/tennis/court.ts`, `OSM_CORNERS`); the landmark and the game read the same numbers.
- Bounds: `CAMPUS_BBOX.north` raised from 45.5113 to 45.5122 (the courts reach 45.5118); OSM, terrain, DSM, walls, props and water were refetched and the pack rebuilt.
- Uncertainty: the OSM outline is trusted to a few metres. That the courts' length runs along the block's long edge, two end to end and two side by side, is our reading from the dimensions and the owner's local aerial reference (not stored in the repo); the net positions and the inner dividers (with open corners) are ours. The fence height of 3.6 m, colours and the level slab (mean ground plus 0.1 m) are ours. Not checked on site.
- Dimensions: ITF hard court, 23.77 x 10.97 m, net 0.914 m at the middle and 1.07 m at the posts.
