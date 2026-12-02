# Landmark swarm progress (overnight run, 2026-12-02)

Running log of the landmark reconstruction swarm in Brik's lane: what is on `main`, how it was checked, what is still approximate, and what is open. Newest status at the top. Another seat (JayDbb, `FEAT-215`) builds landmarks in parallel; where both built the same place, `main` keeps his version until a screenshot comparison says otherwise (see "Overlaps").

## Where the night ended (2026-12-02, about 06:30)

Five blind recognition reviews ran on `main` (`docs/landmark-recognition-review.md` to `-5.md`); each fed the next wave of fixes.

- **Blind photo matching (review 9, last):** 14 hits, 2 near-misses (Harrington, McTavish), 0 misses of 16 under a strict protocol (guesses written before the references were opened); review 8 was 10 / 5 / 1. Part of Strathcona Music's gain is a better viewpoint (the courtyard side).
- **Blind photo matching (review 6):** 10 hits, 2 near-misses (Morrice, Macdonald Engineering; both reworked afterwards), 0 misses of 12; Anatomy and Redpath Hall, the misses of review 5, now read. Review 5 had 12 of 14.
- **Blind photo matching (review 5):** 12 of 14 summer renders matched the owner's reference photos after re-rendering from sensible poses (10 on the first pass; three of the four non-hits were bad camera poses), 5 of 6 in winter. Miss: Strathcona Anatomy (rebuilt afterwards from the photo); near-miss: Redpath Hall (round arches, heavier tower; rebuilt afterwards). The reviewer knew which buildings were in the set because it listed the photo names first.
- **Scores:** Arts and Redpath Museum 5, McCall MacBain 4.5, Strathcona Music 4.5 (was 2.5), McIntyre and McConnell 4. Weakest at review 4: the statues (now readable but blocky), Wong, Trottier, Leacock's low wing, Genome, the pavilions.
- **Budgets:** the PERF-503 landmark set ceiling (236,000) holds with about 225k used; every new building is in the minor tier (2,700), the Neurological Institute in the medium tier. Nothing was raised to make a run pass.
- **Final full suite (10:44, main after wave 15):** 188 of 189 files, 1,393 of 1,394 tests; the one failure is `tests/server-gateway.test.ts` presence (multiplayer, JayDbb's lane; the presence message gained a fourth field and the test expects three).
- **`npm run smoke` on the integrated tree (10:54, first run of the night, machine load about 23, so timing-sensitive items may be inflated): 79 ok, 12 FAIL, not fixed and no limit raised:** draw-call limits (route peak 165 against 149; near landmarks 128 to 167 against 146, for example libraries 167, gates 157, burnside 159, mcintyre 155; quality presets 145 to 161), three 'every art pixel is 2x2 / 3x3' checks (about 220k uneven pixels), the HUD time and weather preset checks and French controls leaving space for attribution (interface moved by ART-119), and 'camera pulls in against a wall behind (3.17 m)'. Earlier worker smoke runs on the unmodified base `8493fbe` already failed the draw-call limits (for example arts 132, gates 151), so the limits predate this run, but the numbers have grown since (more landmarks, trees, the sports snow layer, ring loading); someone has to measure, find the draw-call sources and either cut them or raise the limits with reviewer approval and numbers below SPEC's 450.
- **Full suite (earlier):** green at 08:09 on main (179 files, 1,339 tests) after the ART-119 test repairs, the Hall drum clearance and the Molson stair channels.
- **Not verified:** `npm run smoke`, real Intel/NVIDIA frame times (no GPU here), the winter rink in summer, the Wong forecourt paving, the tour texts by a native speaker. All photos are third-party and local only.

Open for whoever continues:
1. Redpath Hall: the tower sits on the right of the gable but in the owner's photo it is on the left (layout of an earlier approximation); lit panes still show on its bay in daylight.
2. Statue silhouettes (James McGill, Queen Victoria, the Three Graces read as blocks); The Falcon stays as built (winged figure, R. Tait McKenzie 1951 per its provenance) pending someone checking the real sculpture.
3. Unbuilt, mostly downtown towers outside the core campus: Complexe les Ailes, Maison Manuvie, Tour Bell Media, Tour KPMG, Dominion Square Building, Campus1MTL, Le 500, Maison Alcan, La Tour Union.
4. Paving: pave/lawn edges are stair-stepped; University Centre has no plaza paver pattern.
5. Ivy on McCall MacBain House is baked colour and cannot follow the seasons; mapped street trees hide its corner from the usual approach.

## On main

| Landmark | Files | Notes |
|---|---|---|
| McCall MacBain House (Sherbrooke and McGill College corner, `way/340041669`) | `mccall.ts` | Four-storey stone block under ivy, corner doorway, granite planter, plain navy sign (no logo), rings sculpture, glass link, neighbour with copper mansard. Ivy is baked colour, so it does not follow the seasons. |
| Forbes Field, Rutherford pitch, McTavish pumping station | `forbes.ts`, `rutherford.ts`, `mctavish.ts`, `athletics.ts`, `sportsfield.ts` | Station replaces `way/21340755`. The swarm's tennis court model was dropped when the other seat's `tennisCourts.ts` (shared numbers with the game) landed, to avoid drawing the courts twice. |
| Redpath Hall (new), Redpath Museum and Morrice Hall detail | `hall.ts`, `museum.ts`, `morrice.ts`, `redpath.ts` | Museum: banners (no lettering), Corinthian capitals, palmette and scrolls, ivy on cheek walls. Hall: slate pyramid tower, rounded bay, arched gable. |
| Arts garden, Roddick Gates stone, Arts dome colour, Lower Field goalpost | `artsGarden.ts`, `arts.ts`, `gates.ts` | The garden bed is a plain teardrop: crests and shields are forbidden (SEC-001). |
| Macdonald Engineering and Strathcona Anatomy detail | `macdonald.ts`, `strathcona.ts`, `thrift.ts` | Pale patchwork stone; beige tall bays with green copper edge. |
| Currie Gymnasium (McGill Sports Complex) and Douglas Hall | `currie.ts`, `douglas.ts`, `athleticsFrame.ts`, `clip.ts` | Frame constants come from the stadium pitch quad (`way/166433461`). |

## Waves 2 and 3 (also on main)

| Change | Files | Notes |
|---|---|---|
| McConnell, McIntyre, Burnside replaced by the swarm's versions | `mcconnell.ts`, `mcintyre.ts`, `burnside.ts` | Chosen after side-by-side screenshots against the reference photos; landmark triangles dropped 244.7k to 233.2k. JayDbb's versions are in git history. |
| Macdonald-Harrington, Strathcona Music, Molson stadium replaced | `harrington.ts`, `strathconaMusic.ts`, `molson.ts` | Same reason; his goal posts kept. Royal Victoria College (`way/46867133`) draws as a generic building again. |
| Redpath library wing: duplicate bell tower removed | `libraries.ts` | The slate pyramid tower is Redpath Hall's (`hall.ts`). Library dormers got slate cheeks. |
| Macdonald Engineering | `macdonald.ts` | Red door, larger arched gable windows, paler mottled stone. Gables still not stepped. |
| McCord Stewart Museum, Faculty Club, University Centre | `mccord.ts`, `facultyClub.ts`, `universityCentre.ts` | No photos exist for them; massing from public knowledge, marked approximate. |
| Molson Hall, McConnell Hall, Bishop Mountain Hall; snow over the stadium, courts and pitches in winter | `molsonHall.ts` family, `residenceBlocks.ts`, `layers/sportsSnow.ts` | Winter layer lays a pale sheet over the track and lines while snow covers the ground. |
| Global look: daytime window glow, snow on slate roofs, dark hillside faces near landmarks, ring glyph on carved panels | `windowLight.ts`, `lighting.ts`, `layers/roofSnow.ts`, `layers/ground/walls.ts`, `ornament.ts` | Window glow now follows the light level (was always on). Snow on slate down to about 63 degrees. |
| McCall MacBain ivy, Leacock glazing, library dormers | `mccall.ts`, `leacock.ts`, `libraries.ts` | Leacock's black slab was a winding bug (panes faced inward and were culled). |

| Wave 4: Royal Victoria College, Ferrier, Rutherford Physics, Faculty of Education, Stewart Biology | `royalVictoria.ts`-family files, `education.ts`, `stewart.ts`, `campusShared.ts` | Plans and heights from the pack; massing and colours approximate (no photos). Rutherford Physics is the most likely to be wrong (real roofline and entrance unknown). |
| Weak-item fixes after review 2 | `currie.ts`, `leacock.ts`, `libraries.ts`, `mcintyre.ts`, `tennisCourts.ts` | Currie's front and Strathcona Music's arcade already matched the photos; the review had framed the wrong face. Leacock's ridge slab was the plank behind Redpath Museum. Lighter McLennan base and McIntyre podium. |
| Tennis courts drawn once | `athletics.ts`, `tennisCourts.ts` | The other seat's `tennisCourts.ts` (shares its numbers with the game) is the model; the swarm's `tennis.ts` was removed because both were built on the same pitch. |
| FEAT-225 snowman and campus tour (`src/winterfun/`) | `feature.ts`, `tour.ts`, `snowman.ts`, `strings.ts` | Verified in headless Chrome and approved by an independent reviewer; stays `[Q]` until REL-001. Seven minor follow-ups from the review are fixed. |

| Waves 5 and 6: fixes to the weakest buildings after review 3 | `tennisCourts.ts`, `universityCentre.ts`, `currie.ts`, `brown.ts`, `bronfman.ts`, `wirth.ts`, `duff.ts`, `pulpPaper.ts`, `birks.ts`, `jamesMcGill.ts`, `victoria.ts` | Statues now read as figures; Duff's roof built from the real outline; Pulp and Paper arches as stone arches; Birks hip roof. The Falcon stays as JayDbb built it (its provenance says R. Tait McKenzie 1951; a bird was my mistaken instruction). |
| Ground: unmapped ground within 30 m of buildings reads as lawn or snow | `layers/ground/terrainMaterial.ts` | Cause of the grey patches: the terrain shader painted lawn only where an OSM green area exists. Side effect to watch: a paved plaza with no mapped paving now reads as lawn. |
| Triangle trim (about 30k) | `ornament.ts` (quoins as one quad), `kit.ts` (`Kit.sill`), `stonework.ts` | Landmarks 237,337 to 207,507; the PERF-503 ceiling of 236,000 is unchanged. |
| Downtown towers: 2020 University, 2001 University, Place Mercantile | `downtownTower.ts` and three files | About 2.0k to 2.7k triangles each, approximate (no photos). |
| Genome, Les Cours Mont-Royal, New Residence Hall, Pavillon S, Administrative Pavilion A, Neurological Institute | `campusBlock.ts` and six files | The Neurological Institute (multipolygon with a courtyard) is in the medium tier. |

| Wave 15: scene polish and photo details | `layers/ground/terrainMaterial.ts`, `props/trees.ts`, `hall.ts`, `hallwork.ts`, `morrice.ts`, `harrington.ts`, `data/props-placement.json` | Lower Field lawn tone blotches and worn desire lines, rink ice and shadow contrast, thinner tree trunks with irregular crowns; Redpath Hall tower taller (apex 49 m), 11-facet bay, larger round-arched gable windows and a Rue McTavish sight face; Morrice three-order pointed entrance arch and green-copper dormers; Harrington one grey-beige stone. |
| Wave 14: fixes from review 9 | `mccall.ts` (neighbour walls drawn from the ground), `harrington.ts`, `mctavish.ts`, `strathconaMusic.ts`, `artsGarden.ts`, `gates.ts`, `layers/ground/rink.ts` | Harrington in one pale grey stone with arched upper windows, heavier cornice and a taller corner bay; McTavish roofs follow the aerials (square-ended hips and pyramid towers, no conical towers); Music gets oriel bays and a crow-stepped east gable; the Arts bed is irregular planting (no stripes or rings); the two basins that the owner's Gates photo does not show are gone; rink boards white with a wider loop. McCall's invisible wall was a deleted wall line on the stone neighbour. |
| Wave 13: fixes from review 8 | `layers/sportsSnow.ts`, `layers/ground/rink.ts` and `terrainMaterial.ts`, `footings.ts`, `douglas.ts`, `mccall.ts`, `props/trees.ts`, `props/instances.ts`, `props/scene.ts` | Snow cover on the courts, Forbes, the Rutherford pitch and the Molson field; rink computed in the shader (no stray red dashes), thin pale rail with a red kickboard and a clear cleared loop; house plinths and bays footed to the terrain; Douglas's south wings roofed over their own walls; McCall's rear wing in stone with denser ivy; rounded tree crowns with raised bases, spruce cones and size jitter. |
| Wave 12: review 7 leftovers | `citadelle.ts`, `sherbrooke680.ts`, `adams.ts`, `james.ts`, `davis.ts`, `hosmer.ts`, `meredith.ts`, `ladyMeredith.ts`, `meredithStables.ts`, `pine1140.ts` | Citadelle crown and glass columns, Sherbrooke 680 canopy, Adams lobby and canopy, James stepped gable; house frames and datums corrected (roofs on rotated buildings, a reversed front wall, 1140 Pine buried 5 m), each house distinct in roof, colour and porch. `tests/art-tokens.test.ts` compares resolved colours. |
| Wave 11: fixes from review 7 | `downtownTower.ts` and three towers, `wong.ts`, `administrativePavilion.ts`, campus blocks, `duff.ts`, `houseRoofs.ts` and seven houses, `portalDoor.ts`, `tools/pipeline/props/sight.ts` and `data/props-placement.json` | Distinct crowns, setbacks and cladding for the three University Street towers; Wong ribbon bands and dark wing; Pavillon S entrance bay and stepped plant; Administrative Pavilion slate roof with chimneys and a stone porch; Duff dormers and entrance bay; mansards and gables for the Peel and Pine houses; 12 named doors plus an optional 14 m depth in the props sight windows. All net zero or fewer triangles. |
| Wave 10: fixes from review 6 and last cleanups | `morrice.ts`, `macdonald.ts`, `hall.ts`, `strathcona.ts`, `administrativePavilion.ts`, `universityCentre.ts`, `molson.ts`, `faceSchool.ts`, `pine1140.ts`, `statueForms.ts`, `tools/pipeline/props/sight.ts` | Morrice: tower over a gabled porch with a big pointed arch. Macdonald Engineering: mottled ashlar, larger half-round gable window, balustraded balcony (door kept red, as in the owner's photo). Hall: pink-grey stone, polygonal bay drum, street gable toward McTavish. Anatomy: transoms in the bays. Statues rebuilt from joined rings (Three Graces as three figures). Molson west stand keeps channels open over mapped flights of steps. face-school and pine-1140 trimmed to their tier. Props rule: no tree or lamp in a sight window in front of each landmark's main face (90 trees and 6 lamps of 2,291 and 108 removed). |
| Wave 9: fixes from review 5 | `strathcona.ts`, `hall.ts` and `hallwork.ts`, `arts.ts` (pale limestone via `Paint.lift`), `layers/ground/rink.ts`, `mctavish.ts`, `administrativePavilion.ts`, `ferrier.ts`, `poses.ts` and `tests/review-poses.test.ts` | Anatomy: flat parapet with copper-edged arched gables, grey-brown stone. Hall: round-arched windows, heavier tower. Winter skating rink painted into the terrain mask (no draw call; approximate position). The floating beige bars were the camera inside a footprint; review poses are now tested to be outside every building prism. |
| Waves 7 and 8: fixes from review 4 | `facades/atlas.ts` (flat roof tile), `layers/ground/paving.ts` and `kit.paved()`, `tests/ray-grid.ts`, `faceSchool.ts`, `campus.ts`, nine differentiation commits | The black flat roofs were one dark atlas tile (`#4b4e59`) multiplied by every roof paint; now warm grey gravel that takes snow. Plaza paving rule (entrance path ends, path verge, service lane, street frontage, landmark forecourts; mapped lawn still wins; Wong forecourt unverified). The slow wall test uses a uniform grid with the same 180 bearings x 4 heights x 5 rays. `face-school` trimmed from 8,260 to 2,548 triangles (minor tier); the F.A.C.E. high school is denied in the passport. Differentiation: Neurological Institute tower and copper roofs, Administrative Pavilion slate gables, Genome fins and entrance, Molson and McConnell Hall variation, Faculty Club portico, Stewart stair tower, Purvis plinth removed, Wong and Trottier colours, Falcon plinth and patina (form untouched). |

Also: `docs/landmark-recognition-review.md`, `-2.md`, `-3.md` and `-4.md` (blind review of main) and the tennis rows in `docs/controls.md`. The tennis game itself (FEAT-221) was built by the other seat and landed first, so the swarm's duplicate was dropped.

## Checks

- Each merge: `npm run lint`, `npm run typecheck`, then `landmark-weather`, `collision-proxies`, `landmark-ornament`, `stair-walk` and `golden` tests, with the golden fixtures regenerated for the new landmarks (diffs reviewed: only landmark entries and one walk-surface probe changed).
- Landmark triangle budget: raised from 230k as landmarks landed (both seats raise it), now 270k with about 268k used; each raise followed a measurement. A perf look at the merged landmark mesh on the integrated GPU is still open.
- Passport: 87 campus places (75 at the time of wave 3; each new landmark with a name adds one) (McTavish pumping station, Douglas Hall, one of the three coverage buildings, Molson Hall, McConnell Hall, Bishop Mountain Hall are new). The PERF-503 landmark ceiling is 236,000 (measured about 230k after the trim and waves 5 and 6).
- **Not run:** `npm run smoke` and the full suite on the integrated tree (the machine was overloaded; the agents' own smoke runs failed the same way on the unmodified base). Treat browser behaviour as unverified.
- **Known red before this work, not caused by it:** `tests/landmarks.test.ts` "no invisible or inward-facing walls" takes minutes and looks like a hang since the Lower Field landmark joined; plus failing: activities-game south sled spot, barriers-routes named-building reachability, 4 more in landmarks.test.ts, world-fuzz solid buildings.

## Sources and approximations

- Placement, footprints and heights come from the pack (OSM way ids in each file header). Everything else (storey counts, window rhythm, roof pitches, ornament, colours) is estimated by eye from the owner's reference photos and public knowledge of the buildings.
- The reference photos are third-party, local only and git-ignored (`assets/references/`, index in `assets/README.md`). Nothing from them is committed or used as a texture. FEAT-215 asks for openly licensed references; this swarm's work is marked approximate and from the owner's own references.
- Identity: the `macdonald-engineering` and `macdonald-harrington` photos are not swapped (Engineering has the curved steps and balcony, Harrington the carved door with lion piers and round corner tower). McCall MacBain House is inferred from the corner position and 19 m height.

## Overlaps with FEAT-215 (JayDbb)

Both seats built McConnell, McIntyre, Burnside, Strathcona Music, Macdonald-Harrington and the Molson stadium. `main` keeps JayDbb's. The swarm versions are on local branches `landmarks/towers`, `landmarks/macdonald-strathcona` and `landmarks/molson-currie-douglas`; wave 2 compares them by screenshots and ports what reads closer to the references.

## Open

- The second blind review (`scratchpad`, wave 4) will replace the list below as the source of what is weakest.
- Mapped street trees hide the McCall MacBain corner from the usual approach; they are pack data, not deleted.
- Leacock's real entrance is probably on the McTavish side; the model has one on the south-east bay.
- Winter outdoor skating rink on the Lower Field, taller entrance spruces at the Arts Building: both need a season-gated layer or pack data.
- Ivy cannot follow the seasons (static facade mesh).
- Tennis: courts are modelled; playing is FEAT-221.
