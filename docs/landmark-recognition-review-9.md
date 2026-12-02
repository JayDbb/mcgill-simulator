# Landmark recognition review 9 (strict blind photo matching, 2026-12-02)

Ninth independent read-only review on main. Strict protocol (guesses written before the references were opened). Part A: 14 hits, 2 near-misses, 0 misses of 16 (review 8: 10 / 5 / 1). Caveat: Strathcona Music was shot from the courtyard side this time, so part of its gain is the viewpoint. Screenshots stay local (gitignored).


Branch review/recognition-9 from origin/main. Screenshots: `artifacts/review9/` in the worktree
(/home/autobrik/Projects/personal/mcgill-simulator/.claude/worktrees/agent-a2b087c3d13c931b5/artifacts/review9/).
Blind protocol: every render was judged and the guesses written to
`/tmp/claude-1000/-home-autobrik-Projects-personal-mcgill-simulator/b0f792ee-4b8a-4e77-b328-569c542a678b/scratchpad/recognition-9-guesses.txt`
before the private folder was listed or opened. Poses are world metres, summer day (winter/dusk where stated), eye 1.8 to 6 m,
outside footprints (the footprint check in tools/photo-match-shots.ts was used; warned poses are marked and not scored from).
No source edits, no commits.

## Part A: photo matching (16 buildings)

| # | Building (render) | Blind guess | Photo | Verdict | Differing features |
|---|---|---|---|---|---|
| 1 | Arts `a01arts` | Arts Building, pedimented centre, green cupola, flag, firs, red/white forecourt disc | arts front with flag | HIT | Stone paler blue-grey in photo; sim flag is a red/white patterned cloth (reads as the McGill flag, see B); sim bed is a red/white striped disc, photo bed is a cream and red flower bed with red shrubs; sim wings slightly lower |
| 2 | Redpath Museum `a02museum` | Redpath Museum, portico, rosette frieze, two banners | museum front elevation | HIT | Glazing between columns brown-teal, photo is clear glass with dark mullions; photo banners pink (sim crimson); columns thinner; photo has carved door surround |
| 3 | Redpath Hall `a03hall4` (from SW end, trees in the way) | Redpath Hall: gable end with tall arched window group, polygonal bay, tower behind | pyramid tower and arched windows | HIT (weak) | Round-arched windows now right (review 8: lancets). Sim tower and pyramid smaller and plainer, no hip turrets on the right, stone smoother and cooler; tree trunks cover the gable. First attempt at the street had a stone pier across half the frame |
| 4 | Morrice `a04morrice` | Morrice Hall: long wall with dormer gablets, corner tower with four pinnacles | gothic tower and entrance arch | HIT | Dormer gablets and four-pinnacle tower with white belfry now match (review 8 near-miss). Deep pointed entrance arch at the tower foot not in my frame (not verified); photo stone yellower, sim gablets cream rather than green-tipped |
| 5 | Strathcona Anatomy `a05anat` | Strathcona Anatomy: tall buff stone block, tall piers and windows, green copper arched parapet | green copper roofline | HIT | Photo parapet has bold scalloped gables with green trim, sim is flatter; sim stone browner; tree in front |
| 6 | Strathcona Music `a06musicC` (court side, as requested) | Strathcona Music: castle front, four-arch arcade with red banners, crenellated course, stepped gable, chimneys | castle front arcade and red banners | HIT (was MISS) | Arcade, red banners, crenellated course, orange arched windows, stepped central gable with three windows, two chimneys, flanking dormer gablets with spirelets, central doors and steps all present. Missing: oriel bay windows on the middle storeys, the big stepped end gables (sim end wings are flat-topped and plain), stone paler and mottled in the photo, banners are flat red slabs with no lettering |
| 7 | Macdonald Engineering `a07maceng` | MacEng: ornate grey stone corner, balcony over arched red door, dormers | ornate stone corner and dormers | HIT | Photo stone pale cream-grey mottled; sim greyer with tan bands; photo has stepped Flemish gable and crested pediment, sim gable plainer |
| 8 | Macdonald-Harrington `a08macharr4` | MacHarr: cream stone block with carved portal and balcony, grey rounded base | facade and carved entrance | NEAR-MISS | Portal and balcony present now, but sim stone is warm cream-yellow over a darker grey base, photo is one grey-white stone throughout; photo has rows of arched windows with sculpted heads, a heavy carved cornice with copper dormers and a round tower bay; sim windows are plain rectangles |
| 9 | McIntyre `a09mcintyre` | McIntyre: round cream drum on curved podium with cantilever, dark slabs next door | cylindrical tower from below | HIT | Drum, curved podium with ribs, grey cantilever box, brown top band all read. Missing: horizontal sunshade fins every floor, fluted podium wall with copper-pink window slots is only ribbed |
| 10 | McConnell Engineering `a10mcconnell2` | McConnell Eng: tan piers with dark spandrels, tower, low wing, canopy and plaza benches | tower and entrance plaza | HIT | Sim spandrels near-black, photo slate grey; photo has trees and planters on the plaza, sim has benches only. A thin tan diagonal beam crosses the sky in this frame (see B, floating geometry) |
| 11 | Burnside `a11burnside` | Burnside Hall: tall ribbed cream tower | concrete tower from lawn | HIT | Ribs, louvre slots and narrow windows all read; photo concrete lighter and smoother; looking up through a tree |
| 12 | McTavish pumping station `a12pumpW` | Pumping station: long cream chateau, conical turrets, dormers, slate roof, arched door | pumping station aerial | NEAR-MISS | Only an aerial exists. Long north-south block in two parts, slate roofs: matches. Aerial shows square-ended stepped roofs with a flat-topped service box and no clear conical turrets; wall colour unverifiable. Reads as a French chateau, not confirmed |
| 13 | Roddick Gates `a13roddick` | Roddick Gates: clock pier and curved colonnades | curved colonnades | HIT | Sim columns closer together and slimmer, black railings between them; two dark round basins with white tops on the paving (not in the photo); fine otherwise |
| 14 | McCall MacBain `a14mccall3` | McCall MacBain: ivy house next to a blue glass tower, sculpture rings and corner door | ivy corner at Sherbrooke and McGill College | HIT (was NEAR-MISS) | Ivy now a dense mat, sculpture rings, navy sign and glass atrium and mansard house all present. Ivy is leaf cards, not a mat texture; trees line the kerb so the corner door is seen only between trunks |
| 15 | Currie `a15currie3` (Pine Avenue front, pose from tools/molson-shots.ts) | Currie: dark red brick, stone-framed entrance under inscription, tower, ivy | entrance facade | HIT | Brick darker and redder than the photo's brown; ivy is flat dark green slabs; photo has bike rack row and a bench that are present only as a rack; windows are wider in the photo |
| 16 | Douglas `a16douglas` | Douglas Hall: red brick U courtyard with dormers, from the east | courtyard wings aerial | HIT | Massing and dormers match; only low-angle view available. Courtyard roof is attached now (review 8 had a floating slate plane); photo roofs are white flat with rooftop boxes, sim roofs are mostly hidden |

Score: **14 hits, 2 near-misses, 0 misses of 16** (88 percent hits, 100 percent hit or near).
Review 8: 10 hits, 5 near-misses, 1 miss. Changes: Music miss to hit (shot from the courtyard this time, so part of the
gain is the better camera; the file is the same replacement review 6 matched), McCall near-miss to hit, Morrice and Hall
near-misses to hits (dormers, round arches). Same near-misses: MacHarr and the pumping station. Caveat: Hall and Morrice are weak
hits (tree trunks, tower foot arch not framed).

### Winter Lower Field rink and upper-campus pitches against the owner's aerials

- Rink (`w1lower`, `w2rink`, `w3rink`; photo: winter outdoor skating rink): position, size relative to the lawn, Redpath Museum and
  Arts silhouettes match the composition. Differences: sim rink is a pale-blue plate with a red outline and a wide grey
  ring (reads as a stone border); the photo has white boards with a rail, floodlights, a swept loop path that circles
  the rink and runs to the path, and a bare lawn with grass edges. The sim has no boards, no loop path, and the field is one
  unbroken white sheet (one set of short dark dashes near the rink in `w2rink`, which look like footprints, are fine).
  The old stray red dashes from review 8 are gone.
- Tennis courts and Forbes (`w6tennis`, `w9forbes`; photo: tennis courts top left): the block, red apron, four courts,
  fence and goal frame sit where the aerial puts them, and since wave 13 the courts and pitch are snow-covered with faint
  court lines and the red apron kept as a brick edge: now reads right (review 8: bare bright green). Pitch is a featureless
  white rectangle with no markings; real winter pitch would show nothing too, so acceptable. Summer view (`pb4b`) matches the
  aerial: pitch, courts, long residence, round Bishop Mountain Hall, McConnell and Molson Hall.
- Rutherford pitch (`w8pitch`, photo: field and pumping station): not inspected closely, long white rectangle beside the station.

## Part B: whole campus feel (six wide views)

Shots: `pb1` Lower Field vista (day), `w4pb1` (winter), `d1lower` (dusk); `pb2` Roddick avenue (day), `w5pb2` (winter), `d2gates`;
`pb3y` McGill College and Sherbrooke from a roof (the eye is inside a building, so aerial only); `pb4a`, `pb4b` upper campus
(Molson Stadium, Forbes); `pb5pine`, `pb5hosmer` Pine Avenue houses; `pb6` and `d6towers` University Street towers.

What works: `pb1` is still the best image of the game (Museum, Arts cupola, Mount Royal with the cross, tan and copper roofs). Dusk
(`d1lower`, `d6towers`) reads well: window glow, stars, lamp pools. Winter bare trees (`w5pb2`) are much better than the
summer crowns. `pb6` towers with dark soil patches look believable. McGill College from the air (`pb3y`) reads as a street.
Pine houses (`pb5pine`, `pb5hosmer`): plinths now sit on the grass, no gap, no flat underside; ground clamp fix worked.
Douglas courtyard has no floating roof.

Trees (new rounded crowns on raised bases): the crowns are layered flat discs on tall bare trunks. They now clear sight lines
at eye height: Arts forecourt, Museum steps, Currie, McCall corner door and Hosmer entrance are all visible under the crowns,
and I could see McCall's door between trunks (review 8: swamped). Remaining problems: (1) they read as one umbrella-pine silhouette,
stacked mushroom caps, unlike the stone-textured buildings or the photos' broad deciduous trees (the photos show broad round
crowns down to head height); (2) the thick faceted trunks are a heavy vertical rhythm in `pb2`, `a14mccall`, `a03hall4`, and a trunk
a few metres from the camera will hide a door; (3) in `pb2` the canopy is a ceiling of dark discs at about 5 m that
blocks the sky in the avenue.

Floating or broken geometry:
- `a10mcconnell2`, `a10mcconnell3` (eye (-22,-188,2) and (-110,-215,4), both outside footprints): thin tan diagonal beams, a few
  metres long, cross the sky near the McConnell tower between it and the MacHarr/MacEng wing, one reaching down to the eaves.
  Looks like a stray wall or ledge sliver; not seen in review 8.
- `a14mccall` and `pb5b`: poses inside footprints show thin vertical slivers (pb5b is inside a solid and discounted, the first is
  outside).
- Roddick avenue: two black round basins with white tops flank the walk (`a13roddick`, `pb2`); look like drums, not in the photo.
- The sky above the mountain horizon in aerials (`pb4b`, `w9forbes`) still shows a faint triangle pattern.
- `w3rink`: a long white bare twig crosses the rink diagonally and short horizontal sticks float near the nearest tree (bare crowns
  seen close up).

Ground: the Lower Field (`pb1`, `pb2`) is still one smooth grass texture with no worn paths, cut by one brick path; in winter
(`w2rink`) it is a clean white sheet with no swept paths except the grey ring around the rink; the Arts forecourt brick still has a
hard edge.

McGill logo reading (SEC-001): the Arts flag in `a01arts` is still red with a white chequer/blocks layout like the McGill flag and
the forecourt bed is a red-white striped disc that reads as a bullseye (the photo bed is cream/red flowers). McCall's navy sign
carries a ring plus bars mark (`a14mccall`), which is the McCall MacBain mark not McGill's. The Music and Museum banners are plain red,
no lettering: fine. No crest seen elsewhere.

## Top 10 fixes by impact

1. Arts flag and forecourt disc: make the flag plain red (or red with a single plain white bar) and replace the red-white disc with a
   cream and red flower bed with two red shrubs (SEC-001 and the photo).
2. Trees: one more silhouette (broad round crown from 2.5 m, thinner trunk), fewer in avenues so the canopy is not a ceiling
   (`pb2`, `a14mccall`), keep a clear corridor in front of McCall, Hall and Hosmer entrances.
3. McConnell stray diagonal beams near the tower (`a10mcconnell2`): find the sliver and remove it.
4. Macdonald-Harrington: one grey-white stone, arched windows with sculpted heads, heavy carved cornice with copper dormers and a round
   tower bay; colour is the main mismatch.
5. Winter rink: white boards and rail, floodlight posts, swept loop path joining the rink to the paths; replace the grey ring.
6. Lower Field ground: worn paths and a darker desire-line in summer, swept paths in winter, break the one-texture lawn.
7. Redpath Hall: tower larger with steeper pyramid, hip turrets on the right wing, warmer rough stone (and keep trees off the SW end).
8. Strathcona Music: oriel bays on the middle storeys and stepped end gables; mottled paler stone.
9. McTavish pumping station: decide against the aerial: flat-topped stepped ends or confirm turrets; pick a wall colour and drop the
   chateau look if unsupported.
10. Polish hits: Museum clear glass and pink banners, McIntyre sunshade fins, MacEng pale mottled stone and stepped gable, Currie
    brown brick and ivy texture, McCall ivy as a mat, Roddick basins removed or labelled, sky triangle pattern at the horizon.
