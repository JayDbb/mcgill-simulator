# FEAT-215.1 Fidelity inventory

Updated: 2026-12-02. Openly licensed references live in `docs/provenance/landmark-references.json` (Commons; not stored as textures).

## Already hand-built (improve, do not restart)

| Place | Mesh | Refs in landmark-references.json | Notes |
|---|---|---|---|
| Roddick Gates | `src/render/landmarks/gates.ts` | 3 | Hero; keep both intents |
| Arts Building | `src/render/landmarks/arts.ts` | 5 | Hero |
| Redpath Museum | `src/render/landmarks/museum.ts` | 2 | Hero |
| Libraries | `src/render/landmarks/libraries.ts` | 2 | Hero; weak in blind naming |
| Leacock | `src/render/landmarks/leacock.ts` | 2 | Hero |
| Burnside | `src/render/landmarks/burnside.ts` | 1 | [Q] recognition APPROVE (FEAT-215) |
| Schulich | `src/render/landmarks/schulich.ts` | 1 | Grey-stone arched porch + steeper roof; re-review |
| Macdonald Engineering | `src/render/landmarks/macdonald.ts` | 2 | Phase 2 |
| Strathcona | `src/render/landmarks/strathcona.ts` | 1 | One doorway photo |
| James Administration | `src/render/landmarks/james.ts` | 1 | [Q] recognition APPROVE (FEAT-215) |
| Morrice Hall | `src/render/landmarks/morrice.ts` | 1 | Phase 2 |
| McIntyre | `src/render/landmarks/mcintyre.ts` | 1 | Deeper piers + canopied glass base; re-review |

## Open grounds

| Place | How it exists today | Next step |
|---|---|---|
| Lower Field | `src/render/landmarks/lowerField.ts` + OSM green `way/19912775` | [Q] recognition APPROVE |
| Percival Molson Stadium field | `src/render/landmarks/molson.ts` (pitch `way/166433461`, bowl `way/165265805`) | [Q] recognition APPROVE (FEAT-201.8 / FEAT-215.5) |

## Sculptures / monuments

Dedicated Overpass pull 2026-12-02 (not in the campus building extract). Candidates on campus:

| Place | OSM | Notes |
|---|---|---|
| Queen Victoria | way/143873202 → `src/render/landmarks/victoria.ts` | Compact bronze; Music portico moved off statue; re-review |
| Give Peace a Chance | node/4515421356 | Artwork |
| Monument à Simon McTavish | node/6022681412 | Monument |
| The Falcon | node/11837836601 | Statue |
| Square Forms and Circles | node/11837836602 | Sculpture |
| Exaltation | node/11837836603 | Sculpture |
| Polypède | node/11837836616 | Sculpture |
| The Keys to Knowledge | node/11845041043 | Sculpture |
| Inukshuk | node/11879619181 | Sculpture |
| La Foule illuminée | way/1136299858 | Large downtown sculpture (edge of bounds) |

Add one at a time with a Commons (or owner) reference before modelling. No crests or McGill logos on pedestals.

## Still generic / in fidelity pass

| Place | Mesh | Notes |
|---|---|---|
| Strathcona Music Building | `src/render/landmarks/strathconaMusic.ts` | Portico on true Sherbrooke south face; re-review |
| M. H. Wong Building | `src/render/landmarks/wong.ts` | L-corner plaza canopy; re-review |
| McConnell Engineering | `src/render/landmarks/mcconnell.ts` | Vertical pale strips / dark window bays |
| Duff Medical Building | `src/render/landmarks/duff.ts` | Copper roof, crow-steps, turret; re-review |
| Lorne M. Trottier Building | `src/render/landmarks/trottier.ts` | Stone panels, canopy, vertical glass; Commons refs recorded |
| Otto Maass Chemistry | `src/render/landmarks/ottoMaass.ts` | Ribbon windows + Sherbrooke canopy; awaiting recognition reviewer |
| Macdonald-Harrington | `src/render/landmarks/harrington.ts` | Pediment doorway, round-headed windows; awaiting recognition reviewer |
| Birks Building | `src/render/landmarks/birks.ts` | Chapel windows + porch; awaiting recognition reviewer |

Any other campus building not in the landmark registry remains an extruded OSM footprint (`facades` layer). Commons-backed next: Brown Building / Otto Maass siblings already done. No Commons yet for Stewart Biology / Ferrier.

## Rules (from fidelity.md)

- One place at a time; read the mesh on main before editing.
- Record source, licence, date before use. Do not paste copyrighted photos into textures.
- No McGill logos, crests, or flags.
- Mark `[Q]` only after a fresh reviewer says a visitor would recognize it. Do not mark `[x]` while REL-001 is blocked.
