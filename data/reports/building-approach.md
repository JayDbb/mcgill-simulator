# DATA-001.7 building approach #decision

2026-12-01. **Status: approved by an independent reviewer, 2026-12-01** (wording narrowed afterwards as the reviewer suggested; DATA-001.2 remains open). The task's detail file is left for whoever owns `.tasktree/` to update.

## Options

| Option | What it means |
|---|---|
| A. Extrude OSM footprints | Flat-topped prisms from OSM outlines, heights from the priority chain in [building-heights.md](building-heights.md) |
| B. Convert city LOD2 | Replace footprints with the city's roof and wall shapes |
| C. Hybrid | A everywhere, with LOD2 or other geometry for chosen buildings |

## Choice

**A now: keep OSM extrusion as the only building geometry in the pack. Import no LOD2.** This sets the data pipeline's default. It does not change OPS-001.10 (hero landmarks: hybrid, procedural first), whose per-landmark choice stays with `FEAT-102`, and it does not lift the `OPS-900.6` pause.

## Reasons

1. **It is what exists and passes checks.** 750 footprints, 727 with a surface-based height estimate (unverified against any survey).
2. **On the three samples, LOD2 objects do not map one to one onto buildings** ([lod2-check.md](lod2-check.md)). In 2016 one object holds Arts, Leacock, the Redpath Museum and neighbours; in 2020 objects split and share buildings. Swapping per building needs cutting or matching work not yet designed.
3. **LOD2 still has gaps** on the McGill grounds (2020: 103 of 125 footprints at least 80% covered), so footprints are needed anyway.
4. **Dates.** LOD2 is from 2016 or 2020; the shipped terrain and heights are from late 2023, and OSM is current to the extract ([campus-changes.md](campus-changes.md)).
5. **Datum and accuracy.** LOD2 is CGVD28 against CGVD2013 terrain, so import needs a conversion with its own licence record. The GML names no coordinate system. Walls are extrapolated.
6. **Licences.** The textures are not to be used. Whether CC BY data may be merged into our ODbL-derived database was not settled (DOC-001.1); LOD2 would have to stay in separate files.
7. **Rights.** The project owner has since allowed landmark modelling (`OPS-900.6`). That is not permission from McGill; its guidance on AI-made representations remains a rights question.
8. **Not evidence against LOD2:** its roof heights on three samples broadly agreed with the surface model. It remains a candidate for better roof shapes. It has not been rendered, and its size and draw cost in the app are unmeasured.

## Consequences

- Roofs stay flat; gates, porticos and arches are not represented. Known gap, not an accuracy claim.
- Non-solid overrides such as Roddick Gates stay necessary (no LOD2 covers it either).

## To reverse (move to C)

Only after a person clears `OPS-900.6`, and for chosen buildings: add LOD2 as a separate, attributed asset outside the OSM-derived pack; no textures; record the datum conversion and its licence; keep footprint collision or give the new mesh its own; compare in the running game at the fixed poses; measure pack size and draw cost. Removing the asset restores A.

## When to look again

If flat roofs fail a visual or recognition review, or if a newer city model is published.
