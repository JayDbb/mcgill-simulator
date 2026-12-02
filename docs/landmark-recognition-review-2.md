# Landmark recognition review 2 (blind, 2026-12-02)

Second independent read-only review on main after waves 2 and 3 (49 landmarks). Scores 1-5: would a McGill student name it without a label. Some auto-framed views hit trees, so a few scores are low-confidence. Screenshots stay local (gitignored). Supersedes docs/landmark-recognition-review.md.


Read-only second review. Branch review/recognition-2 (worktree agent-ab799522e70c72573), no source edits. Images: `artifacts/review2/` in that worktree (gitignored): 48 landmarks x (street + 3/4), plus winter-snow and dusk 3/4 views for Arts, Redpath Museum, Morrice, Burnside, McIntyre, Molson Stadium. Camera: dev server, `__sim.lookFrom`, no HUD, auto-framed from the OSM outline bounds, approach bearing chosen by a tree/building-clearance scan (props.json trees). Summer/day/clear unless stated. Scores 1-5: would a McGill student name it with no label? Private references (assets/README.md) were used where one exists, otherwise knowledge of the real building. Some 3/4 views still hit trees or sit on a neighbouring roof (Arts 3/4, Tennis street, McIntyre street, Burnside street): marked low-confidence where it mattered; Arts and Tennis were re-shot.

Registry (src/render/landmarks/registry.ts) and OSM ways: arts+artsGarden way/21340756, gates 143798969, museum 20168831, libraries 19912993+20168923, hall 20168924, leacock 19912994, burnside 20168777, schulich 20168781, macdonald 20168784, harrington 20168782, james 21340759, morrice 20168954, strathcona 21341172, mcintyre 1434436103, strathconaMusic 80263147, wong 21340760, mcconnell 112977926, duff 23815120, trottier 21341557, ottoMaass 20168778, birks 21341787, brown 30176563, wirth 80263149, mctavish 21340755, mccall 340041669, adams 112976640, currie/sports complex 28994383, douglas 30176594, mccord 141017746, bronfman 20169169, purvis 340262486, wilson 21341788, chancellorDay 340258402, hosmer 46867135, thomson 165265063, molsonHall 28994377, mcconnellHall 28994378, bishopMountain 28326202, facultyClub 21342091, universityCentre 30176564, pulpPaper 20168780, meredith 340257925, davis 340259593. No way (placed by coordinates): molson stadium, lowerField, victoria, falcon, threeGraces, jamesMcGill, tennisCourts, athletics, stairs.

## Table, weakest first

| # | Landmark | Score | Why (what I saw) | Top fix |
|---|---|---|---|---|
| 1 | James McGill statue | 1.5 | A black vertical slab on a stone plinth; no head, hat, coat or cane read from any side. Unchanged since review 1. | Silhouette: head with hat, coat flare, cane; bronze-green not black; face it down the path toward the Arts Building. |
| 2 | Queen Victoria statue | 2 | Small dark stacked boxes on a pale pedestal; reads as a bollard. | Seated profile (throne back, veil/crown, sceptre), patina green, taller pedestal. |
| 3 | The Falcon | 2 | Dark-green figure with one arm out, black pedestal that hovers (shadow gap under it); too small and too dark against the near-black McLennan base behind. | Bigger bird silhouette, lighter patina, seat the plinth on the ground. |
| 4 | Brown Student Services | 2 | Still a near-black block with amber windows beside red brick (street and 3/4 both). | Recolour to the pack brick/stone palette; add the entrance canopy. |
| 5 | Elizabeth Wirth / New Music | 2 | Navy glass slab with stretched horizontal emissive bands, plus a huge sloped brown roof plane that looks like a lean-to floating over the lane. | Real mullion rhythm; shrink or ground the brown roof. |
| 6 | Bronfman | 2 | Tan blank slab with a few narrow vertical slits; reads as a parking garage. Real front is stone piers and a glass band. | Add a glazed band, pier rhythm and a canopy; vary the colour. |
| 7 | Duff Medical | 2.5 | Plain grey stone long wall; from above a flat bright-green triangular roof sheet floats between buildings (also visible from the Trottier view). | Pull the hip roof inside the wall plane, give it a real pitch; add the round turret. |
| 8 | Birks | 2.5 | Stone gabled box; 3/4 shows a jagged grey roof spike/flap sticking up (roof geometry error). | Fix the roof mesh (symmetric hip or gable), add lancet windows and a pinnacle. |
| 9 | Sports Complex (Currie Gym and Armoury) | 2.5 | A tan drum with a white cap; no brick, no battlemented entrance, nothing to identify. | Dark-red brick body, stone entrance with inscription band, crenellated corner. |
| 10 | Strathcona Music | 2.5 | A plain long grey stone block with slate hip roof and the Victoria statue; no central gable, orange dormers, or four-arch crenellated arcade (private ref). | Build the arcade, central gable with chimneys, orange arched dormers. |
| 11 | Wong | 2.5 | Tan grid of windows, plain; dark brown double doors; sits on bare grey ground. | Concrete frame and the L-notch canopy; paved plaza instead of bare terrain. |
| 12 | Trottier | 2.5 | Blue-grey glass with a black canopy, tiny in views; bare grey terrain. | Stepped glass volume, paved plaza, lighter spandrels. |
| 13 | Otto Maass | 2.5 | Generic tan/brown boxy mid-rise, dark windows. | Arched stone entrance and window groups of the real Victorian block. |
| 14 | Wilson Hall | 2.5 | Almost black red-brown brick; big dark roof planes jut out like floating slabs. | Lighter brick; close the roof overhangs (gables sit on the walls). |
| 15 | Pulp and Paper | 2.5 | Dark stone with an odd white arched plinth band that looks like garage doors. | Remove the white arches or make them stone; add roofline. |
| 16 | Hosmer House | 2.5 | A red-brick box with a flat grey roof; trees hide it. | Hip roof, porch, quoins like Davis. |
| 17 | Thomson House | 2.5 | A grey stone cube with flat roof. | Pitched roof, porch, chimneys. |
| 18 | James Administration | 3 | Grey stone block; dull; a huge flat grey sheet (roof/wall plane) beside it in the 3/4 view. | Cornice, roof silhouette, entrance, find the grey sheet. |
| 19 | Adams | 3 | Tan piers and dark windows; generic. | Cornice and corner stair tower. |
| 20 | McLennan + Redpath Library | 3 | Redpath Library (red brick, slate, dormers) reads; McLennan is a pale slab with a near-black ground floor and black grass-ring bases. | Colour the McLennan base; roof detail; remove the black base. |
| 21 | Three Graces | 3 | White arch of figures on a basin; reads as a fountain, not three figures. | Three distinct figure silhouettes. |
| 22 | McTavish pumping station | 3 | Cream stucco, slate hip with dormers and corner pyramid; the real building is rough stone. | Stone texture, tower detail. |
| 23 | Chancellor Day | 3 | Brown stone with red spires, but a flat red slab roof sits on top like a lid. | Replace the red slab with a pitched slate roof. |
| 24 | Molson Hall | 3 | Plain red brick slab, white bands. Plausible, bland. | Roofline, end gables. |
| 25 | McConnell Hall | 3 | Same red-brick slab as Molson Hall. | Differentiate: wings and roofline. |
| 26 | Bishop Mountain Hall | 3 | Concrete drum with window bands on bare ground; round shape right. | Entrance block, roof parapet. |
| 27 | Faculty Club | 3 | Grey stone, dormers, pale entrance canopy; fine but plain. | Slate roof colour, porch columns. |
| 28 | University Centre | 3 | Concrete and brick grid; bland. | Entrance canopy, glazing. |
| 29 | Meredith House | 3 | Small brick house behind trees; could not see well. | Re-check clearance. |
| 30 | Burnside | 3.5 | Tall tower with deep vertical piers; reads, a lamp pole blocks the street view; a tan podium. | Louvred top floors, paler concrete. |
| 31 | Leacock | 3.5 | Tan fin block with green hip; fins read well; the low green roof next to it is a flat green sheet. | Setback, lighter fins. |
| 32 | Douglas Hall | 3.5 | Red-brick wings with dormers; no white west wing; bare terrain. | White west wing, slate dormer rows. |
| 33 | Purvis | 3.5 | Stone Beaux-arts with green string course; a black plinth slab still sits at the base. | Remove the black plinth. |
| 34 | McCord Museum | 3.5 | Stone with pediment and dormers; reads. | Entrance portico. |
| 35 | Davis House | 3.5 | Red brick with quoins and stone base; reads. | Add roof. |
| 36 | Strathcona Anatomy | 3.5 | Cream stone, green-edged fan gables; the half-disc gables read as cut discs, not arched gables. | Real arched gables, tall bays. |
| 37 | Schulich (Macdonald Stewart Library) | 3.5 | Victorian stone block with arched windows and green copper cornice; fine, name doubtful. | Verify identity. |
| 38 | Roddick Gates | 4 | Curved colonnades, clock piers, brick walk; the fountain basins are now white-topped. | Clock faces on both piers; fix black door on a pier. |
| 39 | Redpath Hall | 4 | Pyramid tower, rounded turret, slate roof with dormers; brick cubes gone. | None critical. |
| 40 | Tennis courts | 4 | Four green courts with terracotta apron; fences near-black; bare grey terrain around. | Lighter fence, paving. |
| 41 | Molson Stadium | 4 | Blue seats, red track, goalposts, press-box stand; reads. | Seat colour on east stand. |
| 42 | McIntyre | 4 | Now a white drum with sunshade rings and piers; podium wall is near-black. | Pale podium. |
| 43 | McConnell Engineering | 4 | Tan piers with dark spandrels, stepped wing; matches the ref. | Plaza benches. |
| 44 | Macdonald Engineering | 4 | Cream stone, dormers, balcony, red door. | Large arched gable window. |
| 45 | Macdonald-Harrington | 4 | Cream stone with turrets and balcony. | Lion gate piers. |
| 46 | Morrice | 4 | Spire, dormers, pinnacles. | Pointed entrance arch. |
| 47 | McCall MacBain | 4.5 | Ivy corner, navy sign on granite planter, green-roofed neighbour. | None. |
| 48 | Redpath Museum | 4.5 | Portico, banners, stairs, lamps; a thin dark roof plank hovers above the back wall. | Remove the floating roof plank. |
| 49 | Arts Building | 5 | Cupola, flag, portico, spruces, crest flowerbed. | None. |

(The crest flowerbed is a plain ring and dots, not a logo. The navy sign shows a ring and bars, not a McGill logo.)

## Improved since review 1
McCall MacBain 2 to 4.5 (ivy, sign). McIntyre 3 to 4 (white with rings). McConnell 3 to 4. Burnside 3 to 3.5. Leacock 3 to 3.5. Harrington 3.5 to 4. Roddick Gates 4 (discs fixed). Redpath Hall: brick cubes no longer seen. Winter slate snow now works (Morrice, Museum, Arts), dusk windows glow well.
Not improved: statues, Falcon, Brown, Wirth, Trottier, Bronfman, Duff roof.

## Visual defects
- Floating or oversize roofs: Duff green triangular sheet; Birks roof spike; Redpath Museum thin dark plank; Wilson dark roof slabs; Chancellor Day red slab; Wirth brown lean-to; grey flat sheet beside James.
- Near-black: Brown, Wilson, tennis fences, McLennan base, McIntyre podium, Purvis plinth.
- Bare grey terrain: around Strathcona, Trottier, Wong, Douglas, McIntyre, Bishop Mountain; road stripes cross it oddly near Strathcona.
- Falcon pedestal hovers.
- Lamps glow in daytime shots; arched windows glow amber in daytime (Schulich, Macdonald): reads as evening.
- Winter: snow edges are jagged, otherwise good. Dusk good.
- Plain boxes next to landmarks: residences east of Strathcona Music, Hosmer/Thomson cubes, red-brick slabs near Douglas.
- No McGill logo or crest seen.

## Top 10 fixes
1. Statues: James McGill, Victoria, Falcon (silhouette, colour, grounded plinth).
2. Brown and Bronfman recolour/detail; Wilson Hall brick and roof.
3. Fix floating/odd roofs: Duff, Birks, Redpath Museum plank, Wilson, Chancellor Day, Wirth.
4. Strathcona Music: arcade, central gable, orange dormers.
5. Wirth and Trottier: mullion rhythm, remove stretched bands, plaza.
6. Sports Complex (Currie/Armoury): brick and battlemented entrance.
7. Bare grey terrain around Strathcona, Wong, Trottier, Douglas: paving or lawn.
8. Hosmer, Thomson, Pulp and Paper, Otto Maass: real roofs and entrances.
9. Daytime lamp and arched-window glow: gate to dusk.
10. Strathcona Anatomy fan gables to real arches; Purvis black plinth.

## Ten most visible unbuilt named buildings (not in registry.ts)
Ranked by footprint, height, closeness to main routes (centroids in local metres).

1. Royal Victoria College, way/46867133, h 23 m, 1660 m2, (121,-193), on Sherbrooke next to Strathcona Music.
2. Ferrier Building, way/21340757, h 21 m, 2790 m2, (-190,-209), beside the Arts Building.
3. Faculty of Education, way/46867137, h 24 m, 2473 m2, (-383,-69).
4. Stewart Biology Building, way/19913855, h 37 m, 2768 m2, (-471,118).
5. Rutherford Physics Building, way/21341559, h 22 m, 1600 m2, (-229,-363).
6. Sherbrooke 680 (McGill), way/372921057, h 83 m, 1417 m2, (188,-87).
7. 2020 University, way/21343738, h 102 m, 3940 m2, (248,-22).
8. Les Cours Mont-Royal, way/19898459, h 46 m, 6924 m2, (141,315).
9. McGill New Residence Hall, way/143174079, h 46 m, 1834 m2, (-34,-792).
10. Genome Building, way/21341171, h 25 m, 1364 m2, (-312,-354).

Runners-up: Institut-Hopital neurologique (relation/15982217, 4693 m2, (-450,-605)), Pavillon S/H/C (upper campus), Maison Manuvie (115 m), Dominion Square Building, Place Montreal Trust.
