# World pack

## Commands

| Command | What it does |
|---|---|
| `npm run data:fetch` | Downloads a new OSM extract into `data/raw/`. Needs network. Only for refreshing data |
| `npm run data:fetch-terrain` | Downloads the campus window of the elevation model into `data/raw/`. Needs network |
| `npm run data:fetch-surface` | Downloads the surface model over the terrain extract's pixels into `data/raw/`. Needs network |
| `npm run data:check-heights` | Compares terrain with approved checkpoints and appends to a report. Refuses to run without an approved `data/checkpoints.json`, which does not exist yet |
| `npm run data:build` | Builds the pack, `data/reports/osm-quality.md` and `data/reports/building-heights.md` from the committed inputs, offline |
| `npm run data:check` | Validates the committed pack and fails if it differs from a fresh build |

Inputs: `data/raw/osm-campus.json.gz`, `data/raw/hrdem-campus.tpk.gz`, `data/raw/hrdem-campus-dsm.tpk.gz` (surface elevations in whole centimetres, u16, 65535 for missing), `data/overrides.json`, `docs/provenance/*.json` and the pipeline code.

## TPK1 container

`"TPK1"`, a little-endian u32 header length, a JSON header `{meta, arrays}`, then 8-byte aligned typed arrays. Multi-byte arrays may be byte-shuffled. The file is gzipped. Types: i8, u8, i16, u16, i32, u32, f32, f64. See `src/pack/format.ts`, and `src/pack/worldPack.ts` for the world layout.

`manifest.json` records the schema version, SHA-256 and sizes (compressed and decoded), origin, bounds, counts, whether terrain is synthetic, and the provenance of each source. Builds are compared by decoded hash, because gzip output can differ between zlib versions.

## Why this format

The current measurements are in the [quality report](../data/reports/osm-quality.md). When chosen, byte-shuffled TPK1 was 126,355 bytes gzipped, against 131,123 for rounded JSON and 135,195 for TPK1 without shuffling. The size gain over JSON is small (about 4%). The stronger reasons are typed arrays that need no per-number parsing in the browser, which matters more as terrain grows. Parse time was not benchmarked. To reverse: only `format.ts` and `worldPack.ts` know the layout.
