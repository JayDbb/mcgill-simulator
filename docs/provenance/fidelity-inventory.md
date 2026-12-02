# FEAT-215.1 Fidelity inventory

Updated: 2026-12-02. Openly licensed references live in `docs/provenance/landmark-references.json` (Commons; not stored as textures).

## Already hand-built (improve, do not restart)

| Place | Mesh | Refs in landmark-references.json | Notes |
|---|---|---|---|
| Roddick Gates | `src/render/landmarks/gates.ts` | 3 | [Q] recognition APPROVE (FEAT-215) |
| Arts Building | `src/render/landmarks/arts.ts` | 5 | [Q] recognition APPROVE (FEAT-215) |
| Redpath Museum | `src/render/landmarks/museum.ts` | 2 | [Q] recognition APPROVE (FEAT-215) |
| Libraries | `src/render/landmarks/libraries.ts` | 2 | [Q] recognition APPROVE (FEAT-215; McLennan pose `g`) |
| Leacock | `src/render/landmarks/leacock.ts` | 2 | [Q] recognition APPROVE (FEAT-215) |
| Burnside | `src/render/landmarks/burnside.ts` | 1 | [Q] recognition APPROVE (FEAT-215) |
| Schulich | `src/render/landmarks/schulich.ts` | 1 | [Q] recognition APPROVE (FEAT-215) |
| Macdonald Engineering | `src/render/landmarks/macdonald.ts` | 2 | Phase 2 |
| Strathcona | `src/render/landmarks/strathcona.ts` | 1 | One doorway photo |
| James Administration | `src/render/landmarks/james.ts` | 1 | [Q] recognition APPROVE (FEAT-215) |
| Morrice Hall | `src/render/landmarks/morrice.ts` | 1 | Phase 2 |
| McIntyre | `src/render/landmarks/mcintyre.ts` | 1 | [Q] recognition APPROVE (FEAT-215) |

## Open grounds

| Place | How it exists today | Next step |
|---|---|---|
| Lower Field | `src/render/landmarks/lowerField.ts` + OSM green `way/19912775` | [Q] recognition APPROVE |
| Percival Molson Stadium field | `src/render/landmarks/molson.ts` (pitch `way/166433461`, bowl `way/165265805`) | [Q] recognition APPROVE (FEAT-201.8 / FEAT-215.5) |

## Sculptures / monuments

Dedicated Overpass pull 2026-12-02 (not in the campus building extract). Candidates on campus:

| Place | OSM | Notes |
|---|---|---|
| Queen Victoria | way/143873202 → `src/render/landmarks/victoria.ts` | [Q] recognition APPROVE (FEAT-215) |
| Give Peace a Chance | node/4515421356 | Artwork |
| Monument à Simon McTavish | node/6022681412 | Monument |
| The Falcon | node/11837836601 → `src/render/landmarks/falcon.ts` | [Q] recognition APPROVE (FEAT-215) |
| Three Graces / Friendship Fountain | Commons GPS → `src/render/landmarks/threeGraces.ts` | [Q] recognition APPROVE (FEAT-215) |
| James McGill statue | Commons GPS → `src/render/landmarks/jamesMcGill.ts` | [Q] recognition APPROVE (FEAT-215) |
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
| Strathcona Music Building | `src/render/landmarks/strathconaMusic.ts` | [Q] recognition APPROVE (Sherbrooke portico) |
| M. H. Wong Building | `src/render/landmarks/wong.ts` | [Q] recognition APPROVE (FEAT-215) |
| McConnell Engineering | `src/render/landmarks/mcconnell.ts` | [Q] recognition APPROVE |
| Duff Medical Building | `src/render/landmarks/duff.ts` | [Q] recognition APPROVE (FEAT-215) |
| Lorne M. Trottier Building | `src/render/landmarks/trottier.ts` | [Q] recognition APPROVE |
| Otto Maass Chemistry | `src/render/landmarks/ottoMaass.ts` | [Q] recognition APPROVE |
| Macdonald-Harrington | `src/render/landmarks/harrington.ts` | [Q] recognition APPROVE |
| Birks Building | `src/render/landmarks/birks.ts` | [Q] recognition APPROVE (FEAT-215) |
| Tennis courts (2 x 2) | `src/render/landmarks/tennisCourts.ts` | FEAT-221; OSM-placed, orientation is our reading; not blind-reviewed |
| Brown Student Services | `src/render/landmarks/brown.ts` | [Q] recognition APPROVE (FEAT-215) |
| Elizabeth Wirth Music | `src/render/landmarks/wirth.ts` | [Q] recognition APPROVE (FEAT-215) |
| Frank Dawson Adams | `src/render/landmarks/adams.ts` | [Q] recognition APPROVE (FEAT-215) |
| McGill Sports Complex / Currie Gym | `src/render/landmarks/currie.ts` | Already on main (way/28994383); do not duplicate |
| Bronfman / Desautels | `src/render/landmarks/bronfman.ts` | [Q] recognition APPROVE (FEAT-215) |
| Purvis Hall | `src/render/landmarks/purvis.ts` | [Q] recognition APPROVE (FEAT-215) |
| Wilson Hall | `src/render/landmarks/wilson.ts` | [Q] recognition APPROVE (FEAT-215) |
| Chancellor Day Hall | `src/render/landmarks/chancellorDay.ts` | [Q] recognition APPROVE (FEAT-215) |
| Hosmer House | `src/render/landmarks/hosmer.ts` | [Q] recognition APPROVE (FEAT-215) |
| Thomson House | `src/render/landmarks/thomson.ts` | [Q] recognition APPROVE (FEAT-215) |
| Faculty Club (Baumgarten) | `src/render/landmarks/facultyClub.ts` | [Q] recognition APPROVE (FEAT-215) |
| Pulp & Paper Research Centre | `src/render/landmarks/pulpPaper.ts` | [Q] recognition APPROVE (FEAT-215; arched ground floor) |
| Charles Meredith House | `src/render/landmarks/meredith.ts` | [Q] recognition APPROVE (FEAT-215) |
| Davis House | `src/render/landmarks/davis.ts` | [Q] recognition APPROVE (FEAT-215) |
| Duggan House | `src/render/landmarks/duggan.ts` | [Q] recognition APPROVE (FEAT-215) |
| Rabinovitch House | `src/render/landmarks/rabinovitch.ts` | [Q] recognition APPROVE (FEAT-215; bowed bay) |
| Alice Graham House | `src/render/landmarks/aliceGraham.ts` | [Q] recognition APPROVE (FEAT-215; copper attic + bay) |
| Lady Meredith House | `src/render/landmarks/ladyMeredith.ts` | [Q] recognition APPROVE (FEAT-215; red brick bay + slate) |
| J.K.L. Ross House | `src/render/landmarks/jklRoss.ts` | [Q] recognition APPROVE (FEAT-215; Beaux-Arts portal) |
| McConnell Arena | `src/render/landmarks/mcconnellArena.ts` | [Q] recognition APPROVE (FEAT-215; copper vault) |
| Angus–McIntyre Houses | `src/render/landmarks/angusMcIntyre.ts` | [Q] recognition APPROVE (FEAT-215; brownstone bay + green cone) |
| Sherbrooke 680 | `src/render/landmarks/sherbrooke680.ts` | [Q] recognition APPROVE (FEAT-215; glass curtain + bronze bands) |
| Maison James-Reid-Wilson | `src/render/landmarks/reidWilson.ts` | [Q] recognition APPROVE (FEAT-215; pink mansard + dormers) |
| Maison Louis-Joseph-Forget | `src/render/landmarks/forget.ts` | [Q] recognition APPROVE (FEAT-215; slate mansard + three dormers) |
| Beatty Hall | `src/render/landmarks/beatty.ts` | [Q] recognition APPROVE (FEAT-215; columned porch + arched piano nobile) |
| Meredith Stables / annex | `src/render/landmarks/meredithStables.ts` | [Q] recognition APPROVE (FEAT-215; mansard dormers + gable arch) |
| FACE / Montreal High School | `src/render/landmarks/faceSchool.ts` | [Q] recognition APPROVE (FEAT-215; colonnade + pediment + arches) |
| 1140 Avenue des Pins | `src/render/landmarks/pine1140.ts` | [Q] recognition APPROVE (FEAT-215; oriel bay + arch + chimney) |
| Trottier Space / Maison Adams | `src/render/landmarks/trottierSpace.ts` | [Q] recognition APPROVE (FEAT-215; greystone mansard + bay) |
| Residence La Citadelle | `src/render/landmarks/citadelle.ts` | [Q] recognition APPROVE (FEAT-215; white pier-grid tower) |

Any other campus building not in the landmark registry remains an extruded OSM footprint (`facades` layer). Seagram/Martlet (1430 Peel) is outside pack bounds; Harrisson Commons GPS overlaps Angus; Ludmer missing from pack. Avoid swarm residence cluster.

## Rules (from fidelity.md)

- One place at a time; read the mesh on main before editing.
- Record source, licence, date before use. Do not paste copyrighted photos into textures.
- No McGill logos, crests, or flags.
- Mark `[Q]` only after a fresh reviewer says a visitor would recognize it. Do not mark `[x]` while REL-001 is blocked.
