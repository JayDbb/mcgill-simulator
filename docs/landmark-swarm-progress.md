# Landmark swarm progress (overnight run, 2026-12-02)

Running log of the landmark reconstruction swarm in Brik's lane: what is on `main`, how it was checked, what is still approximate, and what is open. Newest status at the top. Another seat (JayDbb, `FEAT-215`) builds landmarks in parallel; where both built the same place, `main` keeps his version until a screenshot comparison says otherwise (see "Overlaps").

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
| Molson Hall, McConnell Hall, Bishop Mountain Hall; snow over the stadium field in winter | `molsonHall.ts` family, `residenceBlocks.ts`, `layers/stadiumSnow.ts` | Winter layer lays a pale sheet over the track and lines while snow covers the ground. |
| Global look: daytime window glow, snow on slate roofs, dark hillside faces near landmarks, ring glyph on carved panels | `windowLight.ts`, `lighting.ts`, `layers/roofSnow.ts`, `layers/ground/walls.ts`, `ornament.ts` | Window glow now follows the light level (was always on). Snow on slate down to about 63 degrees. |
| McCall MacBain ivy, Leacock glazing, library dormers | `mccall.ts`, `leacock.ts`, `libraries.ts` | Leacock's black slab was a winding bug (panes faced inward and were culled). |

| Wave 4: Royal Victoria College, Ferrier, Rutherford Physics, Faculty of Education, Stewart Biology | `royalVictoria.ts`-family files, `education.ts`, `stewart.ts`, `campusShared.ts` | Plans and heights from the pack; massing and colours approximate (no photos). Rutherford Physics is the most likely to be wrong (real roofline and entrance unknown). |
| Weak-item fixes after review 2 | `currie.ts`, `leacock.ts`, `libraries.ts`, `mcintyre.ts`, `tennisCourts.ts` | Currie's front and Strathcona Music's arcade already matched the photos; the review had framed the wrong face. Leacock's ridge slab was the plank behind Redpath Museum. Lighter McLennan base and McIntyre podium. |
| Tennis courts drawn once | `athletics.ts`, `tennisCourts.ts` | The other seat's `tennisCourts.ts` (shares its numbers with the game) is the model; the swarm's `tennis.ts` was removed because both were built on the same pitch. |
| FEAT-225 snowman and campus tour (`src/winterfun/`) | `feature.ts`, `tour.ts`, `snowman.ts`, `strings.ts` | Verified in headless Chrome and approved by an independent reviewer; stays `[Q]` until REL-001. Seven minor follow-ups from the review are fixed. |

Also: `docs/landmark-recognition-review.md` (blind review of main) and the tennis rows in `docs/controls.md`. The tennis game itself (FEAT-221) was built by the other seat and landed first, so the swarm's duplicate was dropped.

## Checks

- Each merge: `npm run lint`, `npm run typecheck`, then `landmark-weather`, `collision-proxies`, `landmark-ornament`, `stair-walk` and `golden` tests, with the golden fixtures regenerated for the new landmarks (diffs reviewed: only landmark entries and one walk-surface probe changed).
- Landmark triangle budget: raised from 230k as landmarks landed (both seats raise it), now 270k with about 268k used; each raise followed a measurement. A perf look at the merged landmark mesh on the integrated GPU is still open.
- Passport: 75 campus places (McTavish pumping station, Douglas Hall, one of the three coverage buildings, Molson Hall, McConnell Hall, Bishop Mountain Hall are new). Landmark triangle ceiling is 270k on main (measured about 268k after wave 4).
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
