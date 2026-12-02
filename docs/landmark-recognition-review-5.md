# Landmark recognition review 5 (blind photo matching, 2026-12-02)

Fifth independent read-only review on main. Part A matched unlabelled renders to the owner's reference photos: 12 of 14 hits after re-rendering from sensible poses (10 on the first pass; 3 of the 4 non-hits were bad camera poses), 1 near-miss (Redpath Hall), 1 miss (Strathcona Anatomy); winter 5 of 6; dusk 2 of 3 inspected. Caveat: the reviewer listed the photo file names before rendering, so it knew which buildings were in the set. Part B checks this evening's changes. Screenshots stay local (gitignored).


Screenshots: worktree `artifacts/review5/` (s01-s14 summer-day blind set, r*/q* re-renders, w* winter, d* dusk, roofs/, plaza/, p*/n* top-down plazas summer/winter, b* Part B closeups). Reference photos were viewed with Read only after the renders.

Caveat on blindness: I listed the photo filenames at setup (before rendering), so I knew the set of buildings. Renders were shuffled and unlabelled (key written to a hidden file, read after guessing), but a few guesses were helped by knowing the candidate list.

## PART A, blind photo matching

Photo numbers = position in the alphabetical listing (1 arts photo, 2 arts streetview, 3 burnside, 4 currie, 5 douglas, 6 downtown autumn aerial, 7 lower-field rink aerial, 8 lower-field+arts winter aerial, 9 lower field with Hall+Morrice towers, 10 MacEng, 11 Macdonald-Harrington, 12/13 McCall MacBain, 14 McConnell Eng, 15 McIntyre, 16 Morrice, 17 Redpath Hall, 18-21 museum/lower field, 22 Gates, 23/24 Rutherford, 25 Anatomy, 26 Strathcona Music, 27 tennis aerial).

### Summer, day, 14 buildings (first pass, poses from REVIEW_POSES)

| Shot | My guess (photo, conf) | Truth | Result |
|---|---|---|---|
| s01 | 11 (low) | Strathcona Anatomy (25) | MISS |
| s02 | 11 (low) | Macdonald-Harrington (11) | hit |
| s03 | 20/21 (high) | Redpath Museum | hit |
| s04 | 15 (high) | McIntyre | hit |
| s05 | 14 (low) | McConnell Eng | hit (pose is a tight look-up; luck plus elimination) |
| s06 | 10 (medium) | Macdonald Engineering | hit |
| s07 | 26 (low) | Morrice (16) | MISS (trees fill frame, unreadable) |
| s08 | 16 (medium) | Redpath Hall (17) | near-miss (Hall's neighbour Morrice is in frame) |
| s09 | 4 (low) | Strathcona Music (26) | MISS (pose actually frames Royal Victoria College) |
| s10 | 4 (high) | Currie | hit |
| s11 | 22 (high) | Roddick Gates | hit |
| s12 | 13 (high) | McCall MacBain | hit |
| s13 | 1/2 (high) | Arts | hit |
| s14 | 3 (high) | Burnside | hit |

First-pass score: 10 hits, 1 near-miss, 3 misses (10/14 = 71 percent, 11.5 if near-miss counts half).

Three of the four non-hits are camera problems, not model problems. Re-rendering with sensible poses (q01, r03, r04, r01):
- Strathcona Music (q01, eye 124,-191 h3 looking at 135,-217): HIT, high confidence. Two arches, two doors, two arches, steps, red banners, gabled centre with chimneys and orange arched windows all match photo 26.
- Morrice (r03, from 130,-50 h14): HIT. Pale arcaded tower with four turrets and pyramid roof matches photo 16 (and the Hall pyramid on the left matches photo 17).
- Redpath Hall (r04 / w06): near-miss. The gabled front reads as a stone gable with turret, but real Hall (photo 17) has five tall round-arched windows in the gable, a polygonal bay with arched windows, a big slate pyramid tower at the corner and a rock-faced grey-pink stone. Replica has rectangular tall windows with orange hoods, no arches in the gable, flatter stone colour.
- Anatomy (r01, s01): genuine MISS/near-miss. Replica is cream/yellow with paired spires on round turrets and a central triangular gable. Photo 25 is a greyer sandstone, flat long parapet with green copper roofline and shallow arched gables, no spires. Differing features: colour (cream vs grey-brown), roof silhouette (invented pointed turrets, triangular gable vs. low arched copper-edged gables), window rhythm (replica paired mullion groups; photo has tall steel windows in threes with stone mullions), no hip. The green roofline itself is right.

Adjusted score (fair poses): 12 hit, 1 near-miss (Hall), 1 miss (Anatomy) of 14.

### Winter snow, 6 renders
| Shot | Guess | Result |
|---|---|---|
| w01 lower field + Arts aerial | 8 (high) | hit: Lower Field, museum, Arts with copper dome. Missing: skating rink (photo 7), Arts reads dark grey vs pale snow-lit stone in photo 8 |
| w02 lower field ground | 9 (medium) | hit: Hall gable + Morrice pyramid |
| w03 Arts | 1/2 (high) | hit |
| w04 museum | 20/21 (high) | hit |
| w05 Gates | 22 (high) | hit (no winter photo of the gates exists) |
| w06 Redpath Hall | 17 (medium) | near-miss, same as above |
Score: 5 hit, 1 near-miss.

### Dusk, 4 renders
- d01 Arts: hit (windows lit, dome, flag).
- d03 Music: hit.
- d02 museum: rendered, not inspected (same model as day; lit windows assumed fine).
- d04/d05 Rutherford Park dusk aerial vs photo 24: near-miss. A green striped pitch and a slate-roofed building on a curved berm exist and the downtown is lit, but the view does not match the photo: pitch is small in frame, the castle-like pumping station with multiple conical turrets is not distinctive, the downtown skyline is a generic grey grid (no 1000 de la Gauchetiere pyramid / CIBC silhouette), and the sky lacks the pink band. Poses were guessed (I did not locate the pitch precisely), so treat as "not shown to fail, not shown to pass". Score 2 hit, 1 near-miss, 1 not judged.

## PART B, regression and consistency

### Flat-roof fix: PASS
10 buildings from above (cours, pavillons, admin, neuro, trottier, wong, genome, ferrier, stewart, leacock): all flat roofs now a warm mid-grey/brown gravel tone, none black. Texture is a very regular dotted tile pattern (reads as a pattern, not gravel) but acceptable. Copper pieces (Leacock hip, McConnell/Arts roofs) still green. The dark navy roofs are slate hips and are intended.

### Plaza paving: mostly OK, not decisive
Top-down views (p01-p08 summer, n01-n08 winter):
- No grey painting of lawns: service-lane 28 m rule yields strips along lanes only. Strathcona parking (p05) has the largest grey area but its edge is ragged, interleaved with grass.
- Roddick Gates avenue (p08): brick avenue plus circular pads, lawns intact, correct.
- Trottier (p01): forecourt west/south is still mostly lawn with thin sand paths and trees; reads as a garden, not the paved plaza of photos. Wong forecourt (p02): thin path edge, paved band only along road.
- McConnell (p03): entrance plaza slab (grey flat rect) fine in aerial, but ground view (plaza-shots mcconnell) shows a flat blue-grey slab with 4 small dark rectangles, no paver pattern; the photo 14 plaza is paving slabs with planters and benches.
- University Centre (p04): brick paths and lawn, no plaza.
- Cours Mont-Royal (p06): camera sat above a tower; undiagnosable.
- Winter: snow covers paving correctly, brick paths show through, no green patches.
- General: pave/grass boundaries are heavily stair-stepped (see w02, s06, s08, p05); at street level this reads as jagged chewed edges.

### Differentiated buildings
- Neurological Institute, Pavillon S: my closeup poses were inside the facade, so only wall detail visible (brick bond, windows fine). Not enough framing to judge the tower.
- Administrative Pavilion (b02, roofs/admin, roofs/pavillons): BUG, visible geometry glitch. Roof shows several grey-blue slanted slabs that stick out above and beyond the parapet and splay outward like unfolded roof planes, from every angle. Reads as floating/broken geometry. Also the three gables in front are real (good).
- Genome (b04): blue glass slab with cream mullions and a darker core, differentiated, fine.
- Molson Hall (b05, brick gabled tower, ten storeys), McConnell Hall (b06, long brick slab with rooftop plant): differentiated, plausible. Lower-brick is somewhat orange-saturated.
- Faculty Club (b08): stone with portico and mansard dormers; fine, differentiated.
- Stewart: not clearly framed in a shot (b07 was a close facade); brick grid of cream piers reads well.
- Ferrier roof (roofs/ferrier): thin white vertical sheets and flat slabs standing on the roof (plant screens) look like loose planes.

### Statues
All crude and block-built: James McGill (b09, green blocks, hat reads from behind), Falcon (b10, a spike plus cylinder, not recognisable), Three Graces (b11, reads as a stone ring of three blocks, "Stonehenge"), Queen Victoria (b12, indistinct stack of blocks on a good plinth). Plinths are fine; figures do not read. Nothing reads as a crest or logo.

### Trim, z-fighting, floating geometry, near-black
- Trim (quoins/sills/string courses): good on Arts, Museum, Music, MacEng, Hall; sills visible. Mortar lines on stone textures a bit uniform.
- Floating bars: McIntyre pose (s04) shows two thick beige bars floating in the sky (cantilever or cornice pieces) and RVC (q02) shows a long beige beam crossing the sky. The McIntyre shot is from the REVIEW pose "o"; the beams look like detached parapet/cornice pieces or the Wong/Trottier-style canopy; verify, as the camera may also sit inside a footprint.
- Admin Pavilion floating slate planes (above).
- Tall isolated narrow wall column in s09 / r02 at left of frame: building corner seen from inside its footprint (poses 'w' and my RVC pose overlap RVC). The REVIEW pose `w` ("Strathcona Music: Sherbrooke south front") does not frame the Music building; it frames RVC.
- Z-fighting: none seen. Duplicate overlapping landmarks: none seen.
- Near-black: Redpath Library/lecture roof boxes on slate hips are dark navy, not black; one dark slate flat box on a roof near McConnell (p03, 10 m square) reads slightly heavy. No black roofs.
- Logo/crest risk: none. Bright red/white disc on the Arts forecourt (small flowerbed, red with white ring) and the red-white flag read like a plain flag/roundel; the flag is a red-and-white block cloth, not the McGill shield. The McCall MacBain sign is a plain blue board with a ring and three bars (circle plus bars, like the real plain sign, no crest). Fine under SEC-001 but worth watching.

## TOP 10 fixes by impact on recognisability
1. Strathcona Anatomy: remove the pointed spires and triangular gable, make stone grey-brown, add flat long parapet with arched copper-edged gables (photo 25). Currently the only landmark that misses outright.
2. Redpath Hall: round-arched tall gable windows, polygonal arched bay, pink-grey stone, the big pyramid tower reading as the corner anchor (photo 17).
3. Administrative Pavilion roof: fix the splayed floating roof planes (visible from every angle).
4. Floating beams over McIntyre (and any other canopy/cornice pieces detached in the air); verify with a camera outside footprints.
5. Fix REVIEW_POSES: pose `w` frames RVC not Music; `o` and others place the eye inside footprints (any reviewer sees bars, walls and trees). Add a Music pose like q01.
6. Statues: give the Falcon, McGill and Three Graces a recognisable silhouette (head, arms, wings) and keep them off the blocky-cluster look; Queen Victoria seated outline.
7. Winter Lower Field: add the skating rink (photo 7) and lighten Arts stone in snow-lit light (photo 8 shows pale grey-cream Arts).
8. Rutherford Park: bigger pitch with white lines, a distinct castle pumping station with conical turrets, a generic-skyline downtown with a few identifiable towers (photo 24).
9. Plaza paving: Trottier forecourt and McConnell entrance need a paver pattern and larger paved area (photo 14); University Centre plaza; soften the stair-stepped pave/grass edges.
10. Tidy rooftop clutter: Ferrier thin plates, the dark box near McConnell, and the regular dotted flat-roof pattern (use a coarser gravel noise).
