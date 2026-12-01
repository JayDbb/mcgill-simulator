# OPS-001 Product and team decisions

Status: [ ]
Updated: 2026-12-01
Tasktree path: phases/decisions/TASKTREE.md
Spec: SPEC.md §3, §18

## Goal

Fix the facts that change scope and schedule.

## Done When

Each decision records date, deciding agent, reviewer, reason and how to reverse it.
Team size and dates are in OPS-900 and are not needed to proceed.

## Notes

Decided 2026-12-01 by a documentation worker agent in Brik's lane. **Reviewer: pending.** A fresh subagent must approve each decision before its task is marked done.

"In the repo" describes commit 529ae1f. Geography comes from `data/raw/osm-campus.json.gz` (OSM data as of 2026-12-01T03:18:58Z) unless stated. "North of Pine" means the Montreal-north (uphill) side of Avenue des Pins. On a true-north map that is roughly north-west, because the streets are rotated.

### OPS-001.2 Audience

- **Options:** private prototype; course project; public release.
- **Choice:** private development prototype. No deploy, promotion or public launch. A course project is not assumed: no course is mentioned in the files read for this decision.
- **In the repo:** working name and unofficial disclaimer are in place. `vercel.json` and `public/_headers` exist; the lane log says nothing was deployed. `AGENT.md` reads CI without authentication, which suggests the GitHub repository is publicly readable. This was not checked. If it is, the source, OSM data and working name are already visible, "private" then covers only the running game, and the DOC-001.1 obligations apply to the repo now.
- **Reason:** VISION's "open a link" is the long-term aim, but a launch cannot be taken back. The name (SEC-001.1) and McGill's guidance on AI-made representations (SEC-001.5) are not cleared.
- **Reverse:** after SEC-001.2/.3 and the DOC-001 follow-ups are settled, record a new decision. The release itself stays in OPS-900.

### OPS-001.3 Interiors

- **Options:** exterior only; selected interiors.
- **Choice:** exterior only for all planned phases. Outdoor arches, passages and stairs are exterior and stay in scope.
- **In the repo:** no interiors. Buildings are solid blocks without entrances. The pipeline excludes indoor and tunnel ways and underground buildings.
- **Reason:** VISION is about walking the campus. Interiors need data and reference material the project does not have.
- **Reverse:** add one interior as a separately loaded scene with its own provenance record, after a rights check.

### OPS-001.4 Macdonald Campus

- **Options:** separate world now; later; permanently out of scope.
- **Choice:** later. Nothing before Phase 4, where FEAT-403.2 decides. If built, it is a separate world and pack, not an extension of the downtown frame.
- **In the repo:** no data. The extract covers only latitude 45.5005 to 45.5095, longitude -73.585 to -73.571.
- **Reason:** VISION's order of work starts with a campus worth exploring alone. Waiting costs nothing and keeps every option open.
- **Reverse:** take up FEAT-403.2 earlier by a new decision, or mark it `[-]`.

### OPS-001.5 McIntyre and Molson

- **Options:** widen the MVP boundary for both; defer both; treat each by its mapped location.
- **The task's premise is only half right.** Method: side and distance from a building point to the nearest segment of the road ways named "Avenue des Pins Ouest" in the extract. Roddick Gates and the Arts Building were used to identify the downtown side.
  - McIntyre Medical Building, `way/1434436103`, outline vertex average about 45.50302, -73.58238: about 63 m from Pine on the **same side as Roddick Gates**, between Avenue du Docteur-Penfield and Pine. It is **not** north of Pine.
  - Percival Molson Stadium, `way/165265805` (`leisure=stadium`): **north of Pine**; its bounding-box centre is about 137 m beyond Pine. It is **not in the committed extract** (the query does not fetch `leisure=stadium`). Its latitude span, 45.50927 to 45.51120, extends past the campus north limit of 45.5095. Source: a live Overpass query on 2026-12-01 (OSM data as of 2026-12-01T05:22:32Z); the result is not committed.
- **Choice:** keep Pine as the MVP northern edge. Draw the western edge to include McIntyre. McIntyre stays a Phase 2 landmark (FEAT-201.7), not one of the five MVP heroes unless FEAT-102 chooses it. Defer Molson Stadium to Phase 4 expansion (FEAT-403.1); Phase 2's priority landmarks do not require it.
- **In the repo:** McIntyre's footprint is in the extract and inside the bounds. Walkability from Lower Field to McIntyre is unverified.
- **Reason:** McIntyre needs no boundary, bounds or query change. Molson needs a wider query, wider bounds and a new terrain window. SPEC already allowed deferring it.
- **Reverse:** raise the north bound above the stadium (at least 45.5113), add stadiums to the Overpass query, refetch OSM and terrain, update provenance, rebuild the pack and move the landmark to Phase 2.
- **For the tasktree owner:** after review, remove "pending boundary decision" from FEAT-201.7 and mark FEAT-201.8 `[-]` (deferred to FEAT-403.1).

### OPS-001.6 Swimming and water entry

- **Options:** assign a phase; drop.
- **Choice:** drop swimming and water entry. Water, where modelled, is scenery (FEAT-204.2) that players and bikes cannot enter.
- **In the repo:** no water is modelled. `waterAt` returns `null` and the extract query fetches no water features. Campus Dash code rejects checkpoints in water; bike code cuts drive in water. The walking controller was not checked for water blocking.
- **Reason:** no phase in SPEC §15 delivers swimming, VISION does not ask for it, and Campus Dash should not encourage entering restricted water.
- **Reverse:** `waterAt` and `WaterBody` stay; add a swim mode and assign it a phase by a new decision. Whoever models water must also block entry until then.

### OPS-001.7 Snow

- **Options:** cosmetic only; affects movement and paths.
- **Choice:** cosmetic only. Snow changes no collision, speed, friction, jump, route, map or teleport result. Footprints are allowed. Snowbanks and cleared paths are visuals and never block a route. We do not model or claim real winter closures.
- **In the repo:** the HUD offers a "Snow" weather preset and snow colours exist in `src/render/tokens.ts`. Winter ground and snowfall (ART-104) are not built.
- **Reason:** VISION wants winter to matter and places to be where people expect them. The project has no source for winter path conditions, and one movement model is simpler to test.
- **Reverse:** add a surface or closure layer that the controller reads, with a data source and tests.

### OPS-001.8 Mobile

- **Options:** full parity; light exploration; desktop only.
- **Choice:** light exploration. After the desktop MVP, FEAT-206 gives walking (stick, drag look, pinch zoom, jump, plus the bike button already listed in FEAT-206.1), minimap, full map with teleport and essential settings on Low, targeting 30 fps. No parity promise for Fun Mode, tag or other later features.
- **In the repo:** no on-screen touch movement controls. There is some `touch-action` CSS and a drag-look fallback, and the lane log records a mobile-size visual review for UX-101.1. No phone has been tested (OPS-900.1).
- **Reason:** VISION says open a link and start walking, so phones should be able to walk. Parity multiplies testing for a few maintainers.
- **Reverse:** add parity items to the tasktree with device tests, or mark FEAT-206 `[-]`.

### OPS-001.9 World extent

- **Options:** campus only; a larger real-data context; campus plus a stylized backdrop.
- **Choice:** the walkable, data-backed world stays the current campus bounds (about 1.1 km by 1.0 km, `docs/coordinates.md`). Beyond it, only a low-detail, non-collidable, original backdrop of Mount Royal and a downtown silhouette. No new outer dataset. Real data used for the backdrop needs a provenance record first.
- **In the repo:** terrain and buildings stop at the bounds. A "mountain" review pose exists. There is no outer terrain pack. `docs/art-direction.md` pillar 4 and ART-103.5 ask for this backdrop.
- **Reason:** skyline shots at little pack or draw cost (not measured).
- **Reverse:** delete the backdrop layer, or add outer terrain and buildings from licensed sources with new budgets. The backdrop is art, not an accuracy claim.

### OPS-001.10 Hero landmark art

- **Options:** glTF models; procedural code; hybrid.
- **Choice:** hybrid, procedural first. Background buildings use generic extrusion. Each hero starts as a hand-parameterized module in code. A glTF or imported shape is allowed per landmark when it is original or openly licensed, has a provenance record, fits the budgets and is stored apart from OSM-derived data (see DOC-001.1). Collision stays separate from visual meshes. FEAT-102 chooses hand-built or import per landmark before work starts.
- **In the repo:** gray-box extrusions only; no hero or glTF models. Montreal LOD2 2020 tile VM12 was inspected, not imported.
- **Reason:** SPEC recommends a hybrid. Code is diffable, small and needs no modelling tool.
- **Open rights risk:** McGill's visual identity guide says not to use AI tools to create representations of its buildings or landmarks without authorization (SEC-001.5). Whether it reaches this project, including AI-written geometry code, is unclear. This decision does not settle that. A human must settle it before any public release.
- **Reverse:** replace a landmark's module with a model file behind the same placement and collision interface.

### OPS-001.11 Fun Mode phase

- **Options:** Phase 3 (SPEC §5.4 before this change); Phase 4 (SPEC §15 and §20).
- **Choice:** Phase 4. Phase 3 leaderboard and tag are Regular only; Fun boards and Fun tag come in Phase 4 (FEAT-402). Campus Dash in Phase 2 tags results with a mode but ships Regular only.
- **In the repo:** the tasktree already puts Fun Mode in Phase 4. Double jump (FEAT-401.4) was built ahead of its gate, is `[Q]` and is off by default in the controller.
- **Reason:** two SPEC sections and the tasktree agree, and normal physics gets tested first.
- **Reverse:** move FEAT-401 and FEAT-402 to an earlier phase and edit SPEC §5.4, §5.5, §5.6, §15 and §20.

### Later decision: McGill flag

2026-12-01, owner: one McGill flag is allowed on the Arts Building's flagpole, no other logos or crests. See `mcgill-flag.md`.

## Verification

Written; awaiting independent review. No app checks were run because no code changed. The OPS-001.5 distances come from a one-off script (point-to-segment distance on a local equirectangular projection, not committed). They are approximate, not survey measurements.
