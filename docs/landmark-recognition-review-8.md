# Landmark recognition review 8 (strict blind photo matching, 2026-12-02)

Eighth independent read-only review on main. Strict protocol: every render was written up before the private reference folder was opened. Part A: 10 hits, 5 near-misses, 1 miss of 16 (review 6: 10 hits and 2 near-misses of 12; on the 11 buildings both sets share: 8 hits and 3 near-misses, no regression). The Strathcona Music miss comes from shooting side faces: its arcade and gable face the courtyard (the file is unchanged since the replacement that review 6 matched). Part B judges campus cohesion. Screenshots stay local (gitignored).


Branch review/recognition-8 from origin/main. Screenshots: `artifacts/review8/` in the worktree
(/home/autobrik/Projects/personal/mcgill-simulator/.claude/worktrees/agent-a9f0d738c7b66a5f4/artifacts/review8/).
Poses are world metres, summer day, eye 2.5 to 6 m, outside every footprint (checked with the footprint
test in tools/photo-match-shots.ts). I opened the private folder only after all renders were taken and my
guesses written down. Photo indices below are my own (P1 to P16).

## Part A: photo matching (16 buildings)

| # | Building / render | My blind guess | Photo | Verdict | Differing features |
|---|---|---|---|---|---|
| 1 | Arts Building `a01arts` | Arts Building: pedimented centre block, octagonal green cupola, flag, firs | P1 arts front | HIT | Wings read slightly lower than the photo; one tree at right edge of frame. Flag red/white pattern (see Part B risk). |
| 2 | Redpath Museum `a02museum` | Redpath Museum: portico, rosette frieze, two banners, steps | P2 museum front elevation | HIT | Glazing between the columns reads brown/wood, photo is clear glass with dark mullions; photo has larger pediment with acroterion (cropped in my frame); columns slightly thin. |
| 3 | Redpath Hall `a03hall` | Redpath Hall: gabled stone end with tall arched window group, round turret | P3 Redpath Hall pyramid tower | NEAR-MISS | Sim windows are pointed lancets, photo has round-arched Romanesque windows; photo has a polygonal bay and a big steep pyramid tower on the left (not in sim frame); sim gable is smoother and cooler grey, photo warmer rough stone. A tree covers the door. |
| 4 | Morrice Hall `a04morrice` | Morrice Hall: octagonal apse with lancets, tower with four pinnacles behind | P4 Morrice tower and entrance arch | NEAR-MISS | My frame shows the apse side. Tower with corner pinnacles and white belfry stage is right, but the photo shows a long wall with green-tipped dormer gablets along the roof and a deep pointed entrance arch at the tower foot; neither is visible, stone is more yellow-brown in the photo. |
| 5 | Strathcona Anatomy `c05anat` | Strathcona Anatomy: tall stone block, green copper roof band, dome behind | P5 anatomy green copper roofline | HIT | Sim base course reads darker and more uniform; photo has scalloped parapet gables with green trim (sim has a flatter band). Tree in foreground. |
| 6 | Strathcona Music `a06music` | Strathcona Music: long grey palazzo front with arched top windows and a statue | P6 Music castle front | MISS | Photo is a castle front: central stepped gable with orange arched windows, two flanking dormer gablets, chimneys, ground-floor arcade of four arches with red banners, big end gables. Sim (all faces I tried: east, west) is a plain three-storey rectangle with a hip roof, no arcade, no gables, no chimneys. |
| 7 | Macdonald Engineering `a07macEng` | Macdonald Engineering: ornate grey stone corner, tall gable with arched window, dormers, balcony, red door | P7 MacEng ornate stone corner | HIT | Photo stone is paler and mottled cream-grey; sim is greyer with yellow bands. Photo has stepped Flemish-style gable edges and crested pediments; sim gable is plainer. |
| 8 | Macdonald-Harrington `a08macHarr` | Macdonald-Harrington: buff stone tower block with balcony over a door | P8 MacHarr facade and carved entrance | NEAR-MISS | Sim is a uniform yellow-buff slab with flat window rhythm and a plain door; photo is pale grey-white stone, richly carved arched portal with sculpted figures and pilasters, arched upper windows, heavy cornice with dormers. |
| 9 | McIntyre `b09mcintyre` | McIntyre: round cream drum tower over a grey podium, dark glass tower next to it | P9 McIntyre cylindrical tower | HIT | Missing the horizontal sunshade fins on every floor; podium is a plain box vs the photo's curved fluted concrete wall with a big cantilever; dark top band missing. |
| 10 | McConnell Engineering `b10mcconnell` | McConnell Engineering: tan piers with dark spandrels, stepped massing | P10 McConnell tower and plaza | HIT | Sim spandrels very black and the window band small; photo has the entrance plaza with benches and planting (not framed). |
| 11 | Burnside Hall `b11burnside` | Burnside Hall: tall ribbed cream tower | P11 Burnside concrete tower | HIT | Close and looking up through a tree; ribs, louvre slots at top and narrow windows all read. Lawn and trees in the photo are missing from the base. |
| 12 | McTavish pumping station `b12pump` | Pumping station: long cream building, dark slate roofs, conical turrets | P12 Rutherford/McTavish aerial | NEAR-MISS | Only an aerial exists. Massing matches (long N-S block, two stepped parts, slate roofs), but the aerial shows square flat-roofed ends and no conical turrets, and the wall colour cannot be confirmed. Sim reads like a stucco chateau. |
| 13 | Roddick Gates `a13roddick` | Roddick Gates: clock pier plus curved colonnade | P13 Roddick curved colonnades | HIT | Sim columns are slimmer and wider apart than the squat photo columns; sim has black railings between them; good overall. |
| 14 | McCall MacBain `d14mccall` | McCall MacBain house: ivy-covered brick/stone block with a plain grey concrete wing | P14 ivy corner streetview | NEAR-MISS | Camera was swamped by street trees at any pose I tried (moved three times). Ivy house reads, but ivy is a sparse sheet of drooping cards instead of a dense mat; the grey blank concrete block to its right has no counterpart (photo: glass atrium plus a mansard-roofed stone house); the navy sign, flowerbed and corner door are not in view. |
| 15 | Currie gymnasium `d15currie` | Currie: dark red brick block with stone entrance, inscription, tower, ivy | P15 Currie entrance streetview | HIT | Brick darker/redder than the photo's brown; a stone ground-floor surround missing, windows in the photo are wider; ivy is a flat green slab at the right (hard-edged, reads as a green wall). |
| 16 | Douglas Hall `e16douglas` (west face) | Douglas Hall: red-brick wings, flat white roof with rooftop boxes, gabled wing with dormers | P16 Douglas aerial | HIT | Roof massing and dormer boxes match the aerial. Courtyard side (`c16douglas`) shows the slate roof detached from the walls (floating plane with a wide overhang between the gables). |

Score: 10 hits, 5 near-misses, 1 miss of 16 (63 percent hits, 94 percent hit or near).
Review 6: 10 hits, 2 near-misses of 12 (83 percent hits). The set is not the same: this one adds Music,
McCall, pumping station, Currie, Douglas, which are the harder ones. On the buildings both sets share
(Arts, Museum, Hall, Morrice, Anatomy, MacEng, MacHarr, McIntyre, McConnell, Burnside, Roddick) it is
8 hits + 3 near-misses of 11 here, so no regression, but also no obvious gain in how photo-faithful the
stone buildings are: the misses are all about carved/ornamental detail (arches, gables, dormers), not
massing. Two of my camera spots were hit by a tree in front of the facade (McCall, Hall); I report those
as render limits where noted.

### Winter: tennis courts and Lower Field rink vs the owner's aerials

- Tennis courts (`w2tennis`, `w3tennislvl`; summer reference P17): the block, red apron, four green courts,
  fence and net match the aerial in position beside Forbes Field and Molson Hall (hit). In winter the courts
  and the Forbes pitch are bare bright green with no snow at all, while everything around is white; that
  looks wrong (courts in a Montreal winter are snow-covered or bubbled). The red apron does not whiten.
- Lower Field rink (`w4rinkaer`, `w5rink`, `w1lower`; reference P18 rink aerial, P19 snow + Mount Royal
  aerial): the sim has a pale-blue rectangle with a red edge and a grey ring of swept snow around it.
  Differences: no boards or fence (the photo rink has white boards, a rail and floodlights), the rink is
  small and sits low in a huge unmarked white lawn, the sim shows no cleared curving paths crossing the
  field (photo has a swept path loop around it), and scattered short red dashes lie across the snow near
  the rink and near the Roddick pier (`w1lower`, `w6roddick`): they look like broken path markings. The
  P19 snow aerial matches the Arts / Redpath / Mount Royal composition well (`w1lower` is a good match
  except the sim hill is greener and has no leafless-forest texture).

## Part B: whole campus feel

Shots (all in artifacts/review8): `pb1` Lower Field vista (day), `w1lower` (snow), `d1lower` (dusk);
`pb2` and `w6roddick` avenue and Roddick Gates (day, snow); `pb3` McGill College / Sherbrooke corner;
`pb4a` Molson Stadium from the west and `pb4b` Forbes Field and courts aerial; `pb5` and
`houses/pine-front.png` Pine Avenue houses; `pb6` and `d6towers` University Street towers from the Lower
Field (day, dusk).

What works: the Lower Field vista (`pb1`) is the strongest image of the game: Redpath Museum, Arts
cupola, copper roofs, Mount Royal with the cross and the Leacock-Burnside mass all land. Materials are
consistent campus wide (grey limestone, cream limestone, slate, green copper, red brick), dusk and
winter versions keep the tone and the window glow is good (`d1lower`, `d6towers`). The downtown towers
at the edge read as a believable skyline. Roddick Gates read at once (clock pier plus curved colonnade).

Cohesion problems:
1. Trees dominate eye-level views off the main lawns. McGill College avenue (`pb3`) and the Roddick
   avenue (`pb2`) are tunnels of identical low-poly trees with diamond leaves; they block McCall, Redpath
   Hall and Burnside at every normal camera height and read as a different (cartoon) art style from the
   stone-textured buildings. One tree species, one canopy shape.
2. Foundation and plinth slabs float on slopes: the grey base course of the Pine Avenue houses hangs
   above the grass with a visible gap and a flat underside (`pb5`); Douglas Hall's slate roof plane floats
   above its gables on the courtyard side (`c16douglas`).
3. Stray red-white marks that read as brand or glitch: the Arts Building flag is a red-and-white
   patterned flag (`a01arts`, `f1flag`) that is close to the McGill flag in colour and layout; the
   flowerbed in front of the steps is a red-white striped disc that renders as a flat red/white blade when
   seen low (`f2ring`). Both need to be neutral (plain red, or plain flag) given SEC-001.
4. Generic or unexplained masses still visible: the blank grey concrete wing beside McCall (`d14mccall`),
   a beige block floating on the mountain slope at the upper left of `pb4a`, the big white roof of the
   sports complex and the brown cylinder at the north end beside Molson Stadium (`pb4a`), the cream
   hotel-like slabs beyond the University Street edge. The McTavish station is a stucco chateau with
   turrets that the aerial does not show (`b12pump`).
5. Ground and plaza oddities: the Lower Field is one huge flat grass texture with no worn paths, so the
   first-person ground reads empty (`pb1`); the pavers under the Arts forecourt are a uniform brick tone
   with a hard edge; in winter, stray red dashes and the bare green courts break the snow (see above).
6. The mountain: the low-poly forest reads well at ground level, but from the upper-campus aerials the
   sky near the horizon shows a faint triangle pattern (`pb4b`).

## Top 10 fixes by impact on recognisability

1. Strathcona Music Building: rebuild the front as the castle front (stepped central gable with orange
   arched windows, flanking dormer gablets, chimneys, ground arcade with banners, end gables). It is the
   only outright miss and one of the most photographed fronts.
2. Thin the trees and give them a second, more natural silhouette; keep camera lines to McCall, Redpath
   Hall, Burnside and the Arts forecourt clear. Fixes the "cartoon" mismatch in every wide view.
3. Redpath Hall and Morrice Hall: round-arched Romanesque windows on the Hall, pyramid tower and polygon
   bay; Morrice dormer gablets along the roof and the deep entrance arch at the tower foot; warmer stone.
4. Remove the McGill-flag likeness on the Arts flag and the red-white striped bed disc (SEC-001).
5. Fix floating plinths and the detached Douglas roof (ground clamp on slopes; roof planes to wall tops).
6. Macdonald-Harrington: carved arched portal, pale grey-white stone, cornice with dormers (colour now
   reads yellow).
7. Winter: bring the rink up to the photo (boards, rail, floodlights, swept path loop), snow the tennis
   courts and Forbes pitch, delete the stray red dashes on the snow.
8. McCall MacBain: dense ivy mat, remove or restyle the blank grey wing, add the navy sign, flowerbed and
   corner door; consider a lower-density tree line in front.
9. McTavish pumping station: replace conical turrets with the flat-roofed stepped ends seen in the aerial
   and pick a stone or brick wall colour.
10. Fine polish on the hits so they read as photos: Redpath Museum clear glass, McIntyre sunshade fins and
    curved podium, Macdonald Engineering paler stone and stepped gables, Currie stone surround and ivy
    texture.
