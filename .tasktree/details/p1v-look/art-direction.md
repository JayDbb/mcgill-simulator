# ART-101 Art direction: Heure bleue

Status: [ ]
Updated: 2026-12-01
Tasktree path: phases/p1v-look/TASKTREE.md

## Goal

One written Montreal look that every visual task follows.

## Done When

Items .1 and .3 unblock other work at once. The parent closes only after real visuals exist:
docs/art-direction.md is followed by palette tokens in code, and a reviewer approves reference screenshots against it.

## Notes

None yet.

## Verification

Not started.

### ART-101.1 tokens, 2026-12-01

Drafted; awaiting independent review.

- **Old accent:** `#ed1b2f` was in `src/ui/minimap.ts`, `src/ui/fullMap.ts` (player arrows) and `src/life/bikeMesh.ts`. All three now use `PALETTE.accent`. The arrows keep their shape and white outline, so colour is not the only cue.
- **Copies:** literals equal to a palette value now come from the token (landmark snow and copper, walls, water stone, ground stone texture and its snow-speck key, night sky glow, directory highlight). Same values, so no visual change is intended from these. In `style.css`, rules below `:root` use the custom properties; the undefined `var(--accent, #c4a574)` became `var(--ui-focus)` (a visible change: tan to accent red on the listening key binding).
- **LIGHT:** `sunDirection` was read by nothing (the sun comes from `SUN` in `layers/sky.ts`) and is removed. `fogNear` and `fogFar` only faded lamp pools and are now `lampFadeNear` and `lampFadeFar`. The hemisphere and sun values drive the dusk preset. Dusk fog is `HAZE` (sky layer, colour from `PALETTE.skyHorizon`, 150 to 1050 m).
- **Test:** `tests/art-tokens.test.ts` checks the doc table against `PALETTE`, the old accent's hex and `rgb()` forms, exact `#`/`0x` copies of palette values in `src/` and `index.html`, and the `:root` copies. It does not catch near-matches, `rgb()` copies of other palette values or off-palette colours.

**This is not "every colour comes from a token".** About 440 hex literals remain outside `tokens.ts` (a count of `#rgb`, `#rrggbb` and `0xrrggbb` matches in `src/` and `index.html`, including 10 `:root` copies; `rgb()` is not counted):

| Area | Matches |
|---|---:|
| `src/render/layers` | 153 |
| `src/render/landmarks` | 102 |
| `src/render/character` | 41 |
| `src/render/props` | 40 |
| `src/render/facades` | 37 |
| `src/ui` | 36 |
| other `src/render` (mostly the lighting and weather presets) | 16 |
| `src/life` | 8 |
| `src/world` (gray box) | 5 |
| `src/viewer.ts` | 2 |

They are mostly material tones and texture bands, sky domes per time of day, the day and night light presets, weather tints, map colours (`ui/mapDraw.ts`) and the dash "captured" green. Many ground, grass, rain and roof-snow files do not import the tokens. Left as they are: no mass refactor.

### ART-101.2 references, 2026-12-01

Drafted; awaiting independent review. `docs/provenance/montreal-references.json` records 16 Wikimedia Commons files, one record each, with author, licence (CC0, public domain, CC BY or CC BY-SA), date and sha1. Two of them were already in `landmark-references.json`. No photograph is committed. 500 px renditions were viewed outside the repository to confirm the subjects. The gaps are listed in the file. The landmark photographs stay in `landmark-references.json`.

### ART-101.3 poses and screenshots, 2026-12-01

Verification by the author of this note, not by an independent reviewer.

- `src/render/poses.ts` has the five poses the art direction asks for: `vista`, `gates`, `path`, `mountain`, `downtown`. The only changes to the file since `d064bdc` (the commit that added the before images) are additions: the separate `REVIEW_POSES`.
- `docs/screenshots/before/` and `after/` each hold the five PNGs.
- `npm run build && node tools/shots.ts <dir>` ran on this machine at `edf34b2` (before the ART-101.1 edits), once as is and once with `look=gray`; all ten images saved with no page or console error. They were compared by eye with the committed ones and not committed. Framing matches at all five poses.
- **`before/` can no longer be reproduced exactly:** `?look=gray` is now lit by the dusk preset (blue sky, darker ground), while `before/` has a pale day sky. Treat `before/` as a historical record.
- **`after/` is behind the app:** it dates from `83cd950`. Today's views add buildings (clearly at `vista` and `mountain`), a foreground tree at `gates` and a round pale feature at `downtown`. It was not retaken here; ART-114 should capture fresh images.
- **Weak coverage:** `mountain` frames nearly the same view as `vista`, and the ridge and cross sit small in the distance. The poses stay fixed so that comparisons keep working.

### ART-101.4 Confirm style and default season #decision

2026-12-01. **Reviewer: independent subagent, 2026-12-01.**

- **Options:** (1) keep "Heure bleue", opening in winter at dusk with light snow; (2) keep the style and open in autumn "maple dusk"; (3) pick the season from the player's calendar date; (4) change the style (for example a daytime or non-pixel look).
- **Choice:** option 1, the proposed style unchanged. Winter, dusk and snow weather are the defaults. Autumn and summer stay selectable, with autumn the second preset.
- **Reason:** it is already what the code opens with (`DEFAULTS` in `src/ui/hud.ts`), so nothing changes. VISION asks for the campus in winter to matter, and the art direction's first pillar is winter. Blue ambient light against warm windows also carries readability. A fixed default is deterministic (SPEC §9.2) and keeps pose screenshots comparable, which option 3 would not. Options 2 and 4 would redo the base look that `weatherLight.ts` and the other presets are defined against.
- **Limit:** this is a judgement about the proposal. It is not a visual approval; ART-114 still compares the poses with the art direction.
- **Reverse:** to change the default season, edit `DEFAULTS` in `src/ui/hud.ts` and run the tests. A saved choice (`mcgill.hud.v1`) wins over the default, so change that key too if returning players must see the new one. `BASE_PREFERENCES` in `src/render/environment.ts` names the base look the other presets depart from; leave it unless the base light and sky are re-authored. A style change also edits `docs/art-direction.md` and `src/render/tokens.ts` (and the `:root` copies in `style.css`), then retakes the five poses.

### Independent review, 2026-12-01

ART-101.1-.4 approved [x]. About 440 hard-coded colour literals remain (author's count); the `after/` screenshots are stale; reference coverage of the campus is thin. The parent stays open until reference screenshots are approved.
