# Landmark swarm progress (overnight run, 2026-12-02)

Running log of the landmark reconstruction swarm in Brik's lane: what is on `main`, how it was checked, what is still approximate, and what is open. Newest status at the top. Another seat (JayDbb, `FEAT-215`) builds landmarks in parallel; where both built the same place, `main` keeps his version until a screenshot comparison says otherwise (see "Overlaps").

## On main

| Landmark | Files | Notes |
|---|---|---|
| McCall MacBain House (Sherbrooke and McGill College corner, `way/340041669`) | `mccall.ts` | Four-storey stone block under ivy, corner doorway, granite planter, plain navy sign (no logo), rings sculpture, glass link, neighbour with copper mansard. Ivy is baked colour, so it does not follow the seasons. |
| Tennis courts (2x2), Forbes Field, Rutherford pitch, McTavish pumping station | `tennis.ts`, `forbes.ts`, `rutherford.ts`, `mctavish.ts`, `athletics.ts`, `sportsfield.ts` | `tennisLayout(world)` gives the court rectangles for FEAT-221. Station replaces `way/21340755`. |
| Redpath Hall (new), Redpath Museum and Morrice Hall detail | `hall.ts`, `museum.ts`, `morrice.ts`, `redpath.ts` | Museum: banners (no lettering), Corinthian capitals, palmette and scrolls, ivy on cheek walls. Hall: slate pyramid tower, rounded bay, arched gable. |
| Arts garden, Roddick Gates stone, Arts dome colour, Lower Field goalpost | `artsGarden.ts`, `arts.ts`, `gates.ts` | The garden bed is a plain teardrop: crests and shields are forbidden (SEC-001). |
| Macdonald Engineering and Strathcona Anatomy detail | `macdonald.ts`, `strathcona.ts`, `thrift.ts` | Pale patchwork stone; beige tall bays with green copper edge. |
| Currie Gymnasium (McGill Sports Complex) and Douglas Hall | `currie.ts`, `douglas.ts`, `athleticsFrame.ts`, `clip.ts` | Frame constants come from the stadium pitch quad (`way/166433461`). |

## Checks

- Each merge: `npm run lint`, `npm run typecheck`, then `landmark-weather`, `collision-proxies`, `landmark-ornament`, `stair-walk` and `golden` tests, with the golden fixtures regenerated for the new landmarks (diffs reviewed: only landmark entries and one walk-surface probe changed).
- Landmark triangle budget: 245k (was 230k); measured 231,852 when the athletics set landed.
- Passport: 71 campus places (Station de pompage McTavish and Douglas Hall are new).
- **Not run:** `npm run smoke` and the full suite on the integrated tree (the machine was overloaded; the agents' own smoke runs failed the same way on the unmodified base). Treat browser behaviour as unverified.
- **Known red before this work, not caused by it:** `tests/landmarks.test.ts` "no invisible or inward-facing walls" takes minutes and looks like a hang since the Lower Field landmark joined; plus failing: activities-game south sled spot, barriers-routes named-building reachability, 4 more in landmarks.test.ts, world-fuzz solid buildings.

## Sources and approximations

- Placement, footprints and heights come from the pack (OSM way ids in each file header). Everything else (storey counts, window rhythm, roof pitches, ornament, colours) is estimated by eye from the owner's reference photos and public knowledge of the buildings.
- The reference photos are third-party, local only and git-ignored (`assets/references/`, index in `assets/README.md`). Nothing from them is committed or used as a texture. FEAT-215 asks for openly licensed references; this swarm's work is marked approximate and from the owner's own references.
- Identity: the `macdonald-engineering` and `macdonald-harrington` photos are not swapped (Engineering has the curved steps and balcony, Harrington the carved door with lion piers and round corner tower). McCall MacBain House is inferred from the corner position and 19 m height.

## Overlaps with FEAT-215 (JayDbb)

Both seats built McConnell, McIntyre, Burnside, Strathcona Music, Macdonald-Harrington and the Molson stadium. `main` keeps JayDbb's. The swarm versions are on local branches `landmarks/towers`, `landmarks/macdonald-strathcona` and `landmarks/molson-currie-douglas`; wave 2 compares them by screenshots and ports what reads closer to the references.

## Open

- Redpath tower: `libraries.ts` draws its own pyramid-roofed tower on the library wing about 50 m from the new Hall's tower; one of them is probably wrong (wave 2).
- Winter outdoor skating rink on the Lower Field, taller entrance spruces at the Arts Building: both need a season-gated layer or pack data.
- Ivy cannot follow the seasons (static facade mesh).
- Tennis: courts are modelled; playing is FEAT-221.
