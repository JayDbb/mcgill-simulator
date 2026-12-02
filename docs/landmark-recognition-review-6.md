# Landmark recognition review 6 (blind photo matching, 2026-12-02)

Sixth independent read-only review on main. Part A: 10 hits, 2 near-misses (Morrice, Macdonald Engineering), 0 misses out of 12 (review 5: 12 of 14; Strathcona Anatomy and Redpath Hall now read). The reviewer rendered before opening the reference folder but then saw descriptive file names, so anchoring is reduced, not zero; some poses were found by trial. Screenshots stay local (gitignored).


Method. Branch review/recognition-6 from origin/main; screenshots 1280x720, summer, day, clear, camera outside all footprints, via tools/photo-match-shots.ts (world-coordinate poses). Poses were found by aerial test shots, then eye-level main faces. I rendered and judged every building BEFORE opening the reference folder; I then listed the folder (the file names are descriptive, so the anchoring is not zero) and matched by looking at the images. Shots: artifacts/review6/{g1,g2,g3,g4,b1,b2,b3}/ (gitignored, in the worktree).

## Part A: 12 buildings against the photos

Score: 10 hit, 2 near-miss, 0 miss (review 5 was 12 of 14 with Anatomy and Redpath Hall missed).

| Building | Shot | Photo match | Score | Differing features |
|---|---|---|---|---|
| Strathcona Anatomy | g3/anatA, g2/anat | grey-tan block, green copper coping with round parapet humps, grouped tall mullioned windows between piers, side wing | hit (marginal) | windows are plain dark slabs, the photo's are multi-pane steel grids; stone too warm/smooth vs weathered grey; the shaped corner crest with arched hood is only a small hump; street trees hide half the face |
| Redpath Hall (SW end) | g3/hallB | pyramid tower, small cone-roofed bay, big gable with tall arched windows, turret on hipped east block | hit | stone flat grey-brown instead of pink-grey rock-faced; the rounded bay is small and half-hidden (photo: large drum with three arched windows); gable shows 4 tall lights vs 5 arches; trees in foreground |
| Arts Building | g2/arts | cupola with flag, pediment, 2-column portico, wings, spruces, circular bed | hit | portico shallower; flat grey wall (no mottled marble patching); no flowerbed circle at that angle |
| McTavish pumping station | g1/pumpP (pitch), g1/pumpS (street) | long cream stone block, steep slate roof, dormers, corner conical turrets, central arched door | hit (pitch), near-miss (street) | street side is a plain 4-row window wall, a long flat cream slab; the aerial photos show stepped roof levels and a lower arcade end; the central door is a black hole |
| Redpath Museum | g1/museum | temple front, rosette frieze, giant columns, steps, door, flanking wings | hit | banners crimson (photo: pink); door carved surround is missing; the columns are thin; side wings lack the entablature |
| Morrice Hall | g4/mor4, g2/morrice | turreted tower with open belfry and pyramid roof, green-pinnacled dormers, pointed-window nave | near-miss | tower sits behind a low hipped roof and is not above the entrance; the big pointed entrance arch and hood is not on the face seen; stone dark brown-grey (photo: light yellow-grey with dressed trim); dormers green gables with orange infill read cartoonish |
| McIntyre | g2/mcint | cylinder with fins, curved ribbed podium, cantilever box | hit | the cantilever is a blank flat grey box with a flat underside (photo: angled raking soffit and glazed bridge); tower louvres replaced by uniform window grid |
| Macdonald Engineering | g3/macd | steep slate roof with dormers, gabled end pavilions, door with fanlight | near-miss | walls smooth cream with a banded base; photo is mottled pale grey-white ashlar in large patches; the big front gable with large half-round window and the balcony over a heavy blocked doorway are not readable; door is red |
| Macdonald-Harrington | g3/harr | tall pale stone, arched window bays, round corner tower, cornice with dormers | hit | carved doorway with lion piers not visible; stone too yellow; cornice brackets flat |
| Strathcona Music | g2/music | gabled castle front, four-arch arcade with red banners, stairs, chimneys | hit | the strongest match; stairs and banners fine; stone more regular than the photo |
| McConnell Engineering | g3/mcconn | tan piers, dark spandrels, stepped tower, entrance plaza | hit | plaza paving and benches absent; windows plain ribbon grids; unexplained diagonal wire lines cross this view |
| Burnside | g2/burn | pale tower of fin piers, louvres at the top | hit | fins are somewhat wide and smooth, the photo's recessed window reveals are deeper; no entrance terrace at this angle |

Statues at 8 m (g3/jm, b2/jmfront, g3/qv, g3/tg):
- James McGill: reads as a standing figure (long coat, tricorn, cane, pedestal) from both sides, but face and coat front are not articulated; from both sides it looks like a back view. Facing rule in the code comment ("facing +X") is not visible.
- Queen Victoria: reads as a seated crowned figure with a sceptre on a tall pedestal, but blocky: crown is a row of spikes, gown a cube stack.
- Three Graces: reads clearly as three standing women with linked arms on a round plinth in a basin; bodies are tapering cones with ball heads (stylised, no faces). Best of the three.

## Part B

- Lower Field winter rink (LOOK=day,snow,winter; b1/rinkA aerial, rinkB): visible and plausible. A boarded rectangle with pale ice and a grey cleared loop, in about the place of the photo, readable from 40 m and from 14 m. Differences: the boards are a flat painted pink-red band (the photo has a thin red rail on a thick white board with a goal and a lamp); the cleared path is a thin grey halo, the photo's is a wide trodden loop that joins the lawn paths; no benches or lights.
- Administrative Pavilion roof (b2/admin, adminB): no floating planes found. The roof is a flat grey deck ringed by slate gable prisms. The gables are blunt wedges whose ridges do not follow the wall below, so a few read as tents set on a slab; none detached.
- Strathcona Anatomy from the road (g1/anat, g3/anatA/anatB): reads as a long tan block with a green parapet and good bay rhythm; in summer the street trees stand directly in front of the face and hide the bays. A curb/retaining wall is not modelled, so the face meets the road with a grass strip.
- Paving edges (b3/pave2, aer/hall): path and plaza edges are jagged stair-steps one texel wide, with a lighter fringe, against the grass. Visible at 5 m height. Straight paths look hand-chewed.
- University Centre and forecourt (b2/ucA, b3/uc1, uc2): a brick-and-concrete grid box with a pale canopy slab at the west end; no forecourt paving, steps or planters read; the south-east face is a blank grid with a small stray beige quad and a diagonal line near the fourth storey (uc2, about x=800,y=260), which looks like a mesh artefact.
- Other: thin dark diagonal lines and a floating dark cube cross the sky above the McConnell approach and the Lower Field edge at (-60,30) (b3/pave2, g3/mcconn). I could not tell what they are (no cable code found in src); either a wanted prop with bad geometry or a leak.

## Top 10 fixes by impact

1. Street and lawn trees block the Anatomy, Hall and Arts faces: leave a clear sight window at the main faces (tree placement exclusion).
2. Stone colour and texture: Redpath Hall pink-grey rock-faced, Macdonald Engineering mottled pale ashlar, Morrice light yellow-grey, Anatomy grey; the current tans and dark browns are the most common recognition gap.
3. Morrice: raise the tower over the entrance, add the big pointed entrance arch with hood, and lighten the stone.
4. Macdonald Engineering: build the tall front gable with the half-round window and the balcony over the blocked doorway; drop the red door.
5. Anatomy: multi-pane steel mullion grids in the window groups and a taller shaped corner crest with an arched hood.
6. Identify and fix the overhead wire lines and floating cube (McConnell approach, Lower Field edge) and the University Centre stray quad.
7. Paving edge dithering: soften or vector the path and plaza edges so they are not stair-stepped.
8. Redpath Hall: enlarge the rounded bay with three arched windows beside the tower and fifth gable arch.
9. Statues: give James McGill a front (face, coat opening), Queen Victoria a smoother gown and crown, and Three Graces heads.
10. University Centre forecourt and McConnell plaza: add paving, benches and planters; the Lower Field rink: thick white boards, goal, and a wider cleared loop.

Shared caveat: poses for Morrice, Macdonald, Harrington and McConnell were chosen by trial, not read from the landmark frames, so the angle may differ from the photo's.
