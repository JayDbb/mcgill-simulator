# World pack

## Commands

| Command | What it does |
|---|---|
| `npm run data:fetch` | Downloads a new OSM extract into `data/raw/`. Needs network. Only for refreshing data |
| `npm run data:fetch-terrain` | Downloads the campus window of the elevation model into `data/raw/`. Needs network |
| `npm run data:fetch-surface` | Downloads the surface model over the terrain extract's pixels into `data/raw/`. Needs network |
| `npm run data:fetch-walls` | Downloads walls, fences, railings, gates and steps with handrails into `data/raw/walls/`. Needs network |
| `npm run data:fetch-outer` | Downloads the wider elevation window for the outer terrain and stores 8 m block means. Needs network |
| `npm run data:check-heights` | Compares terrain with approved checkpoints and appends to a report. Refuses to run without an approved `data/checkpoints.json`, which does not exist yet |
| `npm run data:check-checkpoints` | DATA-002.2 check of the terrain against six surveyed marks (`docs/provenance/height-checkpoints.json`). Refuses to run unless the plan is approved and its `approvedHash` matches. Run once on 2026-12-02: FAIL, see `docs/provenance/height-checkpoints.md` |
| `npm run data:build` | The one build command. From the committed inputs, offline: the world and outer terrain packs, the manifest, and the reports `osm-quality.md`, `building-heights.md` and `geometry-review.md` in `data/reports/`. Writes nothing if the result is invalid |
| `npm run data:check` | The CI gate, part of `npm run check`. See [CI gate](#ci-gate) |

Inputs: `data/raw/osm-campus.json.gz`, `data/raw/hrdem-campus.tpk.gz`, `data/raw/hrdem-campus-dsm.tpk.gz` (surface elevations in whole centimetres, u16, 65535 for missing), `data/raw/hrdem-outer.tpk.gz` (terrain elevations in the same encoding, 8 m pixels), `data/raw/walls/osm-walls.json.gz`, `data/overrides.json`, `docs/provenance/*.json` and the pipeline code.

## Packs

| File | Contents |
|---|---|
| `world.pack.gz` | `WorldData` (`src/world/types.ts`): inner terrain, buildings, ways, areas, and optional barriers (see [Optional fields](#optional-fields)) |
| `terrain-outer.pack.gz` | The coarse grid around the campus (`docs/coordinates.md`). Same container: meta is a `TerrainGrid` without heights, plus `schema`; one `terrainHeights` f32 array. `openOuter` in `src/pack/outerPack.ts` verifies and decodes it. The app does not load or draw it; only the build and `data:check` read it |

## Optional fields

`WorldData` (`src/world/types.ts`) has one optional top-level field and a few optional fields inside it. A reader must cope with their absence: hand-made worlds in tests omit them, and older packs lack some.

| Field | Meaning when present | When absent |
|---|---|---|
| `WorldData.barriers?: Barrier[]` | Mapped walls, fences and railings as polylines of at least two points, each with a `kind` (`wall`, `retaining`, `fence`, `railing`), a `height` in metres and a `heightSource` (`tag` from OSM, or `default` of ours). Openings at mapped ways and gates are already cut out by the build, so each run is solid along its length | No barriers. `FootprintCollision` and the barrier layer do nothing; a pack made before barriers still decodes |
| `TerrainGrid.originElevation?` | Metres (CGVD2013) at the origin, for real terrain only | Synthetic terrain, such as a test fixture |
| `Building.style?` | `BuildingStyle` from OSM tags only (archetype, and roof shape, wall, roof material and start year when tagged). Always present in a built pack | Renderer picks a look from a seed |
| `Building.name?`, `Area.name?` | The OSM name, exactly as mapped | Not searchable by name |
| `BuildingStyle.roofShape?`, `wall?`, `roofMaterial?`, `startYear?` | The tag's value mapped to our small vocabulary | Means there is no tag, never a guess |

In the file, barriers are the meta key `barriers` (id, kind, height, heightSource per run) and the arrays `barrierLengths` (u32) and `barrierCoords` (f32); both must be present together. The pack schema number stays 2 because a pack without them still decodes. `src/pack/worldPack.ts` encodes and decodes them and the validator checks them.

## Files that are not in the world pack

| File | Built by | Contents |
|---|---|---|
| `public/data/props.json` | `npm run props:build` (`tools/pipeline/props/`) from `data/raw/osm-props.json.gz` and `data/props-placement.json` | Trees, lamps, benches, bins, racks, bollards, cones and barrier props as rows `[x, z, heading, variant, size, source]` (source 0 mapped in OSM, 1 artistic placement), and `signs`. Schema in `src/render/props/schema.ts`; it carries its own sources and a notice that placed props are not survey data. Checked by `npm run data:check` |
| `data/water.json` | `npm run water:build` from `data/raw/osm-water.json.gz` | Outdoor fountains and streams; a test checks it is current. Visual only |
| `data/facade-osm-tags.json`, `src/render/layers/ground/wayTags.json` | `tools/facade-tags.ts`, `tools/ground-tags.ts` | Tags copied from the OSM extract, with no values added; tests compare them with a fresh extraction |
| `data/overrides.json` | By hand | Per-footprint overrides of the pack build, each with a reason (for example the Roddick Gates footprint is made non-solid so the entrance stays open) |
| `data/facade-overrides.json` | By hand | Artistic facade and roof choices for named buildings, marked `artistic-choice`; they claim nothing about the real buildings |
| `data/reports/*.md` | The pipeline or analysis scripts, or by hand where the file says so | Quality, heights, barriers, props and the data inspections; the generated ones say "Do not edit by hand" |

## Footprint normalization

- Relation members are stitched into rings. Each outer ring is followed by its holes. Outer rings have positive shoelace area in (x, z), which is clockwise on a north-up map; holes are negative.
- Closing points, consecutive duplicates and zero-width spikes are removed. Rings with fewer than 3 points, or under 0.5 m2 without crossing themselves, are dropped.
- A hole that does not close, is degenerate or lies outside every outer ring is dropped and the building kept.
- Self-crossing rings and ambiguous or mislabelled nesting are kept and reported.

Every dropped, repaired or invalid element is listed in the [geometry review report](../data/reports/geometry-review.md).

## Facade and roof classification

Each building has a `style` (`BuildingStyle` in `src/world/types.ts`), made by `tools/pipeline/classify.ts` from OSM tags only: `archetype` from `building`, then `amenity`; `roofShape` from `roof:shape`; `wall` from `building:material`, then `material`; `roofMaterial` from `roof:material`; `startYear` from `start_date`. An absent field means there is no tag. Most footprints are `unclassified`; the counts are in the geometry review report. Seeded or hand-picked looks are the renderer's job and are not data.

## Ground masks: not built

The pack carries no ground raster. The app already paints the ground texture in the browser from the area and way vectors in the pack, at about 3.7 px/m on a 4096 px canvas. Measured once on this data with a throwaway script (not committed): a 1 m, one-byte class mask over the inner grid (green, pitch, road, path, steps, solid building) is 1,100,384 bytes raw and 82,602 bytes with gzip -9. That would add about a quarter to the world pack download for a coarser copy of data it already has, and nothing reads it. Revisit if a consumer needs per-pixel classes that cannot be made from the vectors at load time.

## CI gate

`npm run data:check` rebuilds in memory and fails when:

- either pack or the manifest is missing, unreadable, or does not match its hashes;
- either pack fails validation (`validateWorld`, `validateOuter`);
- the pack directory has a file the manifest does not list;
- the decoded packs or the manifest differ from the fresh build, which covers changed inputs, provenance and pipeline code;
- any of the three reports differs from the fresh build, except the compressed sizes in the quality report, which depend on the zlib version.

`npm run data:check` also runs `tools/pipeline/validate-props.ts`: the committed `props.json` and `osm-props.md` must match a fresh offline build.

To check copies instead: `node tools/pipeline/validate-pack.ts <packDir> <reportDir>`.

## TPK1 container

`"TPK1"`, a little-endian u32 header length, a JSON header `{meta, arrays}`, then 8-byte aligned typed arrays. Multi-byte arrays may be byte-shuffled. The file is gzipped. Types: i8, u8, i16, u16, i32, u32, f32, f64. See `src/pack/format.ts`, and `src/pack/worldPack.ts` for the world layout.

`manifest.json` records the schema version (now 2), SHA-256 and sizes (compressed and decoded) of both packs, the outer grid's shape, origin, bounds, counts, whether terrain is synthetic, and the provenance of each source. Builds are compared by decoded hash, because gzip output can differ between zlib versions.

## Why this format

The current measurements are in the [quality report](../data/reports/osm-quality.md). When chosen, byte-shuffled TPK1 was 126,355 bytes gzipped, against 131,123 for rounded JSON and 135,195 for TPK1 without shuffling. The size gain over JSON is small (about 4%). The stronger reasons are typed arrays that need no per-number parsing in the browser, which matters more as terrain grows. Parse time was not benchmarked. To reverse: only `format.ts` and `worldPack.ts` know the layout.

## Golden tests

`tests/golden.test.ts` compares the committed packs, and what the game builds from them, with `tests/golden/`: decoded hashes and array lengths, ring counts, winding and self-crossing rings, terrain and building height checkpoints, a 1024 px campus map, and collision proxies (landmark prisms and boxes, the walk surface on a 100 m grid, prop posts). They catch unintended change. They are not checks of accuracy against the real campus.

- Hashes cover only committed bytes after decompression. Computed metres are compared with a tolerance (2 mm for heights, 1 cm for proxies), never hashed.
- The map is drawn by `drawWorld` through `MapBaseRaster` into `tests/softwareCanvas.ts`, which has no antialiasing, so it does not depend on a browser or GPU. At most 0.01% of pixels may differ. It does not test the browser's own canvas output.
- After an intended change, run `UPDATE_GOLDEN=1 npx vitest run tests/golden.test.ts` and review the diff.
