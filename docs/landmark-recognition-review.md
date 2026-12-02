# Landmark recognition review (blind, 2026-12-02)

Independent read-only review by a fresh agent, taken on main before the McConnell/McIntyre/Burnside replacement (so their rows are out of date). Scores 1-5: would a McGill student name it without a label. Several fixed review poses are stale, so low scores marked with a question mark are low-confidence. Screenshots stay local (gitignored).


Method: dev server, `__sim.lookFrom`, no HUD. About 140 screenshots (street, 3/4, two elevated views per building) under `artifacts/review/img/` and `artifacts/review/winter/` in worktree `.claude/worktrees/agent-aeb611687c5ad73b5`.
Scores are for the render only: would a McGill student name it without a label? Private references were used for the buildings that have one (arts, museum, gates, burnside, macdonald x2, mcintyre, morrice, strathcona anatomy and music, mcconnell, mccall, currie, douglas, redpath hall, molson); the others are judged from knowledge of the real building.
Confidence caveat: several fixed `REVIEW_POSES` are stale. Poses `j` (Schulich), `m` (Morrice), `n` (Anatomy), `o` (McIntyre) and my auto-framed views often put the eye inside a roof or tree. Where a building could not be seen cleanly the score is marked "?" and is a lower-confidence call.

Registry landmarks and OSM ways (src/render/landmarks/registry.ts): arts way/21340756 (+ artsGarden same way), gates 143798969, museum 20168831, libraries 19912993 + 20168923 (McLennan, Redpath Library), hall 20168924, leacock 19912994, burnside 20168777, schulich 20168781, macdonald 20168784, harrington 20168782, james 21340759, morrice 20168954, strathcona 21341172, mcintyre 1434436103, molson (no way), lowerField (none), strathconaMusic 80263147 (music.ts also claims it, but it is not in the registry), wong 21340760, mcconnell 112977926, victoria (none), falcon (none), threeGraces (none), duff 23815120, trottier 21341557, ottoMaass 20168778, birks 21341787, tennisCourts (none), brown 30176563, wirth 80263149, mctavish 21340755, athletics (none), mccall 340041669, adams 112976640, jamesMcGill (none), currie 28994383, douglas 30176594, bronfman 20169169, purvis 340262486, stairWalls (none).

## Table, weakest first

| # | Landmark | Score | Why | Top fix |
|---|---|---|---|---|
| 1 | Victoria statue | 1.5 | Black/dark stacked boxes on a plain pedestal. Reads as a trash bin or a robot, not a seated monarch. | Seated silhouette with throne and veil/crown profile, bronze-green colour, taller pedestal with the bevelled cap. |
| 2 | James McGill statue | 1.5 | Black vertical slab seen end-on; no readable figure from the front or side. | Add a head and hat, a coat flare and a visible cane. Use bronze-green, not black. Face the figure down the path. |
| 3 | The Falcon | 2 | Dark-green angular spike and block stack; the bird does not read at normal viewing distance. | Make the wing and body silhouette much bigger, plus a lighter patina. Check the pedestal height. |
| 4 | Brown Student Services | 2 | Near-black box with a dull lit grid. It looks like a burnt-out building next to the red-brick neighbours. | Real building is light stone/brick with a clinic canopy. Re-colour to the grey/tan pack palette and fix the black walls. |
| 5 | Bronfman / Desautels | 2 | Navy-black slab with tan pilasters and tiny dark windows. Unlike the real stone-and-glass front. | Colour: lighter stone piers plus a glass band. Remove the all-black wall field. |
| 6 | Birks Building | 2 | Plain grey gabled box with a flat slate-grey roof and a small porch. Generic chapel. | Steeper roof, a different roof texture, lancet windows, a tower or pinnacle. Match the real Gothic stone massing. |
| 7 | McCall MacBain house | 2 | The ivy corner building is small and mostly hidden by street trees; the ivy reads as green polygons. | Better ivy coverage on the corner, a visible navy plaque and sign, and clear the trees in front of the corner. |
| 8 | Wirth | 2 | Navy-framed glass wing with stretched horizontal yellow window bands, and a slab beside it. Generic. | Replace the stretched emissive bands with real mullion rhythm. Add the canopy and tower step. |
| 9 | Trottier | 2 | Blue-grey box with a black canopy and a dark fin tower. Looks like a generic mid-rise. | Light spandrel/glass proportion, a bigger entrance plaza canopy and a recognisable stepped glass volume. |
| 10 | Schulich Library | 2? | Could not get a clean exterior. The close shots show only a window grid with pale piers. | Fix the review pose, then check the porch and gable front. |
| 11 | Wong building | 2.5 | The L-notch canopy reads, but the facade is a grey window grid with dark ground around it. | Add a stronger concrete frame and entrance plaza, and fix the bare dark terrain around it. |
| 12 | McConnell Engineering | 3 | Tan tower with vertical piers and dark spandrels (like the reference), but with a plain flat top and no stepped lower wing. | Add the stepped lower wing, plaza benches and planters, and a lighter stone colour. |
| 13 | McIntyre Medical | 3 | Cylinder with piers is right, but it is charcoal-black. The reference is a white tower with horizontal sunshades. | Lighten to white/pale concrete, add a horizontal sunshade ring per floor, add the podium. |
| 14 | Burnside Hall | 3 | Tower with vertical fins reads. Dark window grid; wide stone-coloured podium is plain. | Make the fins deeper, add louvred top floors, a pale concrete tint, and the lawn entrance. |
| 15 | Leacock | 3 | Tan with vertical fins, green hip top; the fins read well but the glazing is a black slab. | Break up the dark glass, add the mid-height setback and the lighter fin colour. |
| 16 | Strathcona Anatomy | 3 | Cream stone with twin spires and a gable; the green copper gables are missing in the views I got. | Green copper gable edging, the tall multi-pane bays, and a roofline closer to the reference. |
| 17 | Strathcona Music (RVC) | 3? | Not clearly visible; surrounded by towers. Real building has a crenellated arcade. | Fix the review pose and check the four-arch crenellated arcade and orange dormers. |
| 18 | Duff Medical | 3 | Grey stone with a round green-capped turret, but the green hip roof is a flat, oversized sheet that overhangs and looks detached. | Pull the roof edge in to the wall plane and add crow-step gables. |
| 19 | Otto Maass Chemistry | 3 | Grey stone with arched windows and a flat roof; reads as a generic Victorian block. | Check against the real facade; add a stone entrance and distinct window grouping. |
| 20 | Currie Gymnasium-Armoury | 3 | Red brick with a stone door surround. The real armoury has a crenellated, castle-like entrance and wider massing. | Add the entrance tower/battlements and the inscription band. |
| 21 | Douglas Hall | 3 | Red-brick wings with dormers read as a residence. No clear courtyard or white west wing. | Courtyard enclosure, white flat west wing, slate dormer rows. |
| 22 | James Administration | 3 | Grey stone, tall, with a dark panel carrying a rings glyph. | Check the glyph against SEC-001, then add a roof silhouette and a stronger entrance. |
| 23 | Frank Dawson Adams | 3 | Stone panel grid. Fine as a street front but generic. | Stronger roof cornice and the corner stair tower. |
| 24 | McLennan and Redpath Library | 3 | Flat grey slabs with crenellations, almost no silhouette. Reads as a box. | Add the Redpath Library gable and wing detail and a visible roofline. |
| 25 | Three Graces fountain | 3 | White arch-like forms on a round basin. Abstract, but reads as a fountain. | Add three clearer figure silhouettes. |
| 26 | McTavish Pumping Station | 3? | Not clearly seen. | Re-shoot from the Pine Ave side. |
| 27 | Macdonald-Harrington | 3.5 | Sandstone with arched windows, copper cornice and a round corner turret. The lion piers are not visible. | Add the carved entrance arch and lion gate piers. |
| 28 | Roddick Gates | 4 | Curved colonnades, clock pier and brick walk: reads right. The two fountain basins look like black discs with white tops. | Remove or restyle the black fountain discs; add the clock faces on both piers. |
| 29 | Purvis Hall | 4 | Beaux-Arts front, balustrade, arched ground openings and a green string course. A black plinth block at the base looks wrong. | Replace the black plinth with a stone base. |
| 30 | Percival Molson Stadium | 4 | Track, goalposts, blue seats and stands read. The mountain-side stands are plain grey. | Add seat colour on the east stands and the press box. |
| 31 | Macdonald Engineering | 4 | Cream stone, pointed gables, balcony and red door, like the reference. | Add the large arched gable window and finials. |
| 32 | Morrice Hall | 4 | Square tower with spire and four pinnacles, plus gabled dormers. | Add the pointed entrance arch detail. |
| 33 | Redpath Hall | 4 | Pyramid tower, rounded turret and stone gables. Big red-brick cubes sit on its edge. | Remove or retexture the floating brick cubes at the roof edge. |
| 34 | Redpath Museum | 5 | Pediment, acroteria, four columns, red banners, stairs and lamps all read. | None. |
| 35 | Arts Building | 5 | Portico, green cupola with flag, crest flowerbed and spruces read at once. | None. |

(Scores above are my overall call; ranks were reordered so the weakest come first. Ties between 3s are not meaningful.)

## Visual defects seen

- Windows glow at "day": the emissive lit windows are on in every daytime shot. Reads as dusk. Check whether this is the daytime setting or a bug.
- Floating red-brick cubes on the roof edge by Redpath Hall (chimney-like boxes, clearly cubes).
- Duff hip roof reads as a flat green sheet wider than the walls.
- Several landmarks are near-black (Brown, Bronfman, Trottier tower, McIntyre) against pale neighbours, a colour mismatch.
- Large bare dark-grey terrain patches around Trottier, Wong and McIntyre; looks like unfinished ground, not a plaza or lawn.
- Camera poses `j`, `m`, `n`, `o` and others land inside or behind geometry; the "recognition set" is partly unusable.
- Winter: ground and trees are snowy and the Arts roof and museum look right, but slate roofs on Morrice and Redpath Hall show no snow.
- The ring-and-bar glyph on the James Administration and Anatomy facade panels should be checked against SEC-001.
- Neighbours that are still plain extruded boxes next to landmarks: the red-brick and grey residence cluster behind Currie and Douglas, the dark flat-roof blocks around Strathcona Music, and the grey flat-roof boxes near McIntyre and Trottier. They are textured but have only flat or simple hip roofs.
- Statues are the weakest set overall, because they are small and dark.

## Top 10 fixes (in order)

1. Redo the Victoria and James McGill statues: figure silhouette, bronze-green colour.
2. Recolour the black buildings (Brown, Bronfman, Trottier tower, McIntyre) to the pack stone palette. McIntyre should be pale concrete with sunshade rings.
3. Birks Building: new roof and massing.
4. McCall MacBain house: better ivy corner, a visible sign, and trees cleared from the front.
5. Wirth and Trottier: replace the stretched emissive window bands with a real mullion rhythm and add a stepped volume.
6. Fix the Redpath Hall brick-cube defect and the Duff roof overhang.
7. Roddick Gates: replace the black fountain discs, and add the clock faces.
8. Fix or replace the stale review poses (`j`, `m`, `n`, `o`, `w`) so Schulich, Strathcona Music and others can be checked; then re-review them.
9. Soften the daytime window glow, and make the bare dark terrain patches around Trottier, Wong and McIntyre look like paving or lawn.
10. Falcon: enlarge the silhouette. Also check the glyph panels on the James and Anatomy facades against SEC-001.
