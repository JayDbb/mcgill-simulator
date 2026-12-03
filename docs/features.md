# Features

What is built and reachable in the running game, where it lives, and how to try it. This lists only what exists. Plans stay in `SPEC.md` and `.tasktree/`. Everything is unofficial, not affiliated with McGill University, and **none of the geometry or heights has been checked on site**; see the README's Known inaccuracies. Controls are in [controls.md](controls.md). Run with `npm run dev`; the browser checks named below need `npm run build` first and a local Chrome.

## Query parameters

| Parameter | Effect | Code |
|---|---|---|
| `?look=gray` | Plain gray-box buildings and ground, no props, no landmarks or barriers in collision | `src/main.ts`, `docs/architecture.md` |
| `?life=1` | Turns on ambient students, squirrels and steam (needs a density other than Off in Settings, Display) | `src/main.ts`, `src/life/` |
| `?pose=vista\|gates\|path\|mountain\|downtown` | Holds the camera at a fixed review pose | `src/render/poses.ts` |
| `?at=<code>` | Starts at a shared spot, see "Share this place" | `src/ui/share/` |
| `?coat=red\|mustard\|teal\|violet\|slate\|forest` | Starts with that coat colour and remembers it | `src/ui/characterSettings.ts` |
| `?pixel=on\|off`, `?dither=1` | Pixel look on or off, dither | `src/render/layers/pixel.ts` |
| Random start (`?spawn=<id>`, `?spawn=fixed`, `?spawnseed=<n>`) | Real players appear at one of 14 curated, checked-safe places inside the grounds (about 40% near the McCall MacBain House, the rest at the Lower Field, Arts lawn, Quad, Redpath, Burnside, Roddick Gates, Leacock and others), never the same one twice in a row (last id kept in localStorage). The choice is made before loading, so the first built ring is centred on it. Automation (`navigator.webdriver`), `?spawn=fixed`, `?pose=` and share links (`?at=`) keep the old fixed Roddick spawn (`PLAY_SPAWN`). Respawn and Home return to the chosen start. To add a place, append it to `SPAWN_POINTS`; `tests/spawn-points.test.ts` checks walkable, open, reachable, avatar visible | `src/ui/spawnPoints.ts`, `src/ui/spawn.ts`, `tests/spawnSafety.ts` |
| `?load=full\|progressive` | PERF-506: `full` builds the whole campus before Play (what automation gets by default, so tests that teleport anywhere keep working); `progressive` builds the 150 m round the spawn before Play and the rest in rings between frames (the default for people). A review pose or a shared link (`?at=`) always waits for the whole campus | `src/main.ts`, `src/render/progressive/`, `src/core/progressive.ts` |
| `?cull=0` | Measurement only (PERF-501.2): turns the distance culling of world chunks off (default on); three's frustum test stays | `src/main.ts` |
| `?cell=N`, `?cell=name:N,name:N` | Measurement only (PERF-501.2): side of a world cell in metres, 64-4096 (default 384), for all meshes or per mesh (`buildings`, `terrain`, `roof-snow`, `ground-details`) | `src/render/chunks.ts` |
| `?lines=N`, `?samples=N` | Measurement only (PERF-501.3): replace the quality level's internal line count (60-2160) and multisample count (0, 1, 2 or 4) | `src/render/layers/pixelMath.ts` |
| `?view=directory` | A map and search list of the named campus places, without the game | `src/ui/campusDirectory.ts` |
| `/viewer.html` | The map data drawn from the pack | `src/viewer.ts` |

## World

| Feature | Where | Try it |
|---|---|---|
| Terrain, 4 m grid from the federal 1 m model | `src/world/terrain.ts`, `tools/pipeline/terrain/` | Walk the Lower Field slope up to the Arts steps |
| Buildings from OSM footprints, heights from a surface model; facades, windows, doors, flat and pitched roofs, roof snow | `src/render/layers/facades.ts`, `src/render/facades/` | Look around from the spawn; compare with `?look=gray` |
| 12 hand-built landmarks: Arts, Roddick Gates, Redpath Museum, McLennan and Redpath libraries, Leacock, Burnside, Schulich, Macdonald Engineering, James Administration, Morrice, Strathcona, McIntyre | `src/render/landmarks/` (one line each in `registry.ts`) | `?pose=gates`, `?pose=vista`; `node tools/landmark-shots.ts` takes the review screenshots |
| Roads, paths, grass and pitches painted from vectors; stairs with treads and some cheek walls | `src/render/layers/ground/`, `ground/stairs.ts` | Walk up the Arts steps |
| Walls, fences and railings from OSM, drawn and blocking; masonry is landable | `src/world/barriers.ts`, `src/render/layers/barriers.ts`, `tools/pipeline/barriers.ts` | Walk into the fence across the Lower Field |
| Trees, lamps, benches, bins, bike racks, bollards, signs from OSM, plus our own artistic props; posts collide | `src/render/layers/props.ts`, `src/render/props/`, `src/world/propCollision.ts`, `tools/pipeline/props/` | Walk along the main paths at dusk |
| Water: OSM fountains and streams, solid for walking and riding | `src/render/layers/water.ts`, `data/water.json` | Look for fountains; you cannot walk into them |
| Time of day, weather (clear, overcast, snow, rain), seasons (winter, autumn, summer), snowbanks, grass | `src/render/environment.ts`, `src/render/weatherLight.ts`, `layers/{sky,snowfall,rain,snowbanks,grass}.ts` | HUD selects for Time, Weather, Season |
| Pixel look, dusk light, bloom | `src/render/layers/pixel.ts`, `duskLight.ts`, `docs/art-direction.md` | Settings, Display, Pixel look |
| Readable nights (ART-117): moonlit hemisphere floor, snow bounce, lifted paved ground, stronger lamp pools, avatar night rim; luma targets and a headless-Chrome measurement | `src/render/lighting.ts`, `weatherLight.ts`, `layers/duskLight.ts`, `nightRim.ts`, `tools/night-luma.ts`, `tools/night-targets.ts`, `tests/night-readable.test.ts` | HUD Time: Night; `node tools/night-luma.ts night` after a build |
| Chunked drawing and distance culling | `src/render/chunks.ts` | Debug overlay (backquote) shows visible chunks |

## Movement and activities

| Feature | Where | Try it |
|---|---|---|
| Walking, sprint, jump, slopes, stairs; fixed 60 Hz simulation | `src/player/controller.ts`, `src/core/fixedStep.ts` | Move around |
| Camera presets, first person, wall and ground clearance | `src/camera/` | V (camera) |
| Bike, bike racks, bell, tracks in snow | `src/player/bike.ts`, `ride.ts`, `bikeRacks.ts`, `src/life/bikeMesh.ts`, `src/render/layers/bikeTracks.ts` | E calls your bike, rides and gets off (B is a hidden alternate) |
| Sledding (winter, at game sled spots) | `src/activities/sled.ts`, `spots.ts`, `activities.ts` | Winter season, go to a sled spot (marked on the map), L |
| Snowballs (winter) | `src/activities/snowball.ts` | Winter season, C then C (J works too) |
| First-person hand (FEAT-227): in first person (V) only a right arm in your own coat sleeve and mitten shows, drawn over the world by the pixel pass with its own depth range, with idle sway and a walk bob (none with reduced motion). It packs (the ball grows, both hands cup it, crumbs fall), holds the ball up, and throws (wind-up, the ball leaves at the throw event, the arm returns). The body is hidden and its shadow stays; hidden while riding, flying, in an emote or photo mode. One `ViewmodelState` (item, hand, pack 0..1, swing 0..1) drives it; racket and ski poles use the same state | `src/render/viewmodel/` | V |
| Tennis on the upper-campus courts (any season, offline) | `src/activities/tennis/` (pure: `court.ts`, `ball.ts`, `rules.ts`, `scoring.ts`, `swing.ts`, `ai.ts`, `game.ts`; wiring: `feature.ts`, `tennis.ts`, `view.ts`, `hud.ts`), `src/render/landmarks/tennisCourts.ts`, `src/render/character/racketPose.ts` | Walk onto a court beside Forbes Field, F (or the quick menu, Z, for a practice rally); hold 7 and let go to serve, tap just before the ball arrives to return, Esc or F leaves; touch: Tennis, Rally, Swing buttons. Placement from OSM pitch way 30176609, the block of four is our reading (`docs/provenance/tennis-courts.md`); `node tests/tennis.browser.ts` |
| Skiing (winter, FEAT-222): downhill on three real snowy slopes (Lower Field slope, the upper-campus slope toward Sherbrooke, the mountain side) and cross-country on flat ground (the Lower Field, a meadow). Speed from slope and snow, A and D carve with edge grip (hard turns cost speed), W tucks, S brakes, a fast crash is a fall that always ends with you up and free; cross-country is alternate pole pushes by tapping W or Space in a steady beat (holding W pushes for you at a gentler rate), with a stamina that slows the glide but never stops it; ski tracks in the snow and instanced snow spray; skis and poles on the avatar over any look option. Start spots are game spots only: signs say they are not permission to ski at the real place. | `src/activities/ski.ts` (physics), `skiRide.ts` (keys, camera, tracks, prompts), `skiSpots.ts` (spots), `features.ts`, `src/render/character/skiPose.ts`, `skiGear.ts`, `mapPin.ts` | Winter season, stand at a ski spot (ice-blue pin on the map), F or 6 or the quick menu (Z); `node tests/skiing.browser.ts` |
| Photo mode with free camera and PNG save, credit line in the picture | `src/photo/` | Y; `node tests/photo-emotes.browser.ts` |
| Snowman (winter, FEAT-225): roll snow by walking, stack up to three balls (each smaller than the one below), dress it from a short palette (carrot, scarf, buttons, hat), knock it down; up to five snowmen kept in this browser (`localStorage`, `mcgill.snowmen.v1`, oldest dropped); drawn as small instanced meshes (at most five draw calls, none with no snowmen); they melt away outside winter and return | `src/winterfun/` (pure rules: `snowmanLogic.ts`; `store.ts`; wiring: `snowman.ts`, `snowmanView.ts`, `feature.ts`), `tests/winter-fun.test.ts` | Winter, on foot: F rolls, walk to grow the ball, F sets it down; the quick menu (Z) or the Dress touch button adds the next thing; touch: Snowman and Dress buttons; `node tests/winter-fun.browser.ts`. The tour no longer claims F; the menu and the touch button always work |
| Campus tour (FEAT-225): eight stops in order (Roddick Gates, Lower Field, Redpath Museum, Arts Building, McTavish pumping station, McIntyre Medical Building, the tennis courts, Percival Molson Stadium), each tied to its way id in the pack; the existing wayfinding marker points at the next stop; arriving opens a short card in plain English or French that we wrote ourselves (no claims about the university); progress kept in this browser (`mcgill.campustour.v1`) | `src/winterfun/` (`tourLogic.ts`, `tour.ts`, `feature.ts`, `strings.ts`, `winterfun.css`), `tests/winter-fun.test.ts` | Off by default: the top-right Tour button (or Z, Campus tour, or the touch button) activates it at the first stop, the same button reads Exit tour; no prompt or key while idle; walk to the marker; any season; `node tests/winter-fun.browser.ts` |
| Snow fight (FEAT-226): an opt-in mode, off until switched on (quick menu, the Fight touch button, any action bar slot the registry gives it; on by default nowhere; offered on foot where there is snow to throw). While on, up to 5 campus students (3 on Easy) step out near you, close in to 12 to 20 m, wind up and throw snowballs with human-like aim error and a cooldown, and take your hits (covered in snow, knocked out 5 s, then up again); they never pass walls, water or barriers. Your health is a 100 HP bar with a hit counter (top band, EN/FR); a hit costs 10 to 20 HP by ball size, shows a soft snow splat (a still tint with reduced motion) and an arc for the direction, and gives 0.4 s of protection; at 0 HP you are snowed under for 3 s (avatar sits in a snow pile, cannot move or throw), then get up whole at the nearest safe point away from throwers with 3 s of protection. Flight, photo mode and panels pause it; bike, sled and skis end it for the moment. Score (hits, times snowed under, best streak) kept in this browser (`mcgill.snowfight.v1`). Cartoon snow only: no blood or violence | `src/snowfight/` (pure: `rules.ts`, `opponents.ts`; wiring: `fight.ts`, `feature.ts`, `hud.ts`, `view.ts`, `strings.ts`), `tests/snowfight-*.test.ts` | Quick menu (Z), Snow fight, then stand in the open; Difficulty entry cycles Easy and Normal; `node tests/snowfight.browser.ts` |
| Online snow fight (FEAT-307, `[Q]`, off by default behind `SERVER_SNOWFIGHT_ENABLED`, not deployed): invite someone nearby, only an accepted invite starts a match in one of four Lower Field arenas with temporary snow mounds; joiners land on the smaller team; soft cap 8 (4 a side); the server decides throws, hits, health and respawn inside the match only; block, mute and a mute-all-fights switch; a small invite/join panel at the left edge | `src/snowfight/arenas.ts`, `match.ts`, `online.ts`, `arenaView.ts`, `server/gateway.ts`, `src/net/mpClient.ts` | Needs a server with the flag on and two signed-in or guest clients; spec in `docs/multiplayer-snowfight-events.md`; no browser test yet |
| Emotes: wave, cheer, sit, snow angel (leaves a fading imprint) | `src/emotes/`, `src/render/character/emotePose.ts` | 1 to 4 |
| Campus Dash: five checkpoints, best time kept in this browser | `src/player/dash.ts`, `src/life/dashView.ts` | H |
| Free flight (FEAT-223): always available. Run-up and lift-off, look-direction steering with banking, throttle, climb and descend, up to 40 m/s, 400 m above the ground, a soft push-back and an "Edge of the map" cue at the bounds, a flat flying pose with arms out, wind that rises with speed, subtle speed lines (none with reduced motion), an altitude and speed readout; buildings and landmark solids are swept so it slides or bounces and never ends inside one; lands on the ground or a roof when low and slow; Escape or a second press sets the walker down at the nearest safe spot | `src/player/flight.ts` (pure dynamics), `flightFeature.ts`, `flight.css`, `src/camera/flightCamera.ts`, `src/render/character/flightPose.ts`, `ambient.ts` (`fly`), `tests/flight*.test.ts`, `tests/flight-view.test.ts` | X (or 5), Z then Fly, or the Fly touch button; `node tests/flight.browser.ts` |
| Ambient students, squirrels, steam, procedural ambient sound and footsteps | `src/life/`, `src/audio/` | `?life=1`; sound starts after the first click |

## Finding your way

| Feature | Where | Try it |
|---|---|---|
| Minimap (north-up), full map with marker and teleport | `src/ui/minimap.ts`, `fullMap.ts`, `mapDraw.ts` | M |
| Place search and a straight-line waypoint arrow (no route) | `src/ui/wayfinding/` | P, then O to clear; `node tests/wayfinding.browser.ts` |
| Campus passport: places you stayed beside, kept only in this browser | `src/ui/passport/` | K; `node tests/passport.browser.ts` |
| "Where on campus?": ten rounds of guessing a place from a view or text clue | `src/ui/whereis/` | I; `node tests/whereis.browser.ts` |
| Share this place: a link with position, facing, time, weather and season, no name or token | `src/ui/share/` | U; `node tests/share.browser.ts` |
| Campus directory page | `src/ui/campusDirectory.ts` | `?view=directory` |

## Features registry and quick menu

| Feature | Where | Try it |
|---|---|---|
| Feature registry: a feature declares its id, titles, where it works, start, stop, update and prompt once; main.ts updates it once per frame | `src/features/registry.ts` | See "Adding a feature" below |
| Context action: F sits on or leaves a sled at a spot, puts skis on, starts tennis or the snowman; the HUD prompt names what F would do. The bike has its own key, E (`bikeFeature.ts`, not part of the context action) | `src/features/registry.ts`, `src/player/bikeFeature.ts`, `src/activities/features.ts` | Stand at a sled spot in winter; beside a bike for E |
| Quick menu: every feature available here with its key, for keyboard, mouse and touch; Escape closes | `src/features/menu.ts`, `menuModel.ts` | Z, the Menu button, or the Menu touch button; `node tests/features-menu.browser.ts` |

## Snow fight for the multiplayer lane

`src/snowfight/rules.ts` is pure (no DOM, no three, no clock of its own) so the server can run the same rules (FEAT-307). Facts a server would reuse: `FIGHT` (100 HP, damage 10 to 20, 0.4 s hit protection, 3 s respawn protection, 3 s snowed under, safe distance 18 m); `damageForSize(size 0..1)`; `createFighter(id)`, `applyHit(fighter, damage)` giving `hit | knockout | protected | down`, `stepFighter(fighter, dt)` (`rose` when getting up at full health, protected); `respawnPoint(from, throwers, walkable)`. Events are small JSON objects with a counting `id` and a clock `t`: `throw {by,size,x,z,yaw}`, `hit {by,target,damage,hp,from}`, `knockout {by,target}`, `respawn {target,x,z}`, made by `EventLog` or by the `FightRules` class (the local player's side: `thrown`, `landedOnOpponent`, `hitPlayer`, `step`, `respawned`, `paused`, `score`). The scoreboard is versioned (`loadScore`, `saveScore`; corrupt storage reads as empty). Opponent behaviour is in `opponents.ts` and is offline only; the server decides hits, so do not trust a client's `hit`. Online play still waits for SEC-301.

## Shell and settings

| Feature | Where | Try it |
|---|---|---|
| Title screen with loading progress; Settings (Controls with remapping, Character, Display, Online); English and French; credits; reduced motion, high contrast, quality presets, frame cap, FPS display | `src/ui/title.ts`, `settings.ts`, `locale.ts`, `displaySettings.ts`, `credits.ts` | Play, then Esc |
| Character tab: name, coat, body, top, hair and colour, trousers and headwear on the one skinned avatar, a live 3D preview (second small renderer, drawn only while the tab shows), reset, and a compact look code that old codes still read; FEAT-224: six skin tones, five one-click presets, Randomise (seeded, contrast-checked), Undo, "More options" fold, and a "Customise your look" link on the title screen | `src/render/character/look.ts`, `src/ui/characterSettings.ts`, `characterPreview.ts`, `characterQuick.ts`, `render/character/presets.ts` | Esc, Character |
| Touch controls: one dock (`src/ui/touchDock.ts`) holds every round button in a grid at the bottom right, at most 4 high and 3 wide, thumb buttons first (Bike, Jump, Menu, then running features, then the rest); what does not fit collapses into the quick menu; the HUD layout test collects every fixed or absolute box | `src/ui/touchControls.ts`, `touchDock.ts`, `src/emotes/touch.ts`, touch buttons a feature declares (`src/features/menu.ts`) | Emulate a phone in browser devtools; `node tests/hud-layout.browser.ts` |
| Environment tab: big labelled buttons for Season, Weather and Time, a "default" marker on winter, snow and dusk, "Back to winter" in one click, and (outside winter) a hint that snowballs, sledding and skiing need winter or snow weather, with "Make it snow"; changes apply live. A fresh profile always starts winter, snow, dusk. A shared link's environment is for that visit only, and the main menu restores the saved one | `index.html`, `src/ui/hud.ts` | Esc, Environment |
| Developer overlay | `src/ui/overlay.ts`, `src/core/perf.ts` | Backquote |

Bumping the environment preferences version: the saved object under `mcgill.hud.v1` carries `v`. To send every returning player back to winter, snow and dusk once (for example after changing the defaults), raise `HUD_PREFS_VERSION` in `src/ui/hud.ts`. A saved value with another or no `v` is replaced by the defaults and stamped with the new version; camera, FPS, keys and character settings live under other keys and stay. Update the tests in `tests/ui-hud.test.ts` if you change the defaults.

## Optional online features (off by default, local only)

Account, chat, notes, tag, Campus Dash rankings and a player count exist as a separate Node server and a client that talks only to a loopback address, only after the player enables it. Nothing is deployed, the policies in `docs/policy/` are drafts, and exploring never needs it. Code: `server/`, `src/net/`, `src/ui/social/`, `src/ui/titleOnline.ts`. Try: `npm run server` with `SERVER_SOCIAL_ENABLED=true`, then Settings, Online. See [architecture](architecture.md#server-local-only).

Which features peers see, what the server accepts and what is local only: [multiplayer feature matrix](multiplayer-feature-matrix.md); the snow fight online events: [spec](multiplayer-snowfight-events.md).

## Checks

`npm run check` (lint, types, unit tests, pack check, build) and `npm run smoke` (browser walk, draw-call limits). The per-feature browser checks are `tests/*.browser.ts`, run as `node tests/<name>.browser.ts` after a build. Measurement tools: `npm run perf`, `npm run perf:pan`, `npm run session`, `npm run shots`.

## Adding a feature

A feature is one object registered with the registry in `src/features/registry.ts`. The registry gives it the quick menu entry, the context action, the touch button and the HUD prompt without a new hook block in `src/main.ts`. Recipe:

1. Write your feature's code in its own folder (for example `src/activities/tennis.ts`). Keep it free of main.ts state; take what it needs through a small host interface.
2. Next to it, write `feature.ts` with `export function tennisFeature(...): Feature`. Give it an `id` (lower case), `title: { en, fr }`, `isActive()`, `start()` and `stop()`.
3. Say where it works with `where: { season, onFoot, near }` and `available(ctx)` for anything else. The menu lists it only there (and while it runs).
4. Optional: `prompt(ctx)` (the HUD line, `{ en, fr }`), `update(dt, ctx)` (called once per frame with the feet position and the clock), `touch: { label: { en, fr } }` (a touch button, shown when available; it joins the touch dock, which collapses buttons beyond its capacity into the quick menu, so never position it yourself), `blocksMovement: true` for a panel or dialog, `press()` when your key is not a plain start and stop.
5. Optional: `contextPriority: n` to take part in the context action (F); the highest available wins, and a running one is stopped first. Sled and ski are 10, tennis 5, the snowman 1. The bike is not part of it (it has the E key).
5b. Optional: `primary: { down, up, when? }` to own the left mouse button. While the feature is active (or wherever `when(ctx)` holds and it is available) a press calls `down()` and the release (or a lost focus, or a panel opening) calls `up()` on the same feature, so you can hold and let go: snowball packs on down and throws on up, tennis winds up on down and swings on up. The click still looks and locks the pointer; with no feature using it, nothing else changes. A running feature wins over an offered one, then the higher `contextPriority`. Never read the mouse yourself.
6. For a direct key, add an action in `src/player/input.ts` (`Action`, `ACTIONS`, `DEFAULT_BINDINGS`), a row in `src/ui/bindingRows.ts` and its label in your strings; set `action` on the feature so the menu shows the player's own key. Keys left unbound by default are fine: the menu and F need none. Taken: all 26 letters (N and T are the online keys; Z is the menu; E bike, F use, V camera), 1 to 6 (X is Fly, 5 is its alternate, 6 is Skis; C is the snowball, J its alternate; with Fun Mode on, X is the glider in the air and C the charge jump or ledge release, see CONTEXT_SPLIT_OVERLAPS), Backquote, Esc. Free: Tab, 7 to 9. Prefer the menu and F over a new key. One key per action: DEFAULT_BINDINGS shares a key only for the documented context-split pairs (X: fly / glider, C: charge jump / ledge release), and tests/context-keys.test.ts enforces it. Saved bindings are read as they are; an action missing from the saved map never takes a key the player gave to another action.
7. Register it in main.ts with one line: `registry.register(tennisFeature(...));`.
8. Do not touch `panelOpen`: `blocksMovement` already feeds it.
9. Add a unit test with a fake context (see `tests/features-registry.test.ts`).
10. Add the feature to `tests/features-menu.browser.ts` or its own `*.browser.ts`, and a row in the tables above.
