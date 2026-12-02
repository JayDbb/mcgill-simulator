# ART-119 Montréal Collegiate interface

Status: [x]
Updated: 2026-12-02
Tasktree path: phases/p2-polish/TASKTREE.md

Owner: Justin's lane (`{owner:justin-cursor}`). Brik does not take this task.

## Decision

The owner supplied a design study on 2026-12-02 and named the language Montréal Collegiate. It is the interface. The 3D world stays Heure bleue (`docs/art-direction.md`, pixel look, winter dusk). Do not recolour the campus, the lighting, or the character to match these swatches.

The study is a direction, not artwork to copy. Do not trace its photographs, its illustrated menu, or the antique maps in the map section. Draw our own stamps and map marks. No McGill logos, crests, shields, or flags beyond the flag already decided in `.tasktree/details/decisions/mcgill-flag.md`. These colours are our interface tokens. They are not the university's brand guidelines and they do not imply endorsement.

Five qualities: heritage, nostalgia, a cinematic still, editorial type, and a quiet screen. A screenshot of the campus should stay readable with the interface almost out of the way.

## Colour

Use scarlet rarely: a marker, a discovery, a selected item. Burgundy is the primary action. Limestone, parchment, and ink carry the panels.

| Token | Hex | Use |
|---|---|---|
| Scarlet | `#ED1B2F` | Identity accent only |
| Burgundy | `#821E32` | Primary buttons |
| Parchment | `#F3EBDD` | Light surfaces, the passport page |
| Limestone | `#B9B1A3` | Secondary controls |
| Ink | `#1C2226` | Dark panel fill |
| Mount Royal | `#465746` | Map landscape |
| Brass | `#C4A46C` | Discoveries and rewards |
| Winter white | `#FAF8F3` | Primary text on dark panels |
| Slate | `#30383E` | Secondary panels |

The world accent stays `#c8102e` in `src/render/tokens.ts`. Do not put `#ED1B2F` back into the 3D palette. `ART-101.1` removed it from the world on purpose.

## Type

Self-host. No font CDN. Record the licence before adding a file, the same way IBM Plex Sans is recorded.

- Display, for titles, landmark names, the menu, and discoveries: Cormorant Garamond or EB Garamond (SIL OFL).
- Interface, for settings, controls, navigation, and chat: Source Sans 3 or the IBM Plex Sans already in `src/ui/fonts.css`. Inter is allowed if it is OFL and self-hosted.
- Figures, for the clock, key names, and timings: IBM Plex Mono (SIL OFL).

The wordmark is the product name: a small "Montréal · Québec" line, then "McGill" and "SIMULATOR", then a short tagline. English and French. No crest beside it.

## Components

- Corner radius 4–6px. The title's primary button may be slightly rounder, not a pill.
- Panel border 1px, low contrast. Panel fill 85–94% opaque, dark enough to read.
- Space on a 4, 8, 12, 16, 24, 32px scale.
- Buttons 36–44px tall. HUD text 12–14px. Menu text 14–16px.
- Icons are thin outlines, one weight.
- Motion is a 150–250ms fade. Honour reduced motion.
- Soft shadow only. No glass blur, no gradient fills on buttons, no neon, no thick strokes.

## Screens

Title (`src/ui/title.ts`, `src/ui/style.css`). Keep the bottom-weighted layout and the real 3D vista behind it. The camera already moves between campus shots; show the place name as a quiet caption. The main action reads "Enter Campus" / "Entrer sur le campus", not "Play". Keep Character, Explore, and Settings within reach. Keep the EN/FR control. Keep the line that this is an independent fan project.

HUD (`src/ui/hud.ts` and the panels it hosts):

- Top left: round minimap and the current place.
- Top centre: time, temperature, and season. No weather or season dropdown on the HUD.
- Top right: map, passport, settings.
- Bottom left: campus chat entry.
- Bottom centre: the context prompt (ride, interact).
- Bottom right: controls, collapsed until asked. The long key list stays in that panel.
- Weather and season move into the environment settings that already exist.
- A photo preview dismisses itself. Map and photo credit stay reachable (`ART-110.4`).

Passport (`src/ui/passport/`). Present it as a cream page in a dark cover. "Places I've been." Visited places are a round line stamp and the name. Unvisited places are a dashed circle. Serif for the title, the existing visit list underneath. Do not add illustrations copied from the study. A stamp is a simple original line drawing, or the place name alone if a drawing is not ready.

Map (`src/ui/fullMap.ts`, `src/ui/minimap.ts`). The minimap stays a small working disk. The full map uses parchment, muted green ground, limestone building footprints, slate streets, burgundy markers, and serif names. Contours around the mountain stay subtle. This is drawn by us. Do not reproduce a historical map.

## Done when

Each child has been checked in the running game at desktop width and at 390px, in English and French. A fresh reviewer compares screenshots with this file and says the interface matches the language without covering the campus. Mark `[x]` only after that review. The 3D world is unchanged.

## Verification

`npx tsc --noEmit`, `npx eslint .` on the UI files, and the HUD, title, passport, map, and locale tests those files already have.
