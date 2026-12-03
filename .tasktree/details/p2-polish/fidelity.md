# FEAT-215 Real-life fidelity of buildings, sculptures and grounds

Status: [I]
Updated: 2026-12-02
Tasktree path: phases/p2-polish/TASKTREE.md
Spec: SPEC.md landmark and art-direction sections

Owner: split. Named children keep their `{owner:…}` tags. **`FEAT-215.18` is Brik's** (owner request 2026-12-03): walk `assets/references/` and remodel to match. Detail: `.tasktree/details/p2-polish/reference-buildings.md`.

Progress 2026-12-02: FEAT-215.13–.17 are open. The owner wants Bronfman, Service Point, Armstrong, the SSMU building (written "smss"), and the PGSS building to look like the real buildings. An earlier recognition APPROVE does not close .13, .14, .16, or .17. Armstrong is no longer in the skip list.

FEAT-215.10–.12 [Q] (Redpath Library brick wing, Rue McTavish pavers + downtown view pose, Roddick Gates title shot). FEAT-215.7–.9 [Q] (hot-dog cart at Y_PLAZA, Lower Field goalpost removed, Roddick Gates spawn). Recognition APPROVE → inventory `[Q]`: Molson, Lower Field, Burnside, James, Schulich, McIntyre, Music/RVC, McConnell, Otto Maass, Macdonald-Harrington, Queen Victoria, Trottier, Wong, Duff, Birks, Brown, Elizabeth Wirth, The Falcon, Three Graces, Adams, James McGill, Bronfman, Purvis, Wilson, Chancellor Day, Hosmer, Thomson, Roddick Gates, Arts, Redpath Museum, Libraries, Leacock, Faculty Club, Pulp & Paper, Meredith House, Davis House, Duggan House, Rabinovitch House, Alice Graham House, Lady Meredith House, J.K.L. Ross House, McConnell Arena, Angus–McIntyre Houses, Sherbrooke 680, Maison James-Reid-Wilson, Maison Louis-Joseph-Forget, Beatty Hall, Meredith Stables, FACE / Montreal High School, 1140 Avenue des Pins, Trottier Space / Maison Adams, La Citadelle. Heroes (.2) done. Neuro already on main (Brik). Gravel GPS = Thomson already [Q], reopened by FEAT-215.17. Remaining campus boxes lack usable Commons façade refs (Hugessen, Gardner/Rexford residences, Peterson Hall, First Peoples, Linguistics) or sit outside pack (Seagram, Ludmer). Avoid swarm residence cluster. Mark `[Q]` only after APPROVE. Do not mark `[x]` while REL-001 is blocked.

## Goal

A person who knows the campus should recognize each hero building, the Phase 2 landmarks, the campus sculptures, and the open grounds from the model. Match the real massing, roofs, entrances, sculpture, and the shape of fields and lawns. This pass improves what is already built. It does not start those models over.

After the named list, keep going. The next place is whichever building or area on campus is still a generic box, a flat polygon, or missing. Do not stop when the named list is done.

The owner, 2026-12-02: the hot-dog cart belongs at the Y-intersection, where the paths split inside the gates. There is no stand on the Lower Field lawn. Remove the white goalpost in `src/render/landmarks/artsGarden.ts` (`GOALPOST`). New players, including guests, spawn at the Roddick Gates entrance on Sherbrooke, facing up the avenue (`src/ui/spawn.ts` is currently on the lawn).

The owner, later the same day: the Redpath Library should read as the real library (`src/render/landmarks/libraries.ts`, the brick wing `way/20168923`). Redpath Hall's tower is `hall.ts` and the museum is `museum.ts`; identify which is which from a labeled reference before editing. Rue McTavish should read as the pedestrian campus street: stone paving, trees, and lamps, with the gothic stone building along it and downtown beyond. The owner supplied one photograph of that view. Look the street up as well and compare the model to an openly licensed reference. Do not paste the photograph into a texture, and do not draw the logo on the distant tower. The loading-screen shot captioned Roddick Gates (`TITLE_SHOTS` in `src/ui/title.ts`) does not show the gates. Frame the colonnades in `src/render/landmarks/gates.ts`. The review pose `gates` in `src/render/poses.ts` is the right place to start.

The owner, 2026-12-02, again: Bronfman, Service Point, Armstrong, "smss", and PGSS should look like the real buildings. One at a time, in that order. "smss" is read as SSMU, the undergraduate student society, whose building is the University Centre. PGSS is Thomson House. An earlier `[Q]` on Bronfman, the libraries, or Thomson House does not close these. Do them before the next generic box.

- **FEAT-215.13 Bronfman.** Samuel Bronfman Building (Desautels), `way/20169169`, `src/render/landmarks/bronfman.ts`, pose `al`. The mesh is a pale concrete slab with vertical piers, read from one Commons photo of the garden flank. The real Sherbrooke front is stone piers, a glass band, and a canopy. Leave out the red branded gateway, any crest, and any lettering. Minor tier (2,700 triangles) unless a named raise is justified in `tools/landmark-budget.ts`.
- **FEAT-215.14 Service Point.** Not its own OSM building. McGill Service Point is the public entrance of the McLennan Library, 3415 McTavish, at the corner of Sherbrooke and McTavish (`way/19912993`, `libraries.ts`). Pose `g` looks at McLennan from the north-east and is the wrong face. Add a review pose on that corner. Leave the Redpath Library brick wing (`way/20168923`, FEAT-215.10, poses `h` and `bm`) as it is, except where the two buildings meet. Libraries stay under their own ceiling of 23,500 triangles.
- **FEAT-215.15 Armstrong.** Donald E. Armstrong Building, 3420 McTavish, `way/30176570`. Unbuilt: it is still the generic box. New landmark file, registry entry, provenance, and a review pose in `src/render/poses.ts` and `tests/review-poses.test.ts`. Minor tier, 2,700 triangles.
- **FEAT-215.16 SSMU.** The owner wrote "smss". That is the Students' Society of McGill University. Its building is the University Centre (Shatner Building), 3480 McTavish, `way/30176564`, `src/render/landmarks/universityCentre.ts`. The Medical Students' Society has no building of its own. If a later note names a different building, stop and switch. The current mesh was built with no photograph and is marked approximate. No review pose is registered for it; add one. Medium tier, 5,500 triangles. The forecourt paving called out in the recognition reviews belongs with this task.
- **FEAT-215.17 PGSS.** Post-Graduate Students' Society, Thomson House, 3650 McTavish, `way/165265063`, `src/render/landmarks/thomson.ts`, pose `aq`. The real building is the 1934 limestone mansion: a pitched roof, a porch, and chimneys. The mesh is a three-bay townhouse with a flat roof. Minor tier, 2,700 triangles.

Keep each footprint id. Record an openly licensed reference in `docs/provenance/landmark-references.json` before changing the mesh. Do not paste a photograph into a texture. No McGill logos, crests, flags, or lettering. Run `npm run landmarks:ready` before a push. A fresh reviewer compares screenshots with the references and says whether someone who knows the campus would recognize the building. Mark `[Q]` only after that approval. Write a journal line before starting so Brik's swarm does not remodel the same files.

## Already on main

`FEAT-102`: Roddick Gates, Arts, Redpath Museum, Redpath and McLennan, Leacock, Lower Field and the Y-intersection. `FEAT-201`: Burnside, Schulich Library, Macdonald Engineering, Strathcona, James Administration, Morrice Hall, McIntyre.

Percival Molson Stadium was `[-]` under OPS-001.5 and FEAT-403 because it is north of Pine and outside the current extract. On 2026-12-01 the owner asked for the stadium field. That reopens this one area only. Other expansion areas stay `[-]`. Adding it means raising the north bound to at least 45.5113, fetching stadiums in the Overpass query, refetching OSM and terrain, recording provenance, and rebuilding the pack. Do that before modelling the field.

## Rules

- One building or sculpture at a time. Pull before editing it. Read Brik's mesh before changing it. Keep both intents.
- Do not edit files for `FEAT-208`, `FEAT-209`, `FEAT-211`, `FEAT-212`, or `FEAT-213`. Brik has those in progress.
- Reference photos must be openly licensed, or taken for this project by the owner. Record source, licence, and date before use. Do not trace or paste a copyrighted photo into a texture.
- No McGill logos, crests, or flags.
- A fresh reviewer compares screenshots with the reference photos and says whether the place is recognizable. Mark `[Q]` only after that. Do not mark `[x]` while `REL-001` is blocked.
- "Almost 1:1" is the goal. A reviewer rejection stays open. Do not call a model finished because the mesh exists.

## Done when

Each item has a reference record, an updated reachable model, and a reviewer note that the screenshot matches the reference in massing and the features a visitor uses to recognize it.

## Verification

Not started.
