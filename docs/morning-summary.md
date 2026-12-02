# Morning summary

Unofficial project, not affiliated with or endorsed by McGill University. Written 2026-12-01 from commit `00c6edb`. Nothing here has been reviewed by a person, and the look gate (ART-114) is still open: this file is evidence for it, not its approval.

## Before and after

Same five fixed poses (`src/render/poses.ts`), 1280x720. Before is the first gray-box capture; after is today's default look (winter, dusk, light snow, pixel look on), headless Chrome on the Intel integrated GPU. Details and 1080p versions: `screenshots/after/README.md`. Image credits: `screenshots/NOTICE.md`.

### Vista: Lower Field toward the Arts Building

| Before (gray boxes) | After (current default) |
|---|---|
| ![before vista](screenshots/before/vista.png) | ![after vista](screenshots/after/vista.png) |

### Gates: Roddick Gates from Sherbrooke

| Before (gray boxes) | After (current default) |
|---|---|
| ![before gates](screenshots/before/gates.png) | ![after gates](screenshots/after/gates.png) |

### Path: A path between buildings below Leacock

| Before (gray boxes) | After (current default) |
|---|---|
| ![before path](screenshots/before/path.png) | ![after path](screenshots/after/path.png) |

### Mountain: Toward Mount Royal

| Before (gray boxes) | After (current default) |
|---|---|
| ![before mountain](screenshots/before/mountain.png) | ![after mountain](screenshots/after/mountain.png) |

### Downtown: Toward downtown

| Before (gray boxes) | After (current default) |
|---|---|
| ![before downtown](screenshots/before/downtown.png) | ![after downtown](screenshots/after/downtown.png) |

## What changed, in plain language

- **Landmarks:** 12 hand-built buildings replace plain boxes: Arts, Roddick Gates, Redpath Museum, McLennan and Redpath libraries, Leacock, Burnside, Schulich, Macdonald Engineering, James Administration, Morrice, Strathcona, McIntyre. They were modelled by eye from a few openly licensed photos, so details, colours and unseen sides are guesses. Also at the owner's request: a simplified flag on the Arts flagpole (the owner's decision, not McGill's permission; one switch removes it).
- **Look:** a blue-hour pixel-art style: low internal resolution scaled up with hard edges, blue snow and sky, warm lit windows and lamps, grey stone, green copper roofs, Mount Royal with its cross and a lit downtown skyline behind.
- **Weather and seasons:** time of day, clear, overcast, snow and rain, and winter, autumn and summer, with snowbanks and falling snow (with a reduced-motion switch).
- **Stairs and barriers:** stairs drawn with treads where OSM maps steps; mapped walls, fences and railings are drawn and block you (masonry can be landed on). Fences with no mapped gap block for real.
- **Activities:** bike, sledding at game sled spots, snowballs, emotes including snow angels, photo mode, Campus Dash, optional Fun Mode abilities.
- **Discovery features:** minimap and full map, place search with a straight-line arrow, campus passport, "Where on campus?" rounds, share-a-place links, campus directory page, English and French.
- **Life and sound:** ambient students, squirrels, chimney steam, procedural footsteps and ambient sound.
- **Optional online features** (account, chat, notes, tag) exist only as a local server, off by default.

## What is verified

- `npm run check` passes on the commit that carries this file.
- Screenshots at the five poses were produced from the production build on a real GPU (not a software renderer) and are in the repository.
- Frame times at 1080p were measured on both GPUs (below).
- The earlier blind review matched the Arts Building from a screenshot (see the signature-vista record). A second blind set (10 renders, 10 openly licensed photos) was judged by a reviewer who saw only anonymised files: all 10 renders were matched to their photos, but only among 10 candidates and by elimination for the weakest, so it is a weak test. Naming the building from the render alone was right 4 times in 10 (James Administration, Arts, Roddick Gates, Redpath Museum), wrong 3 times and unknown 3 times. The libraries and Macdonald Engineering are the weakest. Strathcona and McIntyre are not in the set yet.

## What is unverified or open

- **Heights and terrain accuracy are unverified.** No survey reference was found. Building heights are a surface-model percentile; 22 of 750 are still a 10 m default.
- Nothing was checked on site; stairs, doors and passages are not the real ones.
- **The McGill name is not cleared** (`SEC-001`).
- **The flag is the owner's decision**, not McGill's permission.
- **No public deployment**; the policies are drafts and online features are local only.
- The look gate was approved by a fresh independent reviewer on 2026-12-01 against `docs/art-direction.md`, with open items: stone is flat in tone and lacks carved ornament and weathering, foreground snow is featureless, the Roddick Gates asphalt looks grainy, the downtown tower windows look random, and bare-tree twigs flicker in motion (ART-102.2 stays open). Not verified: motion stability, a real 60 Hz display, summer and autumn, Low and Medium looks, phones, on-site accuracy and the flag detail.
- Performance on integrated graphics at 1080p (below). Long tasks, the walking route and a real 60 Hz display were not re-measured in this run.
- The full smoke test was not run for this change.

## Honest numbers

1080p, default look, 12 views, headless Chrome, build `00c6edb`; median / p95 / p99 in ms. Full table and caveats: `data/reports/performance.md`.

| GPU | Quality | Frame interval | GPU time |
|---|---|---|---|
| NVIDIA RTX 5060 | High | 16.7 / 16.7 / 16.8 | 0.75 / 1.50 / 4.10 |
| NVIDIA RTX 5060 | Medium | 16.7 / 16.8 / 16.8 | 0.91 / 1.47 / 1.78 |
| NVIDIA RTX 5060 | Low | 16.7 / 16.8 / 16.8 | 0.86 / 1.36 / 1.55 |
| Intel integrated | High | 33.4 / 66.7 / 83.3 | 30.17 / 44.42 / 69.12 |
| Intel integrated | Medium | 50.1 / 133.4 / 166.6 | 42.51 / 115.94 / 140.62 |
| Intel integrated | Low | 50.0 / 116.7 / 150.0 | 41.51 / 101.57 / 122.44 |

- NVIDIA holds 60 fps (headless pacing caps at 60 Hz).
- **Intel integrated graphics does not hold 60 fps at 1080p; it ran at roughly 6-30 fps here.** A High re-run agreed. This is slower than the earlier baseline (frame p95 18 ms), and Medium and Low were not faster than High, which points to contention (other programs used 13-57% of the Intel GPU) as part of the cause. The cause was not isolated and no budget was changed.
- Draw calls peak at 139 (target below 450); triangles peak at 1.35 million.
