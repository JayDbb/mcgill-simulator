# DATA-002.6 assessment and recommendations

Written by hand, 2026-12-01, from [terrain-features.md](terrain-features.md). An independent review rejected the first version (affected figures "on the grounds" counted whole ways; terraces not addressed); this version fixes both. Nothing was checked on site, in photos or in the running game; statements about the game come from reading `src/world/terrain.ts`, `src/world/collision.ts` and `src/player/controller.ts`.

## Findings

**Escarpment (broad slope).** Open ground inside the OSM McGill outline runs from 35.9 to 106.5 m as modelled. 46.6% of samples are steeper than 8% and 17.5% steeper than 20%. The 4 m grid carries this broad shape well: median error 0.02 m, 95th percentile 0.28 m.

**Local loss in the grid.** On those grounds 2.5% of open samples are off by at least 0.45 m and 0.57% by at least 1 m (worst 3.6 m). A 2 m grid would give 0.44% and 0.04%, with about four times the terrain nodes (275,598 against 69,300). Its download size, draw cost and decode time were not measured.

**Walkways.** Counting only samples inside the outline, 17 ways on the grounds (10 paths, 5 roads, 2 stair ways) have a stretch of at least 2 m where the grid is 0.45 m or more from the model; the whole box has 45. The list with positions is in the report. Largest on the grounds: a road at 2.7 m (`way/1378969710`), a road at 2.5 m (`way/143792933`), a path at 2.2 m (`way/1379110073`), stairs at 1.8 m (`way/1186873243`) and two paths with 20 m affected each (`way/1218387318`, `way/1245916521`). 19 bridge or non-zero-layer ways in the box were not assessed, and stretches within 1.5 m of buildings were skipped, so these counts are a floor.

**Stairs.** 86 mapped stair ways touch the grounds. Neither a 1 m raster nor the 4 m grid can hold risers, and the game draws and collides them as the underlying slope. Several short flights lose much of their rise in the grid (for example `way/1379110074`: 3.2 m in the model, 1.6 m in the grid). Longer flights mostly keep their total rise (`way/23921154`: 9.4 against 10.1 m). Rise is only as good as the model: bare-earth processing may have removed or reshaped stair structures, and some flights show almost no rise despite a mapped `step_count`.

**Terraces: not assessed.** Neither extract was queried for terraces and no method here identifies them. A terrace edge could appear among the walls, stairs or wall-like clusters, but was not recognised as one. This part of the task is open.

**Walls.** The 59 fences and any guard rails in the extract were not assessed. The extract has 73 mapped walls and retaining walls (and any cliff or embankment) on the grounds with a measurable section; 43 reach a 1 m end-to-end difference over 6 m (this includes general slope). In 17, the model has a change of at least 0.45 m within 1 m that the grid spreads below that. The largest is `way/143856746` (124 m long; up to 12.8 m across a 6 m section; worst grid error 4.3 m). Of 40 wall-like clusters in the model, only 8 are within 3 m of a mapped barrier: the others may be unmapped walls or banks, or something else.

**Effect in the game (from code, not tested by playing).** Collision knows only building prisms and the terrain grid. No wall or fence from OSM exists in the world. The walking code has no uphill slope limit: while grounded, feet are set to the terrain height whatever the rise. So where the real campus has a retaining wall, the player would be able to walk straight up or down it (a fast descent may switch to falling). Real routes that depend on stairs or gates are not enforced.

## Recommended actions

In order of value for effort. None is done here.

1. **Do not claim walkability or step-free access** from this terrain. Any accessible-route feature needs separately verified data.
2. **Keep the 4 m grid as the base.** Its typical error is small, and the large errors are narrow and local.
3. **Add walls as their own geometry** (drawn and collided) from the OSM `retaining_wall` and `wall` lines, taking top and bottom heights from the 1 m model a few metres to each side. Start with walls that have a measured step on the walkway network. Leave openings where ways pass through, and check every one in the running game.
4. **Give mapped stairs their own ramp or stair surface** between end heights, with treads from `step_count` where present, flattening or cutting the terrain beneath. Start with the two affected stair ways on the grounds and flights next to listed walls.
5. **Where 3 and 4 are not enough, refine locally** (a 1 or 2 m patch or constrained triangles along wall lines) rather than halving the cell size everywhere. Measure pack size and frame cost before choosing a global 2 m grid.
6. **Decide on a slope limit** only after walls and stairs exist; adding it first could block routes that are real. This touches the player lane's code.
7. **Get ground truth** for the worst places (the listed walkways and `way/143856746`) from our own photos or a visit, recorded as the rights notes require, before treating any height or wall as correct.
8. **Handle bridges and layers** separately; the bare-earth model is the wrong surface for them.

A denser point cloud ([lidar-check.md](lidar-check.md)) could help measure wall tops and bottoms; that has not been tried.
