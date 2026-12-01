# DATA-002.6 assessment and recommendations

Written by hand, 2026-12-01, from [terrain-features.md](terrain-features.md). An independent review rejected the first version (affected figures "on the grounds" counted whole ways; terraces not addressed); the next version fixed the first and stated that terraces were open. The fence, terrace and surface-model parts were added later on 2026-12-01 and **await independent review**. Nothing was checked on site, in photos or in the running game; statements about the game come from reading `src/world/terrain.ts`, `src/world/collision.ts`, `src/player/controller.ts` and `src/render/layers/ground/walls.ts`.

## Findings

**Escarpment (broad slope).** Open ground inside the OSM McGill outline runs from 35.9 to 106.5 m as modelled. 46.6% of samples are steeper than 8% and 17.5% steeper than 20%. The 4 m grid carries this broad shape well: median error 0.02 m, 95th percentile 0.28 m.

**Local loss in the grid.** On those grounds 2.5% of open samples are off by at least 0.45 m and 0.57% by at least 1 m (worst 3.6 m). A 2 m grid would give 0.44% and 0.04%, with about four times the terrain nodes (275,598 against 69,300). Its download size, draw cost and decode time were not measured.

**Walkways.** Counting only samples inside the outline, 17 ways on the grounds (10 paths, 5 roads, 2 stair ways) have a stretch of at least 2 m where the grid is 0.45 m or more from the model; the whole box has 45. The list with positions is in the report. Largest on the grounds: a road at 2.7 m (`way/1378969710`), a road at 2.5 m (`way/143792933`), a path at 2.2 m (`way/1379110073`), stairs at 1.8 m (`way/1186873243`) and two paths with 20 m affected each (`way/1218387318`, `way/1245916521`). 19 bridge or non-zero-layer ways in the box were not assessed, and stretches within 1.5 m of buildings were skipped, so these counts are a floor.

**Stairs.** 86 mapped stair ways touch the grounds. Neither a 1 m raster nor the 4 m grid can hold risers, and mapped ways add no stair geometry to collision, which uses the underlying slope (hand-built landmark stairs are separate solids and were not assessed). Several short flights lose much of their rise in the grid (for example `way/1379110074`: 3.2 m in the model, 1.6 m in the grid). Longer flights mostly keep their total rise (`way/23921154`: 9.4 against 10.1 m). Rise is only as good as the model: bare-earth processing may have removed or reshaped stair structures, and some flights show almost no rise despite a mapped `step_count`.

**Terraces: candidates only.** No feature in either OSM extract is tagged as a terrace. A terrain-only test (level patch of at least 100 m2 with at least 10 one-metre sides falling 1 m or more within 4 m; rules fixed before its first run) finds 7 candidates on the grounds, 3,372 m2 in all. None has enough rising sides to count as a level step in a slope. Three have 87 to 100% of their falling sides within 3 m of a mapped wall (the largest, 1,214 m2 at 45.50403, -73.57699, all of them), which fits a built level held by a wall; the other four have no mapped wall at their falling sides. Worst 4 m grid error over each patch and its edges is 0.7 to 2.0 m. **None is confirmed as a terrace**: sports surfaces, parking, road or landing flats and artefacts would also pass. The count is not a count of campus terraces: sloping, smaller, roof or deck terraces and anything against a building are missed, and other thresholds were not tried.

**Walls.** The extract has 73 mapped walls and retaining walls (and any cliff or embankment) on the grounds with a measurable section; 43 reach a 1 m end-to-end difference over 6 m (this includes general slope). In 17, the model has a change of at least 0.45 m within 1 m that the grid spreads below that. The largest is `way/143856746` (124 m long; up to 12.8 m across a 6 m section; worst grid error 4.3 m). Of 40 wall-like clusters in the model, only 8 are within 3 m of a mapped barrier: the others may be unmapped walls or banks, or something else. 36 of the walls carry an OSM `height=0.5` tag; it was not compared with the model or checked.

**Fences.** The box has 59 mapped fences and no guard rails; 36 are on or touch the grounds (1,186 m of whole-way length), and 27 have a measurable cross section. 13 of those reach a 1 m end-to-end difference over 6 m, and 12 have a model change of at least 0.45 m within 1 m nearby, which the 4 m grid reduces below that for 4. These are changes in the ground beside the line (a fence may run along a wall or bank), not fence heights: no fence on the grounds has a height tag. In plan, only 1 fence-walkway pair and 3 wall-walkway pairs (1 path, 2 stairs) cross on the grounds. The extract has no gate nodes, so whether these are openings is unknown.

**Surface model.** It was used for context only: on 15 of 80 stair ways with open samples, and on parts of the terrace candidates (4 to 26%), the surface is 2 m or more above the terrain (canopy or a structure).

**What cannot be assessed from these inputs:**

- Wall and fence heights, tops, thickness or material. A 1 m raster cannot hold a vertical face, and a thin fence is not something it can be relied on to resolve; this was not tested.
- Individual risers, treads, landings or handrails, and the stair surface under canopy or cover.
- Whether any candidate is a terrace, or whether a mapped wall or fence exists, is complete or has gates.
- Terraces on roofs or decks, and anything within the building buffers.
- Bridges, tunnels and other layered walkways.
- Changes after the late-2023 survey (see [campus-changes.md](campus-changes.md)).
- Accuracy against the real ground (`DATA-002.2` is blocked).

**Effect in the game (from code, not tested by playing; rewritten because the code changed after the first version).** Collision uses building prisms, hand-built landmark solids and the terrain grid. No OSM wall or fence was found in it. `src/world/collision.ts` now has a 45-degree slope limit (`MAX_WALKABLE_SLOPE`), which `src/player/controller.ts` applies to walking down as well as up and in the air; ground within 4 m of a mapped road or 2 m of a mapped path or stair is exempt. So a drop is blocked only where the 4 m grid itself is steeper than 45 degrees and away from mapped ways. Steps that the grid spreads below that stay walkable, and no fence blocks anything by itself. `src/render/layers/ground/walls.ts` draws stone faces on steep terrain patches; they are not the mapped walls. Real routes that depend on stairs or gates are not enforced.

## Recommended actions

In order of value for effort. None is done here.

1. **Do not claim walkability or step-free access** from this terrain. Any accessible-route feature needs separately verified data.
2. **Keep the 4 m grid as the base.** Its typical error is small, and the large errors are narrow and local.
3. **Add mapped walls as their own geometry** (drawn and collided) from the OSM `retaining_wall` and `wall` lines, taking top and bottom heights from the 1 m model a few metres to each side. Start with walls that have a measured step on the walkway network. Leave openings where ways pass through, and check every one in the running game.
4. **Give mapped stairs their own ramp or stair surface** between end heights, with treads from `step_count` where present, flattening or cutting the terrain beneath. Start with the two affected stair ways on the grounds and flights next to listed walls.
5. **Where 3 and 4 are not enough, refine locally** (a 1 or 2 m patch or constrained triangles along wall lines) rather than halving the cell size everywhere. Measure pack size and frame cost before choosing a global 2 m grid.
6. **Revisit the slope limit and the way exemption** once walls and stairs exist, checking in the running game that real routes stay open and mapped walls cannot be crossed. This touches the player lane's code.
7. **Get ground truth** for the worst places (the listed walkways and `way/143856746`) from our own photos or a visit, recorded as the rights notes require, before treating any height or wall as correct.
8. **Handle bridges and layers** separately; the bare-earth model is the wrong surface for them.

A denser point cloud ([lidar-check.md](lidar-check.md)) could help measure wall tops and bottoms; that has not been tried.
