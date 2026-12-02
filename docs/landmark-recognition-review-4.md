# Landmark recognition review 4 (blind, 2026-12-02)

Fourth independent read-only review on main (66 landmarks): no regressions from the triangle trim; the ground fix removed the grey patches but paved plazas near buildings now read as lawn; near-black flat roofs are the largest visible defect. Scores 1-5 as a McGill student naming it without a label. Supersedes reviews 1-3. Screenshots stay local (gitignored).


Branch review/recognition-4 from origin/main (703b5cc, 79 registry entries, Beatty Hall included). No source edited, nothing committed. Screenshots (gitignored): `.claude/worktrees/agent-ae8ac168a32978b18/artifacts/review4/` : `ring/` (up to 8 bearings per landmark, camera 2 m, only poses 3 m clear of every footprint and with a footprint-free sight line), `sheets/` and `sheets_st/` (contact sheets), `elev/` (elevated 135/315 for every landmark), `newb/` (elevated 3/4 of the new buildings), `ground/` (ground-fix checks), `reps/` (10 landmarks in winter-snow and dusk), `statues/`, `misc/`. Dev server, `__sim.lookFrom`, summer/day/clear unless named. Scores 1-5 = would a McGill student name it with no label (lc = low confidence, mostly hidden by trees or shot only close up).

Method caveat: the ring helper centres on the footprint bbox of `replaces`/`needs`. For landmarks that only `need` a neighbour (Molson Stadium needs the Neuro relation, Tennis courts / Molson Hall / McConnell Hall / Athletics / Falcon / Queen Victoria / Three Graces / James McGill) the ring frames the neighbour, so those were re-shot at hand-picked poses (statues, Molson aerials) or judged from aerials.

## Part 1 : what the triangle trim did (items 1)

Trim commits: quoins as single front quads (2ca6c64), sills/hoods as front+top (089efaf, 5981a12), PERF-503 buried faces (5de871a), compared on Arts, Burnside, Duff, Strathcona, Redpath Museum, James Administration against the private references.

- Arts: quoins at the corners still alternate long/short and read from 4 m and 15 m (ring `arts__45`, `arts__90`); window sills and pediment hoods read; entrance steps, portico and green cupola intact. No holes. Same grade as review 3 or better.
- Redpath Museum: pale quoin stack at the corner reads (`redpath-museum__0`, `__90`), banners, pediment, steps fine. No holes.
- James Administration: sills and cream string course read at close range; quoins fine; roof is an unlit dark lid. No missing faces seen.
- Duff: grey stone with cream quoin blocks at the corner reads (`duff-medical__0`); the green hip roof is now inside the wall line (fixed since review 3), but still one flat saturated green plane.
- Strathcona Anatomy: cream stone, green fan gables, stone window piers; no missing faces; the stone is tan where the reference is grey (colour, not the trim).
- Burnside: deep piers, dark spandrels, entrance canopy fine; still no louvred top storey as in the reference.
- Seen only at grazing angles: sill ends (20-28 cm) are open; I could not see a hole from any of the 8 bearings x 79 landmarks. Verdict: no visible regression from the trim. One caveat: single-quad quoins vanish edge-on (they are 10 cm proud), so at 3/4 views the corner stack looks like a printed pattern, not blocks. Acceptable.

## Part 2 : the ground fix (item 2)

The 30 m verge turns unmapped ground near any building or landmark into lawn (summer) or snow (winter), roads/paths/paving draw over it.

- Net effect is strongly positive: the bare grey-gravel look is gone around Strathcona, Wong, Trottier, Brown, Douglas, Bishop, Tennis (all shots in `ground/`, `reps/`), and winter is convincingly snowy (`reps/*-winter.png`).
- Regressions (paved/hard ground now green): Trottier plaza (benches and the pale slab sit on grass, `trottier__135`, `ground/trottier.png`); Wong forecourt (`ground/wong.png`, grass between footpaths); McConnell Engineering plaza and the lane between it and Burnside; University Centre forecourt and its loading bay (`ground/univ-centre.png`); the Strathcona/Rutherford parking area (`ground/strathcona-parking.png`) is lawn with a few paths; Cours Mont-Royal podium frontage is lawn. The Arts forecourt and Roddick Gates avenue are fine because OSM maps them (Gates avenue is brick path through lawn, correct).
- Not wrong but worth knowing: lawn also fills every gap between downtown towers on University Street (reads as parkland, OK).
- Suggested fix: keep the verge but exclude a 8-12 m band in front of the entrance face of buildings tagged `building=university` that have a mapped `highway=footway` ring around them, or paint the plaza rectangles as paving in the landmark files (Trottier, Wong, McConnell, University Centre).

## Part 3 : improved / regressed vs review 3

Improved: Brown (black slab gone, now red brick with stone bands: 2 -> 3.5), Bronfman (glazed bands, entrance doors: 2 -> 3), Wirth (mullion rhythm, roof inside the walls: 2.5 -> 3), Duff (roof inside walls, no ziggurat: 2 -> 3.5), Pulp and Paper (arches seated on the slope, no white backing: 2.5 -> 3.5), Birks (hip roof, no spike: 3 -> 3.5), James McGill statue (verdigris standing figure on a grey plinth: 1.5 -> 3), Queen Victoria statue (seated figure on throne on tiered pedestal: 1.5 -> 3), Falcon (one wing, lighter green, still dark plinth: 2 -> 2.5), University Centre (brick/stone grid with canopy: 2.5 -> 3), Strathcona Music (red arch banners now read: 3 -> 4), Arts (3.5 -> 4.5), ground everywhere.
Regressed or unchanged: none that I could trace to the trim. Unchanged from review 3: Purvis black plinth, Leacock flat green low roof, Trottier near-black spandrels, Chancellor Day red lid.
New defects found this time: near-black flat roof lids (see part 5), Wong cantilever reads as a white/tan floating wedge, Leacock low roof is snow-free bright green in winter.

## Part 4 : new buildings (item 3) : distinct and consistent?

- Downtown towers: 2020 University (tan/blue banded with navy podium), 2001 University (blue glass, thin amber lines), Place Mercantile (stepped blue glass), Sherbrooke 680 (blue glass with gold lines): four different massings and tones, not interchangeable with the procedural boxes next to them. Consistent with each other. 2001 and 680 are both pale blue glass with amber lines, near-twins; give one a darker/greener glass.
- Genome: flat teal-blue curtain-wall box with a deep dark roof lid, few lit windows; reads as a lab block but anonymous.
- Les Cours Mont-Royal: buff stone slab with rusticated base, black roof lid, small roof box: reads as a department-store block; right tone for the neighbours.
- New Residence Hall: pale tower, blue-glass panes in square grid; distinct from Burnside; correct.
- Pavillon S, Administrative Pavilion, Neurological Institute: three cream/grey-stone hospital slabs with near-black flat roofs. They are distinct in plan (MNI has the notched courtyard, Pavillon S the long ribbon, Admin the bent front) but identical in colour and roof; from the street they blur together.
- Royal Victoria College: dark red brick, white string courses, slate mansard with dormers, two green conical turrets: now recognizable (3 -> 4).
- Ferrier: tan modern block, black roof with plant boxes; plain but credible.
- Education: grey-stone old block with slate hip plus tan modern wing; reads.
- Stewart Biology: red brick with beige frame grid, a dark-maroon tall tower; reads as 1960s lab.
- Rutherford Physics: grey stone block, slate roof, dormers, pedimented entrance portico: good (3.5).
- McCord: stone, pediment, slate mansard dormers: reads.
- Faculty Club: grey stone with portico, dark mansard dormers: plausible.
- University Centre: brick and stone grid, canopy: bland but fits.
- Molson Hall and McConnell Hall: the same red-brick 7-storey slab with white bands and a cream entrance box; differ only in length. Bishop Mountain Hall: grey drum with window bands, entrance box, lawn now: reads.
- Statues: see table. Both read as statues now but are small and blocky; James McGill shows no hat or cane from the low pose I used.

## Part 5 : defects (item 4)

- Duplicates/overlaps: `arts` and `arts-garden` both `replaces` way/21340756 (intentional, garden only). No other shared `replaces`. Landmarks that only `need` a neighbour share its bbox (Molson Stadium / Neurological Institute relation/15982217; Tennis courts / Molson Hall; Athletics / McConnell Hall; Queen Victoria / Strathcona Music; Three Graces / Lower Field / Redpath Museum). I first suspected the stadium sat inside the Neuro footprint; the aerials (`misc/molson-aerial-*.png`) show they are separate and correct.
- z-fighting: none seen. Sunk buildings: none seen.
- Near-black roofs: the flat roof lids on Cours Mont-Royal, Pavillon S, Administrative Pavilion, Neurological Institute, Trottier, Wong, Genome, Ferrier, Stewart, RVC annex read as black voids from any elevated view (`newb/*.png`, `ground/trottier.png`, `elev/duff-medical__elev135.png`). Lighter grey-brown tar-and-gravel with a tone variation would fix it at no triangle cost. Other near-black: Pulp and Paper walls (blue-black stone), Falcon plinth, Purvis plinth slab, Trottier dark spandrels, McIntyre's blue-black glass band.
- Floating or odd slabs: the pale wedge beside Wong (white triangle in `ground/wong.png` and `newb/rutherford.png`), the Wong cantilever (tan floating box in `strathcona__225` and `wong__225`), thin pale beams over the Queen Victoria pedestal path (`statues/queen-victoria__270`, a floating frame piece near Strathcona Music) and thin pale bars across the Roddick Gates view (`ring/roddick-gates__180`, `__225`): verify these are real geometry and not camera-adjacent artefacts.
- Dark unshaded stone retaining blocks around the Leacock lawn (`ring/leacock__90`) look near-black grey.
- McGill logo/crest risk: (a) `SHOW_MCGILL_FLAG = true` draws a red-and-white dancetty/martlet flag on the Arts cupola (owner decision of 2026-12-01 in `.tasktree/details/decisions/mcgill-flag.md`; this is the only logo-like asset and is not McGill's permission); (b) the Arts garden is a red teardrop with a white inner teardrop and red dots, which reads as a pizza or a red-and-white seal from above (`misc/arts-garden-top.png`). No shield, crest or lettering found elsewhere. The three downtown towers carry no signage.
- Black ellipses on the Lower Field lawn seen once from the Gates aerial (`ground/gates-avenue.png`): not found in the later Lower Field aerials; probably tree shadows, low confidence.

## Table, weakest first (1-5)

| # | Landmark | Score | Rev3 | What I saw | Top fix |
|---|---|---|---|---|---|
| 1 | The Falcon | 2.5 | 2 | Dark green stacked pole with one wing on a black plinth; reads as a totem from 12 m. | Two wings, tail, beak; light grey plinth. |
| 2 | Purvis | 2.5 | 3.5 | Beaux-arts stone with green string courses but the black wedge plinth slab is still there and stands out. | Remove the black plinth, use terrain/stone. |
| 3 | Wong | 2.5 | 3 | Tan grid block, brown double doors; a white wedge and tan cantilever float beside it from 3/4; lawn instead of plaza. | Colour/shrink canopy, paved plaza. |
| 4 | Trottier | 2.5 | 2.5 | Dark slab, near-black spandrels, pale blue ground band, black roof lid; lawn plaza with benches. | Lighter spandrels, paved plaza, roof tone. |
| 5 | Leacock | 3 | 3.5 | Tan fin tower reads, but the low wing is a bright flat green sheet (snow-free in winter) and dark retaining blocks litter the lawn. | Pitched or grey roof that takes snow; lighter retaining walls. |
| 6 | Genome | 3 | n/a | Teal curtain-wall box, dark lid, few lit windows; anonymous. | Entrance, mullion rhythm, roof plant, tone variety. |
| 7 | Pavillon S | 3 | n/a | Long buff ribbon-window wing, black roof; same palette as its two neighbours. | Roof colour, a distinct end gable or colour. |
| 8 | Administrative Pavilion | 3 | n/a | Grey-stone bent block with grey slate attic band, black lid. | Roof colour, slate attic gables. |
| 9 | Neurological Institute | 3 | n/a | Grey stone, courtyard notch reads from the air; black lid; no tower or copper roofs (header says so). | Central tower, green hip roofs. |
| 10 | Molson Hall | 3 | 3 | Red-brick slab, white bands, cream entrance box. | Roofline, different tone from McConnell Hall. |
| 11 | McConnell Hall | 3 | 3 | Same slab as Molson Hall, beside the field. | Vary wings, gable ends. |
| 12 | University Centre | 3 | 2.5 | Brick/stone grid with canopy, lawn forecourt. | Paved forecourt, stronger entrance. |
| 13 | Ferrier | 3 | 3 | Long tan block, black roof with plant boxes, ground canopy. | Fin colour, roof tone, entrance. |
| 14 | Faculty Club | 3 | 3 | Grey stone, porch, dark dormered mansard; plain. | Columned portico, slate colour. |
| 15 | Stewart Biology | 3 | 3 | Red brick, beige frame grid, maroon tower, pale hall. | Roofline, tower top. |
| 16 | Adams | 3 | 3 | Tan piers, dark windows, generic. | Cornice, stair tower. |
| 17 | Otto Maass | 3 (lc) | 3 | Tan stone, brown doors, trees hide it. | Arched entrance. |
| 18 | Bishop Mountain Hall | 3 | 3 | Grey drum, window bands, entrance box, now on lawn. | Parapet, canopy. |
| 19 | Libraries (McLennan/Redpath) | 3 | 3.5 | Redpath brick/dormers read; McLennan grey, orange windows by day. | Lighter McLennan base. |
| 20 | Chancellor Day | 3 | 3 | Brown stone, red spires; flat red lid. | Pitched slate roof. |
| 21 | Wilson Hall | 3 | 3 | Dark brick, dark roof. | Lighter brick. |
| 22 | Hosmer House | 3 | 3 | Red brick, stone trim, porch box. | Porch, quoins. |
| 23 | Thomson House | 3 | 3 | Grey stone, dentil parapet; flat roof. | Pitched roof, chimneys. |
| 24 | Duggan House | 3 | 3 | Stone with round tower; fine. | Tower roof tone. |
| 25 | Alice Graham, JKL Ross, Rabinovitch, Meredith, Angus McIntyre, Forget, Reid Wilson, Beatty (lc, seen close only) | 3 | 3 | Small houses; Forget (mansard, dormers, bay) and Beatty reads best. | Visibility, roof detail. |
| 26 | Davis House | 3.5 | 3.5 | Red brick, quoins, stone base. | Roof detail. |
| 27 | Lady Meredith House | 3.5 | 3.5 | Victorian brick/slate. | Porch. |
| 28 | Pulp and Paper | 3.5 | 2.5 | Dark stone, arches seated on the slope, no white backing; walls near blue-black. | Lighten the stone slightly. |
| 29 | Birks | 3.5 | 3 | Stone chapel box, amber lancet-ish windows, hip roof; clean. | Slate texture. |
| 30 | Brown | 3.5 | 2 | Red brick with stone bands; no black slab; fits neighbours. | Entrance canopy. |
| 31 | Bronfman | 3 | 2 | Tan clad block with glazed bands and brown doors; no longer a garage. | Stone piers, canopy. |
| 32 | Wirth / New Music | 3 | 2.5 | Grey block, window rhythm, glass wedge, roof inside walls. | Glass wedge colour. |
| 33 | Queen Victoria statue | 3 | 1.5 | Seated verdigris figure on tiered pale pedestal by the Strathcona Music wall. | Veil/sceptre, taller pedestal. |
| 34 | James McGill statue | 3 | 1.5 | Standing verdigris figure on grey plinth in the lawn; no hat or cane visible from low. | Larger hat and cane. |
| 35 | Tennis courts | 3 (lc) | 3 | 2x2 block of green courts with fence (seen in `misc` and Molson Hall ring); no red apron. | Red apron, open mesh. |
| 36 | Three Graces | 3.5 | 3 | White basin with three figures, fountain read from `misc/lf-aerial.png`. | Figure silhouettes. |
| 37 | Currie / Sports Complex | 3.5 | 3 | Brick wings, blue east stand, running track; entrance not rechecked. | Pine Ave entrance, break blank wall. |
| 38 | Molson Stadium | 4 | 3.5 | Turf, red track, blue east stand, curved stands read strongly from the air. | Winter rink or snow lines. |
| 39 | Douglas Hall | 4 | 4 | Red-brick wings, slate dormers, lawn courtyard now. | none. |
| 40 | McTavish pumping station | 3.5 | 3 | Cream stucco, slate hip with dormers and turrets; long. | Stone surface. |
| 41 | Education | 3.5 | 3.5 | Grey stone block, slate hip, tan wing. | Entrance. |
| 42 | University 2001 | 3.5 | n/a | Pale blue glass tower, thin amber lines. | Differ from 680. |
| 43 | Sherbrooke 680 | 3.5 | n/a | Blue glass, gold lines. | Darker glass. |
| 44 | Place Mercantile | 3.5 | n/a | Stepped blue-glass tower with dark crown. | Fine. |
| 45 | University 2020 | 3.5 | n/a | Tan/blue banded tower on navy podium. | Fine. |
| 46 | Cours Mont-Royal | 3.5 | n/a | Buff stone rusticated base, black lid, roof box. | Roof tone. |
| 47 | New Residence Hall | 3.5 | n/a | Pale tower with blue panes. | Fine. |
| 48 | Strathcona Anatomy | 3.5 | 3.5 | Green fan gables and tall bays; stone tan not grey; lawn now. | Grey stone colour (reference). |
| 49 | Harrington | 4 | n/a | Cream stone, carved entrance, arched windows. | Fine. |
| 50 | Macdonald Engineering | 4 | n/a | Cream/grey stone, balcony, red door, dormers. | Fine. |
| 51 | Mccall MacBain | 4 | n/a | Ivy stone corner, matches the street photo. | Fine. |
| 52 | Rutherford Physics | 3.5 | n/a | Grey stone, slate roof, dormers, pedimented portico. | Fine. |
| 53 | McCord Museum | 3.5 | 3.5 | Stone, pediment, dormers, reads. | Portico. |
| 54 | Royal Victoria College | 4 | 3 | Red brick, slate mansard, dormers, green turrets. | Real tower. |
| 55 | Schulich | 3.5 | 3.5 | Stone block, green cornice, arched windows. | Glow only at dusk. |
| 56 | James Administration | 3.5 | 3 | Grey stone, cream string courses; dull; dark roof. | Portico, roof. |
| 57 | Redpath Library/ Hall | 4 | 4 | Brick, slate pyramid roof, tower. | none. |
| 58 | Morrice | 4 | 4 | Gothic tower, slate, dormers, snow reads. | none. |
| 59 | McIntyre | 4 | 4 | Drum on podium with blue glass wing, reads at once. | Louvres. |
| 60 | Burnside | 4 | 3.5 | Tall tower, deep piers, lit ground lamps; no louvred top. | Louvred top floors. |
| 61 | Roddick Gates | 4.5 | 4 | Curved colonnades, clocks, black railing. | Check pale bar. |
| 62 | Redpath Museum | 4.5 | 4 | Pediment, columns, banners, steps. | none. |
| 63 | Strathcona Music | 4 | 3 | Castle front, arcade, red banners. | Banner colour tone. |
| 64 | McConnell Engineering | 4 | 3.5 | Tan fin tower, slate podium. | Podium detail. |
| 65 | Arts | 4.5 | 4.5 | Cupola, portico, green roofs, quoins; best on campus. | Flag/garden risk, see part 5. |
| 66 | Lower Field | 4 | 3.5 | Lawn, fence, goalposts, fountain, snow. | Winter rink. |

(Houses and the Neuro/Genome rows for items shot only briefly are marked lc; every landmark with a non-empty footprint was shot at 8 ring bearings plus elevated 135/315.)

## Ten most visible OSM-named buildings still unbuilt (not in registry.ts)

Rank = footprint x sqrt(height), discounted by distance from the campus centre; named, solid, not a `replaces`/`needs` id.

1. Complexe les Ailes, way/19897702, h 49 m, 8852 m2, (354,55).
2. Fine Arts Core Education (F.A.C.E.) High School, way/80253182, h 23 m, 6658 m2, (64,-284), beside Strathcona Music.
3. Maison Manuvie, way/19911399, h 115 m, 3607 m2, (185,228).
4. Tour Bell Media, way/81100456, h 125 m, 3306 m2, (215,166).
5. Tour KPMG, way/19906743, h 146 m, 2141 m2, (355,-42).
6. Dominion Square Building, way/19906642, h 47 m, 4219 m2, (255,393).
7. Campus1MTL, way/340045979, h 71 m, 2841 m2, (322,-360).
8. Le 500, way/81043165, h 82 m, 2176 m2, (271,-270).
9. Maison Alcan, way/115790301, h 30 m, 3797 m2, (-112,356), the 30 m block south of the Cours, next to the Roddick-gates axis.
10. La Tour Union, way/81043166, h 50 m, 2653 m2, (332,-147).
Campus-relevant next after those: Pavillon H (way/178823559, (-485,-406)), Pavilion R/F/C (-584,-496 / -604,-619 / -548,-542), Hotel Omni Mont-Royal, Tour Banque Laurentienne, Tour BNP. In McGill terms the most missed are F.A.C.E. (next to Strathcona Music), the Pavillon H/F/C/R group on the upper campus, and the downtown blocks east of University Street.

## Top 10 fixes (ranked by recognition gain per effort)

1. Lighten every flat roof lid (default dark #22222f to a warm grey/tar-and-gravel with tone variation): Cours, Pavillon S, Admin, Neuro, Trottier, Wong, Genome, Ferrier, Stewart, RVC annex. Biggest visible defect from any aerial or hill view; no triangle cost.
2. Remove the Purvis black plinth wedge; give the Falcon wings, a tail and a grey plinth; add hat and cane to James McGill.
3. Pave the plazas in front of Trottier, Wong, McConnell Engineering and University Centre (paving areas or an entrance-face exclusion in the 30 m verge).
4. Wong: replace the white wedge/cantilever with a stone-coloured canopy that sits on the walls.
5. Leacock: swap the flat green low roof for a pitched or grey one so it takes snow; lighten the dark retaining blocks.
6. Differentiate Molson Hall and McConnell Hall (wing lengths, gables, brick tones) and Pavillon S / Admin / Neuro (colour, roof).
7. Arts garden: change the red teardrop with white inner teardrop (reads as a pizza/seal) to a green-and-flower bed; decide the Arts flag question with the owner (it is the only logo-like asset).
8. Burnside louvred top storeys; Strathcona Anatomy grey stone (tan now); Trottier lighter spandrels.
9. Build F.A.C.E. High School and the Pavillon H/F/C/R group (largest named unbuilt blocks next to existing landmarks), then Maison Alcan and Complexe les Ailes.
10. Chancellor Day pitched roof; Birks slate texture; Tennis courts red apron; verify the thin pale beams at the Gates and Queen Victoria poses are real geometry.
