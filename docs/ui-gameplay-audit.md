# UI and gameplay audit (responsive, aesthetic uniformity, discoverability), 2026-12-02

Read-only audit by a fresh agent at two baselines (48e6ff2 full run of 8 viewports; d754577 re-run of 1280x720, 844x390, 390x844, 360x640 plus the snowball script and the layout tests; the later one wins). Screenshots stay local (gitignored). The safe-area finding comes from source only: headless Chrome cannot emulate a notch.


Audit only; no source file was edited or committed. Tooling is in the worktree's gitignored `artifacts/audit/` (`audit.ts`, `late.ts`, `tour.ts`, `snow.ts`, `probe.ts`).

W = `/home/autobrik/Projects/personal/mcgill-simulator/.claude/worktrees/agent-ae73511379bf17461/artifacts`

Two baselines, because the gameplay agent landed changes while I worked:
- **Baseline A, commit 48e6ff2**: all 8 viewports, 23 states each. Screenshots in `W/audit-48e6ff2/`. This is the only full-matrix run.
- **Baseline B, commit d754577** (origin/main at the end): re-run of 1280x720, 844x390, 390x844 and 360x640 (HUD, Settings, menu, FR), the snowball script, `hud-layout` and `features-menu`. Screenshots in `W/audit/`. Where B differs from A, B wins.

What landed between A and B and is therefore NOT reported as missing: a persistent bottom action bar with keys; a mouse "Throw" slot first in the bar; the idle prompt "Click to throw snowballs · students will throw back"; short camera labels (the "First per... / Camera ..." clipping is gone); one key per action (E = bike, F = Use, V = first person, Q = shoulder, J = snowball, C freed); Tour button in the top-right tools; campus tour off until activated; Campus Dash demoted from the idle prompt.

The old `src/ui/helpHint.ts` (5 s hint) does not exist on origin/main. The action bar replaced it and is persistent.

Method: headless Chrome via playwright-core, `channel: "chrome"`, built game on `vite preview`. 1920x1080, 1366x768, 1280x720 and 1024x768 are desktop; 768x1024, 844x390, 390x844 and 360x640 use `hasTouch` + `isMobile`. Real keys, `__sim.place` for placement. Each state was scanned in the DOM for off-screen boxes, control overlaps, text under 12 px, tap targets under 44 px, clipped text and canvas size.

## 1. Responsive results

Canvas: `#view` fills the viewport at every size (768x1026 at 768x1024 is a 2 px overshoot with no scroll). No page-level horizontal or vertical scroll at any size. Panels (Settings, quick menu, passport, directory) scroll internally.

Existing layout tests (run on d754577, same failures on 48e6ff2):
- `tests/hud-layout.browser.ts`: **FAIL**, 548 overlaps in 83 scenarios (18 ok). All involve the Snow fight health bar (`#snowfight-hud`: `.sf-row`, `.sf-status`, `.sf-fill`).
  - Real overlaps: `.sf-status`/`.sf-row` over `.touch-stick`, `.touch-snowfight`, `.touch-menu`, `.touch-glider`, `.touch-fly-dive`, `.touch-emote`, `.touch-swing`, `#chat-touch` and `#credits`, on 360x640, 390x844 and 844x390.
  - Also `#hud-prompts x #hud-bike` (19, new at B) and `#whereis-round` over `#map-open`, `#passport-open`, `#settings-open` and `#hud-tools` on 390x844 and 360x640.
  - Desktop action-bar scenarios show only `.sf-ghost x .sf-fill` (83 times). That is the intended ghost trail over the fill, so the test needs an exemption for it, and `#hud-prompts x .sf-status` (3 px) at 1280 and 1920.
- `tests/features-menu.browser.ts`: **FAIL** at the phone step, `#features-close fits the phone screen`. The desktop steps pass, including "Z opens the menu right after Enter Campus" and "J/C starts a snowball with no click".
- `tests/settings-scroll.browser.ts`: ok at 1280x720, 1024x600, 390x844 and 844x390 landscape. Only run at A.

### Findings table

Severity: H = high, M = medium, L = low. Paths are relative to W. "A" = `audit-48e6ff2/`, "B" = `audit/`.

| # | Area | Viewport | Sev | Finding | Screenshot | Suggested fix |
|---|---|---|---|---|---|---|
| R1 | Full map (M) | 844x390 | H | Footer (hint line and **Teleport**) is below the screen (`#full-map-teleport` y=394 on a 390 px screen, `div.full-map-footer` 29,394 786x34). The map cannot be teleported from on a phone in landscape. | A/844x390-08-map.png | Cap `#full-map` at `100dvh`, let the canvas flex-shrink, keep the footer in flow. |
| R2 | Snow fight bar | 390x844, 360x640, 844x390 | H | Health bar (`#snowfight-hud`) sits on the touch dock: covers a dock button (Fight/Glider/Swing/Menu depending on state), overlaps the stick and the credits box; its status line is 9.8 px. Test red. | B/360x640-05-hud-t10.png, B/360x640-03-hud-t1.png | On touch put the bar in the top band under the clock or above the dock; remove or enlarge the status line; exempt `sf-ghost` in the test. |
| R3 | Quick menu (Z) | 390x844, 360x640, 844x390 | H | The list is taller than the screen and `#features-close` ends up off screen (test `features-menu` fails on it). | A/390x844-09-menu.png | Make the dialog `max-height: 100dvh` with a sticky header and close button. |
| R4 | HUD, clock and minimap | 360x640, 390x844, 844x390, 768x1024 | M | The clock pill (`#hud-status`) starts at x=58-72, inside the minimap disc (16-124 or 148). The "17:30" text is half hidden. | B/360x640-05-hud-t10.png, A/844x390-05-hud-t10.png | Shift the pill right of the minimap or put it under it at under 900 px. |
| R5 | Full map | 390x844, 360x640 | M | Map canvas draws in the upper part of its frame and leaves a blank parchment block below; "Sled spot" and "Ski spot" labels clip at the left edge. | A/390x844-08-map.png | Size the canvas to the frame's aspect ratio; clamp label x. |
| R6 | Top-right tools | 360x640 | M | With the Tour button added, the gear wraps to a second row and passport and map are 35x35. | B/360x640-05-hud-t10.png | Use 44 px targets and a fixed 2x2 or a single row with an overflow menu. |
| R7 | Tap targets (touch) | 768x1024 down to 360x640 | M | Under 44 px: `#map-open`, `#passport-open`, `#settings-open` 35x35; `#share-open` 122x39; `#credits-toggle` 63x20; `#directory-open` 95x17; `#language` 74x19; OSM link 15 px high. In dialogs: Settings tabs and Resume 34-35 px, passport "Set waypoint" buttons 76x25, map Close/Teleport 35 px, Find panel buttons 29 px. | A/390x844-05-hud-t10.png, A/390x844-10-passport.png | One `min-height: 44px` rule for coarse pointers. |
| R8 | Text size | all | M | Under 12 px: touch-dock labels 9.8 px (Tour 8.4 px), `.sf-status` 9.8 px, `.sf-value` 9 px, `#chat-hint`/`#hud-temp`/`#hud-season-label` 10.9 px, key caps in action bar 8.4 px (`.bar-key`, `actionBar.css:61`) and `kbd.keycap` in Settings 10 px, `#credits-toggle` 10.5 px, badge "0/88" 8.7 px, passport small text 10.9 px. About 15-33 hits per HUD state. | A/1280x720-05-hud-t10.png (json: `results-all.json`) | Floor at 12 px (0.75rem); `actionBar.css:37,61`, `snowfight.css:14,47,55`, `winterfun.css:38`, `style.css:150,158,408,448,573,965,1456`. |
| R9 | Safe area | iPhone | M | `index.html:5` is `width=device-width, initial-scale=1` without `viewport-fit=cover`, so the `env(safe-area-inset-*)` in `--edge-*` (`style.css:65-68`) always evaluate to 0 on iOS: dock and credits sit under the home bar, top tools under the notch in landscape. Could not be emulated in headless Chrome; this is from the source. | n/a | Add `viewport-fit=cover`. |
| R10 | Settings tabs | all | M | Panel is re-centred when the tab changes height: the tab bar moves (Controls panel top 95 px, Environment 83, Character 17, Online 190 at 1280x720). | A/1280x720-06-settings-controls.png, -environment, -character, -online | Top-align the panel or give the tab bodies a common min-height. |
| R11 | Settings, Controls rows | 360-390 wide, also 1280 | L | Row labels are cut: "Use (sled, skis, tennis, snowm...", "Bike (call, ride, dismount)", "Move forward" (clipped 80 px vs 86). | B/360x640-06-settings-controls.png, B/1280x720-06-settings-controls.png | Wrap to two lines or shorten the labels. |
| R12 | Touch wording | touch | M | Keyboard text on touch: tennis prompt "Hold 7, then release ... Esc leaves"; Settings intro "Desktop keys: ..."; quick menu shows key caps. | A/390x844-13-tennis.png | Pick text by `pointer: coarse`. |
| R13 | French | all | L | Labels clip in the dock: "Bonhomme" (48>46 px) on touch, and (at A) "Boule de neige", "Vue subjective" in the bar (fixed at B). Settings, menu and HUD fit otherwise. | B/390x844-07b-hud-fr.png | Shorten or allow 2 lines. |
| R14 | Prompt position | 1024x768, 844x390, 390x844 | L | The context prompt pill floats at mid-screen over the avatar (y about 465/190/280) while at 1280x720 and up it is at the bottom centre; ART-119 says bottom centre. | A/1024x768-05-hud-t10.png | Anchor it to the bottom band. |
| R15 | Credits and Share | phones | M | Share this place (button) plus the credits box (about 108 px tall, bottom right) permanently cover a quarter of the lower play area on phones, and show through under every dialog. Share is not in the ART-119 HUD plan. | B/360x640-05-hud-t10.png | Collapse credits to an "i" button on touch; move Share into the quick menu. |
| R16 | Pointer lock | desktop | M | Pointer lock is requested right after Play (`document.pointerLockElement === #view`), and while locked no mouse click reaches any HUD control (Playwright: `#settings-open` and every action-bar slot "canvas intercepts pointer events"; fine after `exitPointerLock()`). The on-screen commands are display only until Esc, and Esc opens Settings. | probe output | Say "Esc frees the cursor" on screen, or unlock while the pointer is over a HUD control. |
| R17 | Photo mode | all | L | The photo panel works at all sizes; on 390x844 it is a short sheet with "Camera and scene" collapsed. Its heading is bold sans and **Save photo** is bright scarlet (see uniformity U5, U6). | A/390x844-12-photo.png, B/1280x720-12-photo.png | n/a |

Screens that passed with no layout problems: title at all 8 sizes (the eyebrow "Discover the campus" is tight against the vista and "Montréal · Québec" wraps on 390 wide, cosmetic), Settings (all 5 tabs, scroll fine), directory/search (P), passport (K), tennis HUD, tour card, snowman buttons, photo mode.

## 2. Uniformity (ART-119)

Fonts measured on screen across all states: IBM Plex Sans 7811 text nodes, IBM Plex Mono 2211, Cormorant Garamond 144, **ui-monospace 208**, **Arial 56**. The last two are not from the tokens.

| # | Inconsistency | Where (file, selector) | Screenshot | Sev |
|---|---|---|---|---|
| U1 | "Account and safety (local test)" is an unstyled native button (Arial, white fill) in the Settings footer on every tab. No `btn-*` class. | `index.html:341` `#social-open`; `ui/social/social.css:41` only styles focus | A/1280x720-06-settings-environment.png | M |
| U2 | Native `<select>` for language in the credits box is white with Arial, against the dark title language select. | `#language` in `#credits` | B/1280x720-05-hud-t10.png | M |
| U3 | Panel fill is the old navy `rgb(20 24 38 / 70%)` (Heure bleue deep shadow), not `--mc-ink` `rgb(28 34 38)` or `--panel-glass`: quick menu, share, wayfinding, where-is, winter-fun, tennis HUD, action bar (`rgb(20 24 38 / 62%)`, hover `rgb(34 40 62)`, active `rgb(70 56 28)`). | `features/menu.css:22`, `ui/share/share.css:20`, `ui/wayfinding/wayfinding.css:20`, `ui/whereis/whereis.css:48`, `winterfun/winterfun.css:27`, `activities/tennis/tennis.css:15`, `features/actionBar.css:40,48,50` | B/1280x720-14b-tour-stop-card.png | M |
| U4 | World snow-blue `rgb(143 163 200)` (= `#8fa3c8`) used as a border and fill in UI: tennis HUD border, wayfinding fill, three places in `style.css`. The brief keeps world colours out of the interface. | `tennis.css:13`, `wayfinding.css:66`, `style.css:1057,1419,1453` | A/1920x1080-13-tennis.png | L |
| U5 | Panel headings are bold Plex Sans 16 px, not Cormorant: Find a building, Photo mode, share, social ("Account and safety"), and the tour card stop title. Settings, Quick menu, Explore the campus and Passport use Cormorant. | `wayfinding.css:34`, `photo.css:30`, `share.css:31`, `social.css:17` (`font-size: 1rem` with no `--display-font`) | A/1920x1080-12-photo.png (via the Find panel), B/1280x720-12-photo.png | M |
| U6 | Primary action colour: Photo mode "Save photo" is bright `--ui-accent` scarlet with `#fff` text. Everywhere else the primary is burgundy (`Enter Campus`, passport Close, `Teleport`). Scarlet is meant for markers only. | `photo/photo.css:44` | B/1280x720-12-photo.png | M |
| U7 | Key caps in the quick menu use `ui-monospace, monospace` (about 208 text nodes); everywhere else key caps are IBM Plex Mono (`--figures-font`). | `features/menu.css:38` | A/1280x720-09-menu.png | L |
| U8 | Hard-coded system fonts: chat bubble `system-ui` 0.7rem, `#hud-dash` `system-ui`, `.title-customise button` `system-ui`; debug and fps are fine (dev). | `style.css:661,1065,1766` | n/a | L |
| U9 | Hex outside tokens: `#fff` (`photo.css:44`), chat bubble `#f4f6fa` (`style.css:660`), boot gradient `#2c2426/#12161a` (`style.css:590`), snowfight `#000/#fff` shadows (`snowfight.css:29,55,57`), high-contrast block (expected). The `--mc-*` tokens themselves are used consistently otherwise; 45 `rgb()` literals remain in `style.css`. | as listed | n/a | L |
| U10 | Radii: tokens are 4/6/8 px (`--radius-sm/md/lg`), but 10 uses of `0.35rem` (5.6 px) in `style.css`, plus `0.25rem`, `0.3rem`, `0.5rem`, `0.6rem`, `1.4rem`, 3 px, 5 px, 999 px elsewhere (`actionBar.css:42,64`, `menu.css:40`, `tennis.css:14`, `snowfight.css:51`, `emotes.css:16`). Visible in a screenshot as slightly different corner rounding between the bar slots, the dock and the panels. | as listed | B/1280x720-05-hud-t10.png | L |
| U11 | Three button languages in the HUD: square icon buttons (map, passport, gear, Tour pill), round dock buttons (touch), bar slots with key caps; Share this place is a `.panel` text button. Round and square are not shared. | `style.css .icon-btn`, `.touch-btn`, `actionBar.css .bar-slot`, `share.css #share-open` | B/390x844-05-hud-t10.png | L |
| U12 | Dark and light: panels are dark, the passport is the cream page in a burgundy cover (as ART-119). The character preview is a white and grey box in the dark Settings, and the Passport popups use cream. These are by design but the preview looks like a leftover. | `characterPreview.ts` | A/1280x720-06-settings-character.png | L |
| U13 | Settings Display tab: "Hide HUD (\)" checkbox has tighter spacing than its siblings. | `style.css`, Display tab checkboxes | A/390x844-06-settings-display.png | L |
| U14 | Icons: thin outline pixel icons in the action bar and top tools, but the touch dock has text-only circles and the snow fight uses a "❄" glyph. Two icon vocabularies. | `barIcons.ts`, `touchControls.ts`, `snowfight/hud.ts` | B/390x844-05-hud-t10.png | L |

English and French label lengths: titles, Settings, menu, HUD and passport fit at all tested sizes except the three clipped labels in R11 and R13. The French strings are 15-30% longer ("Boule de neige", "Vue subjective", "Bonhomme").

## 3. Gameplay adequacy on desktop

### On-screen commands (as of d754577)

- Persistent bottom action bar, centred at 1280 and up and compact on the left at under 1100 px: Move (WASD), Sprint (Shift), Jump (Space), Bike (E), Use (F, dimmed with the reason on hover), Throw (a mouse icon, in winter), Photo (Y), Fly (X), 1st person (V), Shoulder (Q), Menu (Z), "?" which opens Settings, Controls. It does **not** disappear after 5 s (there is no helpHint.ts); it stays at t=1, 5 and 10 s.
- The idle prompt `#hud-prompts` says "Click to throw snowballs · students will throw back" in winter. At A it said "H Campus Dash". Contextual prompts appear over the bar: "E · play tennis on this court · Z: menu for practice" (A/1920x1080-13-tennis.png), "Packing a snowball…", "J · throw the snowball (aim with the camera)".
- Not shown anywhere on the HUD: mouse look (and that the pointer is already locked), Esc (frees the mouse and opens Settings), M map, P search, K passport, U share, I game, O clear waypoint. The top-right map, passport, gear and Tour buttons have no key in their label or tooltip. The Settings, Controls tab is the full list; its intro line was stale at A ("Desktop defaults ... E ride ..." with no snowball) and is updated at B ("Desktop keys: ... E bike ... F use ...").
- Items that stay hidden until the context fits (sled L, skis, tennis E, tour) appear in the bar only when they apply: at A "L Sled" and "E Bike" appeared dimmed; at B the bar shows Bike (E) always and Use (F) dimmed with "Nothing to use here".
- Docs stale on origin/main: `docs/controls.md` still says E rolls snow, J/C throws, Fly is X or 5 and the tour is read with E; the code now has J for the snowball, F for use, E for bike and tour off until activated.

### Snowball reproduction

Setup: Chrome 1280x720, winter and snow weather (the default), `__sim.place(-120,-60,0)` onto the Lower Field (level open ground), canvas never clicked, real key presses.

**At 48e6ff2** (keys C and J, E for context):
1. 1 s after Play, press C: nothing (`hand=empty`). The game ignores keys during the spawn transition (`transitionT !== null` in `canAct`), with no feedback.
2. On open ground, C: `hand=packing`, prompt "Packing a snowball…". After 0.7 s `hand=ready`, prompt "C · throw the snowball (aim with the camera)". A second C: `hand=throwing`, then the ball flies and puffs. **It works.** J does the same.
3. E on open ground does nothing (`hand=empty`, `rolling=null`); the bar shows "E Use, Nothing to use here" dimmed. E rolls a snowball only beside an unfinished snowman or while rolling, since 86d2cf3 and a64a65a (the snowman is menu only).
4. Mouse: with the pointer already locked after Play, mouse-down = packing ("Packing a snowball… release to throw"), mouse-up = ball in flight. It works, with no click needed.
5. Idle prompt showed "H Campus Dash", with no snowball hint; the only hint was the tiny 9.8 px line "Snow fight: students will throw back. Click to throw." above the health bar.
6. Keys with a focused HUD button or select still work (C packed with the gear focused). With Settings open, keys are ignored by design.
7. Summer or clear weather: C shows "No snow here: snowballs need winter or snow weather" in the prompt.

**At d754577**: J packs (prompt "Packing a snowball…") and J again throws ("J · throw the snowball (aim with the camera)"); the mouse hold throws; the bar has a "Throw" slot with a mouse icon; the idle prompt says "Click to throw snowballs". C no longer throws; E now means bike and F use.

Why the owner's "it does not let me pick up snow and throw" could happen, ranked:
- **E is the natural "pick up" key, and it does nothing on open ground.** At A the dimmed "Use" slot gave no reason without hover; at B it is F, still dimmed. Snow is never "picked up" as a Use action; it is packed with J or the left mouse.
- Keys were silent for the first 1-2 seconds after Play (spawn transition), and in tennis, on a bike, sled or skis, while snowed under, or with a panel open, with no on-screen reason (only the missing-snow case has a message).
- The mouse works only when the pointer is locked or the canvas has been clicked; after a panel closes the player must click once. The bar's Throw slot cannot be clicked while the pointer is locked (R16).
- The throw is a flat 38 m/s shot with a tiny ball, hard to see in third person (A/snow-04-c-wait.png). At A the pack-and-wait model (tap, wait 0.7 s, tap) differs from "hold and release" and was shown by a 9.8 px line.
- Snow fight opponents are on by default and throw back; a player who is hit may think the game is "taking" the ball.
- The environment must be winter or snow weather, or snow cover > 0; otherwise the reason appears only after a try.

Screenshots: A/snow-03-c-once.png and A/snow-04-c-wait.png (packing and ready), `W/audit/snow2-*.png` (B). Logs: `W/audit/snow.log` (A) and `W/audit/snow2.log` (B; the labels in snow2.log say "C" where the key pressed was J because of a sed swap).

### First run

After Enter Campus: the place banner "Lower Field", the action bar with keys, the idle prompt, the health bar and a 9.8 px snow-fight line. Move (WASD), sprint, jump, menu (Z), photo, fly and camera discoverable from the bar. Not discoverable without Settings: look with the mouse (it just works because the pointer locks), Esc, map (M, only the top-right icon), search, passport, share. The "?" opens Controls. The new player sees no on-screen "look around with the mouse" or "Esc to release" text.

## 4. Top 10 fixes

### (a) Clear bugs

1. R2 Snow fight bar on the touch dock and credits (also turns `hud-layout` green after exempting `sf-ghost`; 548 overlaps).
2. R1 Full map footer and Teleport off screen at 844x390.
3. R3 Quick menu close button and bottom items off screen on phones (`features-menu` red).
4. R4 Minimap over the clock at 360 to 844 wide.
5. R9 `viewport-fit=cover` for the safe-area tokens.

### (b) Design uniformity

6. U1 plus U2 style `#social-open` and the language select like the other buttons.
7. U3 plus U4 replace `rgb(20 24 38)` and `rgb(143 163 200)` panels with `--panel-glass` and `--panel-border`.
8. U5 plus U6 Cormorant headings on Find, Photo, Share, Account and tour; Save photo burgundy instead of scarlet.

### (c) Discoverability

9. R16 plus first run: tell the player the mouse is captured and Esc frees it; give the top-right buttons their keys (M, K) in the tooltip; one line "Move the mouse to look".
10. Snowball: make F (Use) or a clear prompt say "Hold left mouse or J to pack and throw snow", explain the silent cases (transition, bike, tennis) and update `docs/controls.md` to the new keys.

## 5. Counts

Findings: 17 responsive (R1-R17) and 14 uniformity (U1-U14), 31 in all.
- High: 3 (R1, R2, R3).
- Medium: 15 (R4-R10, R12, R15, R16, U1, U2, U3, U5, U6).
- Low: 13 (R11, R13, R14, R17, U4, U7-U14).

## Conclusions for the owner (summary recorded 2026-12-02)

Scope: 8 screen sizes, about 23 states each, real key presses. 31 findings: 3 high, 15 medium, 13 low. The audit agent stopped when the owner asked; the report was already written and pushed. Status: none of the fixes below was taken by anyone at the time of writing; they are listed in `.tasktree/journal.md` for the gameplay seat and Justin.

**Snowball.** It works: on level, open winter ground the left mouse button packs and throws, and J packs and throws again. The owner's complaint is about discovery, with four causes:
- E does nothing on open ground, and it is the natural key for "pick up".
- Keys are ignored without any message for 1 to 2 seconds after Play, and also on the bike, sled, skis and tennis court.
- The bar's "Throw" button cannot be clicked while the pointer is captured; only Esc releases it.
- `docs/controls.md` still listed the old keys (the key work of d754577 and later changed the keys again: check it against `DEFAULT_BINDINGS` before trusting it).

**Clear bugs, the three high ones first.**
1. The snow fight health bar overlaps the touch buttons, the joystick and the credits box (548 overlaps in 83 scenarios; `hud-layout.browser.ts` fails). The 83 desktop ones are the intended ghost trail over the bar and must be exempted in the test.
2. `features-menu.browser.ts` fails at the phone step: the quick menu's close button is off screen on phones.
3. The full map's Teleport footer is off screen at 844x390.
4. The minimap covers the clock between 360 and 844 px wide.
5. `viewport-fit=cover` is missing from the viewport meta, so the notch safe-area inset is always zero on iPhone. Found from source only, because headless Chrome does not emulate a notch.

**Uniformity with the new interface.**
- The "Account and safety" button and the language select are unstyled native controls.
- Some panels use the old navy and snow-blue colours instead of `--panel-glass` and `--panel-border`.
- The headings of Search, Photo, Share, Account and Tour are not in Cormorant, and "Save photo" is scarlet instead of burgundy.

**Control discovery.**
- Tell the player that the mouse is captured and that Esc releases it.
- Put the M and K keys on the top-right buttons.
- Add a line such as "hold the left click or J to pack and throw snow" and explain the cases where it does not respond.

Already done by the gameplay seat before the second baseline, so not counted as findings: the bottom action bar, the "Click to throw snowballs" prompt, and the shorter camera names.

The full list, with screenshots kept local, is in the sections above.
