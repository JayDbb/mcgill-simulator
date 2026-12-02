# FEAT-215.1 Fidelity inventory

Updated: 2026-12-01. Openly licensed references live in `docs/provenance/landmark-references.json` (Commons; not stored as textures).

## Already hand-built (improve, do not restart)

| Place | Mesh | Refs in landmark-references.json | Notes |
|---|---|---|---|
| Roddick Gates | `src/render/landmarks/gates.ts` | 3 | Hero; keep both intents |
| Arts Building | `src/render/landmarks/arts.ts` | 5 | Hero |
| Redpath Museum | `src/render/landmarks/museum.ts` | 2 | Hero |
| Libraries | `src/render/landmarks/libraries.ts` | 2 | Hero; weak in blind naming |
| Leacock | `src/render/landmarks/leacock.ts` | 2 | Hero |
| Burnside | `src/render/landmarks/burnside.ts` | 1 | Deeper fins, recess bays, lobby colonnade; awaiting recognition reviewer |
| Schulich | `src/render/landmarks/schulich.ts` | 1 | Phase 2 |
| Macdonald Engineering | `src/render/landmarks/macdonald.ts` | 2 | Phase 2 |
| Strathcona | `src/render/landmarks/strathcona.ts` | 1 | One doorway photo |
| James Administration | `src/render/landmarks/james.ts` | 1 | Projecting porch, planters, rusticated base; awaiting recognition reviewer |
| Morrice Hall | `src/render/landmarks/morrice.ts` | 1 | Phase 2 |
| McIntyre | `src/render/landmarks/mcintyre.ts` | 1 | One face repeated |

## Open grounds

| Place | How it exists today | Next step |
|---|---|---|
| Lower Field | `src/render/landmarks/lowerField.ts` + OSM green `way/19912775` | Curb, hedge, worn patches; awaiting recognition reviewer |
| Percival Molson Stadium field | `src/render/landmarks/molson.ts` (pitch `way/166433461`, bowl `way/165265805`) | Refs recorded; awaiting recognition reviewer |

## Sculptures / monuments

Campus Overpass extract has no `tourism=artwork` / `historic=memorial` ways (query is buildings, highways, parks, pitches, gardens, stadiums, grass). Next: a dedicated props/sculpture Overpass pull, then one Commons-referenced mesh at a time.

## Still generic boxes (pack footprints only)

| Place | Mesh | Notes |
|---|---|---|
| Strathcona Music Building | `src/render/landmarks/strathconaMusic.ts` | Portico, gable, bays; awaiting recognition reviewer |
| M. H. Wong Building | `src/render/landmarks/wong.ts` | Horizontal bands, canopy, cantilever; awaiting recognition reviewer |
| McConnell Engineering | `src/render/landmarks/mcconnell.ts` | Vertical pale strips / dark window bays; awaiting recognition reviewer |

Any other campus building not in the landmark registry remains an extruded OSM footprint (`facades` layer). Next largest near paths: Stewart Biology, Ferrier, Faculty of Education.

## Rules (from fidelity.md)

- One place at a time; read the mesh on main before editing.
- Record source, licence, date before use. Do not paste copyrighted photos into textures.
- No McGill logos, crests, or flags.
- Mark `[Q]` only after a fresh reviewer says a visitor would recognize it. Do not mark `[x]` while REL-001 is blocked.
