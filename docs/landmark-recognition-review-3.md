# Landmark recognition review 3 (blind, 2026-12-02)

Third independent read-only review on main (61 landmarks), shot from up to 8 bearings clear of footprints and trees. Scores 1-5: would a McGill student name it without a label. Supersedes reviews 1 and 2. Screenshots stay local (gitignored).


Branch review/recognition-3 from origin/main (28ecdf9; landmark sources unchanged since). 61 registry landmarks shot (arts-garden shares the Arts footprint and is a garden only). Screenshots (gitignored, in the worktree .claude/worktrees/agent-a5d048a8427c0ca97/artifacts/review3/): `ring/` (up to 8 bearings per landmark at 4.5 m, only poses clear of every building footprint (2.5 m), trees (4.5 m eye, 2.2 m on the sight line) and other tall buildings on the line), `front/` (front, 3/4 and elevated views for 14 landmarks), `reps/` (winter-snow and dusk 3/4 for Arts, Redpath Museum, Morrice, Burnside, McConnell Eng, Molson Stadium, Strathcona Music, McIntyre), `sheets/`, `combo/`. Summer, day, clear unless named. Camera: dev server, `__sim.lookFrom`, no HUD.

Method note. Fixed-bearing auto-framing (as in review 2) put cameras inside neighbouring footprints and looked at the wrong faces. Inside a footprint the single-sided walls render as floating pale beams and frames: I first mistook these for a campus-wide defect, then proved they are camera artefacts and discarded them. The final shots use clearance-checked rings, so the entrance face was found by looking at all clear sides, then re-shot front, 3/4 and aerial for the weak and the uncertain ones. Not every building has a clean entrance shot (Currie's stone entrance, Bronfman, Brown and McIntyre's podium side are hemmed in by trees or slopes). Low-confidence scores are marked (lc).

## Table, weakest first (1-5: would a McGill student name it with no label)

| # | Landmark | Score | Rev2 | What I saw | Top fix |
|---|---|---|---|---|---|
| 1 | James McGill statue | 1.5 | 1.5 | Black vertical slab on a pale plinth; from all sides no head, hat, coat or cane. Unchanged for three reviews. | Real silhouette (head and hat, coat flare, cane), bronze-green not black. |
| 2 | Queen Victoria statue | 1.5 | 2 | Stack of dark brown boxes on a pale pedestal beside the Strathcona Music wall; reads as a bollard. | Seated profile (throne back, veil, sceptre), patina, taller pedestal. |
| 3 | The Falcon | 2 | 2 | Dark-green stacked pole with one arm out on a black square plinth; looks like a totem, almost black against grey. | Bird silhouette (wings, tail, beak), lighter patina, grey plinth. |
| 4 | Brown Student Services | 2 | 2 | Near-black walls with amber windows, plus a huge black cantilevered slab jutting from the top (3/4 and aerial); next to pale stone it is a hole in the scene. | Recolour to the pack's brick or stone, remove or shrink the black overhang slab. |
| 5 | Duff Medical | 2 | 2.5 | Grey stone lower block reads, but an oversized flat bright-green roof sheet and a stepped grey gable (like a ziggurat) float far beyond the walls (front, 3/4, back and aerial views). Worst geometry defect found. | Put the hip roof inside the wall line, real pitch, copper colour, drop the stepped gable. |
| 6 | Bronfman | 2 | 2 | Tan blank slab with five narrow slits and a flat black roof; reads as a parking garage. | Glazed band, stone piers, canopy, varied colour. |
| 7 | Wirth / New Music | 2.5 | 2 | Tan frame with brown double doors beside a blue slanted glass wedge; a big brown lean-to roof plane shows above at 45 deg. Better rhythm than before, still not identifiable. | Shrink the lean-to roof onto the walls, real mullions. |
| 8 | Trottier | 2.5 | 2.5 | Dark slate glass box with a pale blue ground band and a long pale concrete slab running across the plaza in front (floating beam look); bare grey ground. | Lighter spandrels, ground the slab or remove it, paved plaza. |
| 9 | Pulp and Paper | 2.5 | 2.5 | Dark grey stone with a white band of arched shapes like garage doors; unchanged. | Remove or stone-colour the arches, add roofline. |
| 10 | University Centre | 2.5 | 3 | Concrete and brick grid, near-black door recess; bland. | Entrance canopy and glazing. |
| 11 | Tennis courts | 3 | 4 | Four courts in a 2x2 block read from the air, but they are dark navy-green inside solid pale mint fence walls, no terracotta apron (the reference has green courts in a red apron); bare dark grey terrain around. Regression vs review 2 (after the "draw once from tennisCourts.ts" change). | Restore the red apron and a lighter green court, open mesh fence (transparent wire), paved surround. |
| 12 | Currie / Sports Complex | 3 | 2.5 | Dark red brick wings with stone bands and flat pale roofs read as an old athletic building, and the blue east stand against a big blank beige concrete wall is clear. The stone-framed entrance with inscription was not seen (lc). | Check the entrance face on Pine Avenue, break the blank concrete stand wall with bays. |
| 13 | James Administration | 3 | 3 | Grey stone, cornice, regular windows; dull but correct. | Entrance portico, roof silhouette. |
| 14 | Adams | 3 | 3 | Tan piers, dark windows, generic. | Cornice, corner stair tower. |
| 15 | Otto Maass | 3 (lc) | 2.5 | Tan stone with brown doors and arched windows at ground; trees hid most of it. | Arched entrance and window groups. |
| 16 | Wong | 3 | 2.5 | Concrete grid with brown double doors and dark window bands; the L-notch canopy reads as a black frame. Bare grey ground around. | Paved plaza, lighter frame colour. |
| 17 | Molson Hall | 3 | 3 | Dark red-brick slab with white bands, glass entry box; plausible, bland. | Roofline, end gables. |
| 18 | McConnell Hall | 3 | 3 | Same slab as Molson Hall, near-black red, at the athletic fields. | Differentiate wings and colour. |
| 19 | Wilson Hall | 3 | 2.5 | Dark red-brown brick with dark roof; the big overhanging roof slabs of review 2 look better. | Lighter brick. |
| 20 | Chancellor Day | 3 | 3 | Brown stone with red spires; a flat red slab still sits on top like a lid. | Pitched slate roof instead of the red slab. |
| 21 | Bishop Mountain Hall | 3 | 3 | Concrete drum with window bands, entrance box; bare grey ground. | Parapet, entrance canopy, lawn. |
| 22 | Faculty Club | 3 | 3 | Grey stone, dark roof with gabled dormers, pale entrance canopy; fine, plain. | Slate colour, porch columns. |
| 23 | Birks | 3 | 2.5 | Stone chapel box with arched amber windows, gabled porch; the roof is one flat untextured grey plane. The roof spike of review 2 is gone. | Slate texture and ridge, lancet windows. |
| 24 | McTavish pumping station | 3 | 3 | Cream stucco, slate hips, dormers, corner turrets; the real one is rough stone (reference). | Stone surface and darker tone. |
| 25 | Thomson House | 3 | 2.5 | Grey stone with a dentil parapet and door; flat roof. | Pitched roof, porch, chimneys. |
| 26 | Hosmer House | 3 | 2.5 | Red brick with stone trim and a dark roof now; fine. | Porch, quoins. |
| 27 | Meredith House | 3 (lc) | 3 | Small red brick block with quoins, behind trees. | Roof and porch. |
| 28 | Duggan House | 3 | n/a | Stone with round tower and black pyramid roofs; thin pale bars poke out of the eaves. | Remove the protruding bars. |
| 29 | Alice Graham House | 3 | n/a | Stone block with green roof and thin red bars sticking from the ridge. | Check the roof bars. |
| 30 | JKL Ross House | 3 | n/a | Tan stucco with a green belt course and stone quoins; plain. | Roof and entrance. |
| 31 | Rabinovitch House | 3 | n/a | Red brick with a curved bay, mostly hidden by neighbours. | Visibility. |
| 32 | Royal Victoria College | 3 | n/a | Dark red brick, white string courses, slate roof. | Gables and the real tower. |
| 33 | Ferrier | 3 | n/a | Long tan modern block, windows in bands. | Entrance and lighter fin colour. |
| 34 | Stewart Biology | 3 | n/a | Red brick with beige frame grid, pale ribbed hall beside it. | Roofline. |
| 35 | Three Graces | 3 | 3 | White basin with three pillar figures round a central blue column; reads as a fountain. | Distinct figure silhouettes. |
| 36 | Lady Meredith House | 3.5 | n/a | Red brick, slate roof with chimneys and gables; reads as a Victorian house. | Porch. |
| 37 | Education | 3.5 | n/a | Grey stone older block with slate hip, tan modern wing; plausible. | Entrance. |
| 38 | Libraries (McLennan + Redpath) | 3.5 | 3 | Redpath Library brick, slate and dormers read; McLennan is grey with orange windows and a dark ground floor. | Lighter McLennan base. |
| 39 | Leacock | 3.5 | 3.5 | Tan fin tower reads; the low wing has a flat green roof sheet; stray low stone curved walls on the lawn. | Setback, pitched low roof. |
| 40 | Burnside | 3.5 | 3.5 | Tall tower with deep piers and dark spandrels reads; no louvred top, tan podium. | Louvred top floors, paler concrete. |
| 41 | Schulich | 3.5 | 3.5 | Stone block, green copper cornice, arched amber windows (glowing by day). | Gate the glow to dusk. |
| 42 | Purvis | 3.5 | 3.5 | Beaux-arts stone with green string courses; the black plinth slab still sits at the base; terrain mound. | Remove the black plinth. |
| 43 | McCord Museum | 3.5 | 3.5 | Stone, pediment, dormers, reads. | Entrance portico. |
| 44 | Davis House | 3.5 | 3.5 | Red brick with quoins and stone base; reads. | Add roof detail. |
| 45 | Strathcona Anatomy | 3.5 | 3.5 | Cream stone, green fan gables, tall bays; huge bare grey ground in front. | Real arched gables, lawn. |
| 46 | Lower Field (with Redpath Hall and the Graces) | 3.5 | n/a | Lawn, fence, bare winter trees, path loop; reads in context, no rink in winter. | Winter rink (reference). |
| 47 | Douglas Hall | 4 | 3.5 | Red-brick wings, slate dormers and now the flat white west wing; reads like the aerial reference. Grey ground and stair ramp. | Lawn in the courtyard. |
| 48 | Roddick Gates | 4 | 4 | Curved colonnades, clock piers, brick walk; lamps lit in daylight. | Gate lamp glow to dusk. |
| 49 | Rutherford Physics | 4 | n/a | Grey stone four-storey, slate hip, wall dormers, pedimented portico; real face found (south-east side), hemmed in by Wong. Plausible Edwardian, not verified. | Ground colour. |
| 50 | McConnell Engineering | 4 | 4 | Tan piers, dark spandrels, plaza; matches the reference. | Plaza benches. |
| 51 | McIntyre | 4 | 4 | White drum with sunshade rings, brown cap, ribbed curved podium wall; dusk pink. | Cantilever block. |
| 52 | Macdonald Engineering | 4 | 4 | Cream stone gables, dormers, slate; reads. | Large arched gable window. |
| 53 | Macdonald-Harrington | 4 | 4 | Cream stone, rounded corner tower, arched windows, grey base. | Lion gate piers. |
| 54 | Morrice | 4 | 4 | Spire, pinnacles, dormers, gable; reads in winter and dusk. | Pointed entrance arch. |
| 55 | Molson Stadium | 4 | 4 | Blue east stand, red track, goalposts, press box, grey west stand. In winter the track and yard lines vanish under the snow and the field is a white blank. | Keep the track and lines visible through snow. |
| 56 | Redpath Hall | 4.5 | 4 | Front: gabled centre with big arched windows, pyramid tower, round turret, slate; matches the reference. | None critical. |
| 57 | Strathcona Music | 4.5 | 2.5 | Front now has the four-arch arcade with red banners and two doors, broad stair with cheek walls, central gable with chimneys, slate hips. The biggest improvement since review 2. | Orange arched dormers on the roof. |
| 58 | McCall MacBain | 4.5 | 4.5 | Ivy corner, navy sign, green-roofed neighbour, rings sculpture. | None. |
| 59 | Redpath Museum | 4.5 | 4.5 | Pediment, four columns, red banners, stairs, lamps; the floating roof plank of review 2 is gone. The back is a plain stone drum. | Detail the rear. |
| 60 | Arts Building | 5 | 5 | Cupola, flag, portico, spruces, flowerbed; perfect in summer, winter and dusk. | None. |

(Rows 28-34 are new since review 2 and have no earlier score.)

## Improved since review 2
Strathcona Music 2.5 to 4.5 (arcade, gable, stair). Redpath Hall 4 to 4.5. Douglas Hall 3.5 to 4 (white wing). Wirth 2 to 2.5, Wong 2.5 to 3, Wilson 2.5 to 3, Hosmer 2.5 to 3, Thomson 2.5 to 3, Sports Complex 2.5 to 3, Birks 2.5 to 3 (roof spike gone), Redpath Museum plank gone. Not improved: James McGill, Victoria, Falcon, Brown, Bronfman, Pulp and Paper, Trottier, Duff roof (worse). Regressed: Tennis courts 4 to 3.

## Visual defects found
- Floating or oversize geometry: Duff (huge green roof sheet and stepped grey gable beyond the footprint), Brown (black cantilever slab), Wirth lean-to roof, Chancellor Day red lid, Trottier long pale slab over the plaza, Duggan eave bars, Alice Graham ridge bars, Birks flat roof plane.
- Near-black: Brown, James McGill statue, Falcon plinth, Purvis plinth, Pulp and Paper, Trottier glass, McConnell/Molson Hall brick, McLennan ground floor.
- Bare grey ground patches: around Wong and Rutherford Physics, Trottier, Strathcona Anatomy (very large), Douglas, Bishop Mountain Hall, Brown, tennis surroundings, Purvis mound, Duggan, Alice Graham.
- Season: winter snow on roofs, ground and trees works; the Molson track and lines disappear under snow; slate and copper stay clear as designed; dusk windows glow well, but street lamps and arched windows (Schulich, Birks, Macdonald, Redpath Hall) also glow in broad daylight.
- Duplicates on one footprint: none found. Arts and arts-garden both name the Arts way but the garden draws only the flower bed, goalpost and urn. Tennis courts, athletics and statues are `needs`-only and stand beside their anchor buildings, not on them.
- Sunk buildings and z-fighting: none seen in the views taken (not an exhaustive scan).
- Logo, crest or flag: the red-and-white martlet flag on the Arts cupola is a deliberate owner exception (src/render/mcgillFlag.ts, SHOW_MCGILL_FLAG = true, decision of 2026-12-01), but it contradicts the brief's SEC-001 and McGill asks for authorisation; the flowerbed is a plain teardrop of red and white that still reads as crest colours from above; museum banners are plain red; the McCall sign is a plain navy panel. No other crest or flag seen.
- Camera-inside-building artefacts (floating pale beams and frames) only appear if the player's camera is inside a solid footprint; collision keeps the player out.

## Top 10 fixes
1. Statues: James McGill, Victoria and the Falcon need real silhouettes and non-black colours (three reviews running).
2. Duff Medical: pull the green roof sheet and the stepped gable inside the walls.
3. Brown: recolour from near-black and remove the black cantilever slab.
4. Tennis courts: restore the terracotta apron, lighter court green and an open fence (regression).
5. Bronfman: glazed band and stone piers instead of the blank slab with slits.
6. Wirth and Trottier: shrink the lean-to roof, remove the floating concrete slab, real mullions, paved plaza.
7. Bare grey ground: Strathcona Anatomy, Wong and Physics, Trottier, Douglas, Bishop Mountain, Brown (lawn or paving).
8. Gate lamp and arched-window glow to dusk and night only.
9. Pulp and Paper white arches; Chancellor Day red lid; Birks roof texture; Duggan and Alice Graham roof bars.
10. Molson Stadium winter: keep the track and yard lines visible; check the Currie entrance face and break the blank east-stand wall.

## Ten most visible OSM-named buildings still unbuilt (not in registry.ts)
Ranked by footprint x sqrt(height), discounted by distance from the campus centre; named, in the pack, not a registry replaces or needs. Coordinates in local metres.

1. 2020 University, way/21343738, h 102 m, 3940 m2, (248,-28).
2. Sherbrooke 680 (McGill University), way/372921057, h 83 m, 1417 m2, (184,-87).
3. Place Mercantile, way/264540705, h 92 m, 2110 m2, (151,-17).
4. 2001 University, way/81043163, h 80 m, 3294 m2, (290,-90).
5. Les Cours Mont-Royal, way/19898459, h 46 m, 6924 m2, (142,313).
6. F.A.C.E. High School, way/80253182, h 23 m, 6658 m2, (64,-284), next to Strathcona Music and RVC.
7. Genome Building, way/21341171, h 25 m, 1364 m2, (-317,-359), beside Rutherford Physics and Wong.
8. Pavillon S (upper campus), way/178823558, h 38 m, 3275 m2, (-511,-531).
9. McGill New Residence Hall, way/143174079, h 46 m, 1834 m2, (-34,-794).
10. Administrative Pavilion (A), way/178696357, h 21 m, 2824 m2, (-461,-486).

Also unbuilt and notable: Complexe les Ailes (way/19897702, 8852 m2, h 49 m), Maison Manuvie (115 m), Tour Bell Media (125 m), Tour KPMG (146 m), Pavillon H, Pavilion F/C/R, McConnell Winter Stadium, University Hall Residence, Peterson Hall, Donald E. Armstrong Building.
(Review 2's list is now partly built: Royal Victoria College, Ferrier, Education, Stewart, Rutherford Physics.)
