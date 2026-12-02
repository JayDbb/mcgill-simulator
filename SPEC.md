# McGill University Simulator — Reverse-Engineering Specification

Version: 1.0  
Prepared: 2026-11-30 (America/Toronto)  
Purpose: enable another coding agent to independently build a McGill University version without needing to repeat the Stanford investigation.

## 1. Status vocabulary

Every material claim uses one of these labels:

- **CONFIRMED — UI**: directly seen in the live website.
- **CONFIRMED — REA**: recorded by REA through Chrome DevTools Protocol.
- **CONFIRMED — SOURCE**: present in JavaScript captured by REA. Minified names may be unstable, but described behavior is explicit.
- **CONFIRMED — RUNTIME**: observed while operating the live site, but not a controlled benchmark.
- **INFERRED**: strongly suggested by evidence, but not proven.
- **RECOMMENDED**: proposed McGill implementation, not a claim about Stanford.
- **OPEN**: requires a product decision or additional validation.

Do not silently promote an inference to a requirement. The McGill implementation may reproduce user-visible behavior without copying Stanford's internal code or assets.

## 2. Investigation method and evidence

### 2.1 REA workflow used

The investigation followed REA's official browser workflow:

1. Launched Google Chrome with a separate disposable profile and loopback CDP endpoint:
   `--remote-debugging-port=9222 --user-data-dir=/tmp/rea-stanford-browser`.
2. Used `rea-agents@7.0.0 list-browser-targets` to resolve the page target.
3. Captured a passive baseline with DOM, accessibility text, console messages, storage keys, resources, and script sources.
4. Began a timed REA observation before pressing **Play**, then correlated the resulting network/runtime evidence with the UI transition.
5. Inspected the live UI in Chrome: title screen, gameplay HUD, controls, Fun Mode, and display settings.
6. Read REA-captured JavaScript for exact control bindings, data loading, rendering, physics, multiplayer, map, minigame, customization, and performance behavior.
7. Read the same-origin public pack manifest to quantify world-data payloads.

Official workflow: <https://rea.tools/guides/browser/>

### 2.2 Local evidence artifacts

- `rea-baseline` — successful REA Evidence v2 bundle; approximately 1.8 MB. Includes 19 scripts with source, 505 DOM nodes, 65 accessibility nodes, resources, storage metadata, and console output.
- `rea-play` — successful REA Evidence v2 bundle for the Play transition; approximately 115 KB. Includes gameplay accessibility state and the observed `/api/notes` request.

These bundles intentionally redact storage values, cookies, raw response bodies, WebSocket payload values, and sensitive headers per REA policy.

### 2.3 Known investigation limitations

- REA observation begins when it attaches; requests made earlier are not retroactively available.
- A full-reload capture was rejected with `target_changed` because the document changed during observation. Asset sizes therefore come from the captured resource inventory plus the public pack manifest, not one complete waterfall.
- REA did not retain cross-origin resources or unattached worker activity.
- The multiplayer socket was proven by source; the timed Play capture did not record a WebSocket handshake.
- Chrome's tab UI reported roughly 568–757 MB for the Stanford tab during different phases. This is a browser-reported, non-isolated runtime observation, not a repeatable heap/GPU-memory benchmark.
- No server source, database schema, deployment configuration, or original offline map-generation tools were available.
- No attempt was made to submit chat, notes, tag invitations, sign-in forms, or leaderboard entries.

## 3. Product definition

### 3.1 Reference experience

**CONFIRMED — UI/SOURCE:** Stanford Simulator is a full-window third-person 3D campus exploration game. The default experience combines:

- a cinematic title screen rendered from the live world;
- walking, sprinting, jumping, climbing, swimming, and bicycling;
- orbit/shoulder/first-person camera controls;
- a rotating or north-up minimap and interactive full map with teleportation;
- time-of-day, weather, stars, clouds, lights, water, grass, trees, and dense campus geometry;
- landmark and area banners;
- optional multiplayer avatars, nearby chat, campus-wide chat, persistent location notes, and tag;
- a five-fountain speedrun with local and server leaderboards;
- an optional “Fun Mode” with exaggerated traversal abilities;
- desktop and coarse-pointer/mobile controls;
- an optional account system used for moderated social features.

### 3.2 McGill product goal

**RECOMMENDED:** Build a browser-based “McGill Simulator” that preserves the reference product's emotional and mechanical shape while using original McGill data, art direction, content, and branding.

The core promise should be:

> A fast-loading, atmospheric, explorable 3D model of McGill's downtown campus where visitors can walk, bike, locate buildings, meet others, and complete campus-specific activities.

**RECOMMENDED (McGill, OPS-001.2, .3):** Until the name, rights and licence follow-ups are cleared, the audience is a private development prototype with no public launch. Scope is exterior only: no building interiors. "Meet others" arrives only with the Phase 3 social beta. Decision records: `.tasktree/details/decisions/product-decisions.md`.

### 3.3 Initial geographic scope

**RECOMMENDED — MVP:** Model the downtown campus bounded approximately by Sherbrooke Street, University Street, Pine Avenue, and the western campus edge, including the lower and upper campus elevation change.

Priority landmarks:

1. Roddick Gates
2. Arts Building
3. Redpath Museum
4. Redpath Library / McLennan Library complex
5. Leacock Building
6. Burnside Hall
7. Schulich Library
8. Macdonald Engineering Building
9. Strathcona Anatomy and Dentistry Building
10. James Administration Building
11. Morrice Hall
12. McIntyre Medical Sciences Building
13. Molson Stadium (deferred to Phase 4; see below)
14. Lower Field, Y-Intersection, and major stairs/paths

**RECOMMENDED (McGill, OPS-001.5):** The list above is a campus priority list, not the MVP deliverable (the MVP delivers five hero landmarks, §15). Pine Avenue stays the MVP's northern edge (the Montreal-north, uphill side), and the western edge is drawn to include the McIntyre Medical Sciences Building. In OpenStreetMap (`way/1434436103`) McIntyre is on the downtown side of Pine Avenue, so it needs no wider northern boundary; it is a Phase 2 landmark. Percival Molson Stadium (`way/165265805`) is on the uphill side of Pine Avenue and extends past the current data bounds; it moves to Phase 4 expansion and is not required by Phase 2's priority landmarks. Method and dates are in the decision record.

**RECOMMENDED (McGill, OPS-001.9):** The walkable, data-backed world is the campus bounds in `docs/coordinates.md`, which are wider than the MVP campus to give context. Beyond them, draw only a low-detail, non-collidable, original backdrop (Mount Royal and a downtown silhouette). Real data for the backdrop needs a provenance record first.

**RECOMMENDED (McGill, OPS-001.4):** Macdonald Campus is later work: nothing before Phase 4, which decides whether to build it. If built, it is a separate world and data pack.

## 4. User states and primary flows

### 4.1 Boot and title

**CONFIRMED — UI:** The reference opens on a full-screen animated campus view with:

- large spaced-out product title;
- **Play** button;
- **Customize Character** button;
- rotating landmark caption at lower left;
- live “N on campus now” count at lower right;
- OpenStreetMap attribution;
- a loading progress indicator while world preparation completes.

**CONFIRMED — SOURCE:** The camera cycles through a list of title viewpoints. Enter can start play when the title is ready. The title is not a static splash; it is the loaded 3D world.

**RECOMMENDED (McGill):** Offline builds (builds without a multiplayer server, including all Phase 1 and Phase 2 builds) and sessions that cannot reach the server hide the title's "on campus now" count entirely. Show it only from a current value that a server actually reported in this session; never show a placeholder, estimate, stale value or made-up zero. The count must not delay or block Play.

**RECOMMENDED:** Use McGill hero shots such as Roddick Gates at dusk, Arts Building from Lower Field, Redpath Museum in autumn, and the upper-campus skyline in snow. Keep Play available only once collision-critical geometry is ready; decorative content may continue warming in the background.

### 4.2 Entering gameplay

**CONFIRMED — UI:** Pressing Play transitions from the title camera to a third-person avatar at The Oval. Gameplay immediately shows the minimap, time/weather, area banner, interaction prompts, social HUD, and nearby avatars.

**RECOMMENDED:** Spawn new McGill players at Lower Field near Roddick Gates. Preserve camera continuity with a short eased cut rather than loading a separate scene.

### 4.3 Pause/settings flow

**CONFIRMED — UI/SOURCE:** Escape or the gear button opens a glass-panel settings sheet without unloading the world. Tabs are Controls, Fun Mode, Display, and Online. The panel also links to Character, Sign In/Account, Main Menu, Reset Keys, and Resume. Pointer lock is released while panels are open and reacquired on resume.

### 4.4 Full map flow

**CONFIRMED — SOURCE:** Clicking the minimap or pressing M opens a dialog containing a 2D campus map. Users can pan, wheel/pinch zoom (1×–8×), click/tap to place a marker, see the selected place name, and choose **Teleport** or **Close**. Teleport resets movement velocity. Enter confirms teleport when a marker is valid; Escape or M closes the map.

**RECOMMENDED:** Teleport should be disabled for unreachable roofs/interiors and snap to the nearest sampled walkable surface. It is both navigation and a useful QA/debug feature.

## 5. Gameplay systems

### 5.1 Baseline locomotion

**CONFIRMED — UI/SOURCE:** Baseline movement includes:

- forward/back/strafe;
- sprint;
- jump;
- automatic step-up/climb behavior;
- ledge/obstacle-aware movement;
- water entry and swimming;
- slopes and height-field following;
- collision against simple colliders plus detailed solid geometry;
- camera-aware movement direction;
- landing/rolling animation states;
- third-person and first-person presentation.

**CONFIRMED — SOURCE:** This is a custom kinematic character controller, not an exposed general rigid-body engine. It advances position in substeps, samples terrain/platform height, queries ceilings and raycasts, resolves horizontal collision, and maintains explicit movement modes such as `ground`, `air`, `climb`, `roll`, `hang`, `wall`, `glide`, and `swim`.

**RECOMMENDED:** Implement a deterministic fixed-step kinematic controller at 60 Hz with a render interpolation layer. Keep collision APIs narrow:

```ts
interface WorldCollision {
  terrainHeight(x: number, z: number): number;
  surfaceHeight(x: number, z: number, fromY?: number): number;
  ceiling(x: number, z: number, minY: number, maxY: number): number | null;
  sweepCapsule(from: Vec3, to: Vec3, radius: number, height: number): SweepHit[];
  raycast(origin: Vec3, direction: Vec3, maxDistance: number): RayHit | null;
  waterAt(x: number, z: number): WaterBody | null;
}
```

Do not use triangle-mesh rigid-body simulation for routine walking. Precompute simplified collision meshes and a terrain height field.

**RECOMMENDED (McGill, OPS-001.6):** Do not build swimming or water entry; no phase delivers them. Water, where modelled, is scenery that players and bikes cannot enter. `waterAt` stays in the interface for blocking and to keep the choice reversible. The McGill controller needs no `swim` mode.

**RECOMMENDED (McGill, OPS-001.7):** Snow is cosmetic only. It changes no collision, speed, friction, jump, route, map or teleport result, and snowbanks never block a route.

### 5.2 Bicycle

**CONFIRMED — UI/SOURCE:** A bicycle is a primary traversal system:

- E mounts/dismounts when close enough;
- B calls/whistles for the bike;
- the HUD displays an “E Ride” prompt near it;
- Space hops while riding;
- the bike has separate wheel contact heights, pitch/roll/yaw, steering, speed, collision, and water checks;
- bicycle wheels and feet affect nearby procedural grass “tread” uniforms.

**RECOMMENDED:** Include a McGill-red shared-style bicycle as the default. Model it as a kinematic two-contact vehicle, not a fully simulated rigid body. Target believable steering and slope response before trick physics.

### 5.3 Cameras

**CONFIRMED — SOURCE/UI:** Display view presets are:

| Preset | Vertical/horizontal FOV | Distance |
|---|---:|---:|
| Explore | 55° vertical | 4.6 m |
| Cinematic | 30° vertical | 9 m |
| Poster | 13° vertical | 21 m |
| Ultrawide | 100° horizontal; vertical derived from aspect | 5.2 m |

Other camera behavior:

- mouse movement controls yaw and pitch under pointer lock;
- wheel zoom is clamped to a scale of about 0.55–4;
- F cycles views;
- Q swaps camera shoulder;
- V toggles first person;
- camera collision uses world raycasts to avoid geometry clipping;
- title, map, character, and settings states temporarily own the camera.

### 5.4 Fun Mode

**CONFIRMED — UI/SOURCE:** Fun Mode is a master switch with independently toggleable abilities:

| Ability | Default input | Confirmed behavior |
|---|---|---|
| Web swing | R or left click | Hold to attach to a valid building/tree point ahead; rope/swing and zip variants |
| Wall run | Left Shift | Hold beside a wall in the air; jump kicks off |
| Double jump | Space again | One extra air jump |
| Glider | X | Toggle in air; changes descent/movement state |
| Ledge grab | automatic; C releases | Catches edges; jump climbs up |
| Charge jump | C | Hold on ground, release to launch |

**CONFIRMED — SOURCE:** Web targets are scored using camera-zone raycasts, distance, angle, clearance, and tree-top candidates. Wall run uses recent wall-contact normals. Ledge climbing checks clearance and ceiling space. Fun Mode can be temporarily enabled for multiplayer tag or recorded as a separate fountain-hop leaderboard category.

**RECOMMENDED (McGill, OPS-001.11; replaces an earlier "phase 3"):** Treat Fun Mode as Phase 4, as in §15 and §20. Keep abilities isolated behind a capability registry so normal physics remains testable. Any ability code built earlier stays off by default.

### 5.5 Fountain-hop speedrun

**CONFIRMED — UI/SOURCE:** The reference defines a five-fountain route:

1. White Memorial Fountain
2. Red Hoop Fountain
3. Tanner Fountain
4. Old Union Fountain
5. Terman Fountain

Behavior:

- entering/hopping a fountain presents a start prompt;
- H starts the run and is also held for 1.1 seconds to abandon it;
- fountains may be completed in any order;
- HUD shows elapsed time, completed fountains, next/nearest distance, and directional markers;
- each capture triggers a gold-to-green animated shader effect;
- completing all fountains opens results;
- Regular and Fun Mode have separate local and online boards;
- local history retains up to 20 runs per mode;
- online submission accepts a 24-character name and a client device identifier;
- leaderboard API is `/api/hop?mode=regular|fun`.

**RECOMMENDED — McGill adaptation:** Replace with “Campus Dash,” a five-checkpoint route that does not encourage entering restricted water or unsafe areas. Candidate checkpoints: Roddick Gates, Arts steps, Redpath Museum, Y-Intersection, and the Three Bares statue. Preserve the route-independent design and tag each result with its mode so Regular and Fun boards stay separate.

**RECOMMENDED (McGill, OPS-001.11):** Phase 2 and Phase 3 ship Regular only; the Fun board arrives in Phase 4 with Fun Mode.

### 5.6 Tag

**CONFIRMED — SOURCE/UI:** Multiplayer tag supports:

- T to challenge a nearby visible player, within roughly 25 m;
- regular or Fun Mode rules matching the challenger's mode;
- 20-second invitation timeout;
- up to eight players per game;
- three-minute rounds;
- five-second opening countdown;
- “no tag-backs” immunity window;
- world-space and screen-edge markers showing names and distance;
- hold T for about 1.1 seconds to leave;
- winner is the player with the least accumulated time as “it”;
- final ranked scoreboard.

**RECOMMENDED:** Implement tag only after authoritative multiplayer position validation and abuse controls exist. Server must own game state and tag transitions.

**RECOMMENDED (McGill, OPS-001.11):** Phase 3 tag is Regular only, with no Fun Mode rules and no temporary Fun Mode. Fun tag and its movement validation arrive in Phase 4. The `fun` field in the §13.2 sketch stays `false` until then.

### 5.7 Tennis on the upper-campus courts

**RECOMMENDED (McGill, product requirement):** The player must be able to play tennis on the McGill tennis courts, the 2x2 block of courts beside Forbes Field and Molson Hall (reference: `assets/references/tennis-courts-forbes-field-molson-stadium--aerial--tennis-courts-top-left.png`). This is a priority landmark.

Expected behavior, to be refined when it is built:

- the four courts are modelled with the green surface, red/terracotta apron, lines, nets and surrounding fence, placed from the aerial reference and OSM pitch data;
- walking onto a court shows a prompt to start a game; it follows the existing activity pattern (`src/activities/`) and works with keyboard and touch controls;
- the player has a racket and a ball, and can serve and return the ball with ball physics that bounce on the court and stop at the net and fence;
- play is solo first, either a practice mode or a simple AI opponent; online play comes only after the social phase and is out of scope until then;
- it works in every season and weather, with no dependence on online features and no account;
- it ships in the Regular mode; Fun Mode variants are optional later.

Open: exact court count and orientation must be checked against OSM and the reference, and the activity needs a task in `.tasktree/` before work starts.

## 6. Controls

### 6.1 Confirmed default desktop bindings

| Group | Action | Default |
|---|---|---|
| Move | Forward | W or Up Arrow |
| Move | Back | S or Down Arrow |
| Move | Left | A or Left Arrow |
| Move | Right | D or Right Arrow |
| Move | Sprint | Left Shift |
| Move | Jump / climb | Space |
| Bike | Get on / off | E |
| Bike | Call bike | B |
| Camera | Next view | F |
| Camera | Swap shoulder | Q |
| Camera | First person | V |
| World | Open map | M |
| World | Minimap north-up | Y |
| World | Show FPS | Backquote |
| Abilities | Web swing | R |
| Abilities | Wall run | Left Shift |
| Abilities | Glider | X |
| Abilities | Charge jump | C |
| Abilities | Let go of ledge | C |
| Online | Nearby chat bubble | / |
| Online | Leave a note | N |
| Online | Campus chat | Enter |
| Online | Challenge to tag | T |
| UI | Settings/pause | Escape |

**CONFIRMED — UI/SOURCE:** All listed bindings are remappable. Reset Keys restores defaults. The settings layer recognizes intentional overlaps (for example sprint/wall-run and charge/drop) rather than treating them as accidental conflicts.

### 6.2 Mouse and pointer behavior

- Left click acquires pointer lock when not playing.
- Mouse movement controls camera yaw/pitch.
- Mouse wheel changes camera distance.
- Right mouse is tracked separately by the controller.
- Context menu is suppressed over the game canvas.
- Pointer lock releases for settings, map, character, account, and text input.

### 6.3 Mobile/coarse-pointer behavior

**CONFIRMED — SOURCE:** A touch HUD appears on coarse-pointer devices and includes:

- virtual movement stick;
- jump button;
- bike button;
- chat button;
- conditional Web Swing and Glider buttons when enabled;
- drag-to-look and pinch/wheel-style zoom equivalents;
- mobile-scaled minimap (108 or 132 px versus 160 px desktop).

**RECOMMENDED:** Support touch after desktop MVP. Do not ship a mobile layout that merely exposes buttons; target stable 30 fps and test iOS Safari gesture/pointer-lock constraints separately.

**RECOMMENDED (McGill, OPS-001.8):** Mobile support is light exploration, not full parity: walking (stick, drag look, pinch zoom, jump), the bike button, minimap, full map with teleport and essential settings, on Low quality. Later features carry no mobile parity promise, and the chat and Fun Mode buttons listed above are not required.

## 7. Interface inventory

### 7.1 Visual language

**CONFIRMED — UI/SOURCE:** The reference UI uses:

- translucent navy/purple glass panels;
- backdrop blur;
- thin pale borders and hairlines;
- cream text with wide letter spacing and uppercase labels;
- rounded pills and sheets;
- minimal icons and line art;
- non-blocking HUD elements around screen edges;
- responsive safe-area CSS variables;
- fade/slide/scale transitions;
- text shadows for world overlays.

**RECOMMENDED:** Translate the palette to McGill red, warm stone, charcoal, and winter blue while keeping the restrained glass hierarchy. Ensure WCAG-readable fallback surfaces when `backdrop-filter` is absent.

### 7.2 Gameplay HUD

Confirmed elements:

- circular minimap at top left;
- live time, weather, and temperature at top center;
- settings gear at top right;
- landmark/area banner below minimap and a large transient area title;
- contextual action prompt near bottom center;
- campus chat pill at bottom left;
- interaction/name labels over nearby players;
- objective lists for fountain hop;
- tag prompts, timers, markers, invitation, and results panels;
- OpenStreetMap attribution.

### 7.3 Character customization

**CONFIRMED — SOURCE:** Character panel supports:

- name, maximum 24 characters;
- body: Male or Female;
- top: Hoodie or T-shirt;
- 10 hair-color swatches;
- 12 clothing-color swatches;
- Reset and Done;
- live 3D preview with drag rotation and wheel zoom;
- local persistence in `triton.look` and `triton.name`;
- immediate synchronization to the avatar and multiplayer session.

The avatar is procedurally assembled as a skinned Three.js mesh with bones, clothing/hair variants, animations, a glider, and hoodie-up/down behavior. The compact look code encodes sex, top, hair hex, and clothing hex.

### 7.4 Settings

Confirmed Display options:

- View: Explore, Cinematic, Poster, Ultrawide;
- Quality: Auto, Low, Medium, High;
- Frame cap: 30 fps, 60 fps, Uncapped;
- Show FPS toggle;
- Minimap north-up toggle.

Confirmed Online options:

- Show other players toggle;
- connection status note.

### 7.5 Languages

**RECOMMENDED (McGill):** The whole UI is available in English and French, including the title, HUD, settings, map, dialogs, errors, accessibility labels, live-region announcements, affiliation disclaimer and attribution text. Follow a saved choice, else the browser's language (French if it is French, otherwise English), and let players switch without reloading. Set the document language to match. Put French first on bilingual in-world signs. Later social screens, policies and notices need both languages before release. Have the French text reviewed. Place and building names come from the data and are not machine-translated.

## 8. Social and account systems

### 8.1 Live multiplayer

**CONFIRMED — SOURCE:** The browser checks `/api/mp/status`, then connects to:

`wss://<same-origin>/api/mp/ws?room=<room>&name=<encoded-name>&look=<look-code>`

Behavior:

- multiple room identifiers are attempted when a room is full;
- reconnect uses exponential backoff up to a cap;
- ping is sent every 30 seconds;
- JSON messages handle welcome/join/leave/name/look/chat/notes/tag events;
- high-frequency player snapshots use binary `ArrayBuffer` messages;
- client interpolates samples for remote avatars;
- distant avatars update less often or are hidden;
- maximum shown players is clamped to 0–120;
- labels are hidden beyond about 90 m;
- nearby avatar rigs are pooled and reused;
- UI reported roughly 95–113 people online during the investigation.

**RECOMMENDED:** Use an authoritative Node/WebSocket service with regional rooms, binary quantized snapshots, 10–15 Hz client uploads, 10–20 Hz server fan-out, client interpolation, and interest management. Never trust client positions for tag, leaderboard, or moderation decisions.

### 8.2 Chat

**CONFIRMED — SOURCE:** There are two chat scopes:

- nearby speech bubbles, opened with `/`, limited by distance and rendered in world space;
- campus-wide chat, opened with Enter, displaying up to 80 DOM lines with a 160-character message limit.

Campus chat requires a verified/eligible account. Recent chat can be included with the WebSocket welcome message. The client deduplicates messages and exposes rate/blocked/sign-in errors.

### 8.3 Persistent notes

**CONFIRMED — SOURCE/REA:** The Play capture observed:

`GET /api/notes -> 200 application/json`, initiated by `net-WYFQCUH4.js`, with response shape `{ notes: [] }`.

Other source-confirmed operations:

- `POST /api/notes` with `{ text, x, y, z, place, name }`;
- `DELETE /api/notes/:id` for the author's note;
- `POST /api/notes/:id/report` for reporting;
- one note per 30 seconds;
- maximum 20 active notes per user;
- duplicate-nearby-note prevention;
- note and report IDs retained locally (up to 60 each);
- only nearby notes are mounted/rendered; nearest results are sorted and capped;
- sign-in/Stanford eligibility and moderation errors are surfaced.

**RECOMMENDED:** For McGill, require account eligibility before posting but allow anonymous reading. Store normalized world coordinates plus a stable location ID. Apply profanity/spam moderation, rate limits, report queues, expiry, and a visible community-policy link.

### 8.4 Authentication

**CONFIRMED — SOURCE:** The reference supports:

- email six-digit code: `/api/auth/start`, `/api/auth/verify`;
- logout: `/api/auth/logout`;
- session state: `/api/me`;
- optional Google OAuth and X OAuth endpoints;
- a `stanford` eligibility flag on the user;
- abuse logging/banning messaging.

**RECOMMENDED:** For McGill, use McGill SSO/OIDC if institutionally approved. For a public fan project, use passkeys or magic links and keep “McGill verified” separate from account identity. Do not imply university authorization without permission.

## 9. Rendering engine

### 9.1 Confirmed engine and scene model

**CONFIRMED — REA/SOURCE:** The reference uses Three.js and WebGL. Evidence includes the bundled Three.js renderer, Three.js console warnings, `BufferGeometry`, `InstancedMesh`, `SkinnedMesh`, cameras, materials, render targets, shader chunks, and compile APIs.

The page contains multiple canvases:

- primary 3D canvas;
- minimap canvas;
- full-map canvas;
- UI/vector overlays as DOM/SVG.

**INFERRED:** Hashed ES modules and dynamic imports are consistent with an esbuild/Vite-style production bundle, but the exact build tool is not confirmed.

### 9.2 Lighting, sky, weather, and post-processing

**CONFIRMED — UI/SOURCE:** The world presents a continuous time-of-day system with sun direction, fog, exposure, relighting, stars/clouds, building lights, and a live HUD time/weather readout. The observed session was overcast near 6:16–6:21 PM at 57–58°F.

Source confirms:

- custom time-of-day controller;
- directional sun/shadow depth target;
- fog uniforms;
- sky/weather modules, mist/rain paths, light rays, and bloom-aware effects;
- an effect-composer-style multi-pass pipeline on medium/high quality;
- post-processing disabled on Low;
- explicit depth textures and full-screen shader passes;
- warm-up renders and asynchronous shader compilation.

**RECOMMENDED:** Start with a deterministic art-directed weather preset rather than a live weather API. Support clear, overcast, rain, snow, day, dusk, and night as data presets.

**RECOMMENDED (McGill):** Real weather, if justified, is Phase 4, as in §15.

### 9.3 Quality profiles

Exact captured profiles:

| Profile | DPR cap | Pixel budget | Shadow map | Shadow cadence | Post | World detail |
|---|---:|---:|---:|---:|---|---:|
| Low | 1 | 1.0 Mpx | 1024 | every 3 frames | off | 0.45 |
| Medium | 2 | 2.3 Mpx | 2048 | every 2 frames | on | 0.70 |
| High | 2 | 3.7 Mpx | 4096 | every frame | on | 1.00 |

**CONFIRMED — SOURCE:** Auto selects low on devices with `deviceMemory <= 4` or `hardwareConcurrency <= 4`; otherwise medium/high depending on configuration. A previous context-loss marker can force low. Quality changes update grass density, tree/prop distances, water detail, pixel ratio, shadow target, and post-processing.

**RECOMMENDED:** Preserve pixel budgets rather than blindly using devicePixelRatio. Add GPU timer feedback where supported and dynamically lower shadow cadence before resolution.

### 9.4 Vegetation

**CONFIRMED — SOURCE:** Grass is custom GPU-instanced geometry with near and far layers. It uses world-pinned procedural noise for:

- clumping;
- irrigated versus dry color;
- lawn mowing stripes;
- bare patches;
- wind and gusts;
- flowers/stalks;
- distance thinning;
- slope-aware lighting;
- foot and wheel tread deformation.

Near/far grass radii and density change with quality. Vertex shaders reject off-screen or low-rank instances before expensive noise work.

Trees use reusable species archetypes, seeded placement, instancing/atlasing, distance culling, separate canopy handling, and shadow passes. Some landmark landscaping is hand-placed; broader trees come from packed tree/LiDAR data and deterministic procedural selection.

**RECOMMENDED:** For McGill, emphasize maples, elms, oaks, conifers, winter-bare variants, and strong autumn color. Preserve deterministic seeds so terrain/art changes do not randomly move vegetation between builds.

### 9.5 Buildings and landmarks

**CONFIRMED — SOURCE:** Generic buildings are generated from footprint rings with style metadata, heights, roof classification, facade styles, ground/base values, and triangulated caps/walls. Selected landmarks are built by large dedicated modules (`landmarks-quad`, `landmarks-campus`, `stadium`) with custom geometry and materials.

The renderer merges compatible geometry into chunk/material groups, splits chunks for visibility, builds collision/solid indexes, and applies custom facade/window attributes. It can use roof statistics from the pack to refine roof shapes.

**RECOMMENDED:** Use the same hybrid strategy:

- generic extrusion for background buildings;
- hand-authored procedural modules or glTF for 10–15 hero landmarks;
- shared facade material atlas;
- nighttime window masks;
- simplified collision meshes distinct from visual meshes.

**RECOMMENDED (McGill, OPS-001.10):** Hybrid, procedural first: each hero landmark starts as a hand-parameterized module in code. Use a glTF or imported shape for a landmark only if it is original or openly licensed, has a provenance record, fits the budgets and is kept apart from OpenStreetMap-derived data. Rights for representing McGill buildings are not cleared (§18.1).

## 10. World-data and map-generation pipeline

### 10.1 Confirmed runtime packs

The HTML preloads and the loader consumes:

| File | Compressed | Decoded/raw | Purpose |
|---|---:|---:|---|
| `world.json.gz` | 221,159 B | 948,916 B | world vectors, areas, roads, buildings, styles/indexes |
| `dtm.tpk.gz` | 1,347,098 B | 2,266,336 B | inner digital terrain model |
| `dtm_outer.tpk.gz` | 180,542 B | 237,848 B | outer terrain coverage |
| `trees.tpk.gz` | 118,462 B | 229,576 B | tree/LiDAR-derived data |
| `roofs.tpk.gz` | 199,395 B | 580,440 B | roof statistics/data |
| `boot.tpk.gz` | 322,170 B | 1,529,912 B | pre-baked coplanar/building preparation data |
| **Total** | **2,388,826 B (2.28 MiB)** | **5,793,028 B (5.52 MiB)** | excludes furniture and code |

The captured JS+CSS resource inventory totals approximately 1.67 MiB of content across 18 JS files and one CSS file. These figures are not a complete cold-cache transfer waterfall.

### 10.2 Pack format

**CONFIRMED — SOURCE:** `.tpk` begins with ASCII `TPK1`, followed by a little-endian JSON-header length, JSON metadata, and typed-array payloads. Supported array types include signed/unsigned 8/16/32-bit integers and 32/64-bit floats. Arrays may be byte-shuffled before gzip to improve compression. The browser detects gzip magic bytes and uses `DecompressionStream("gzip")`.

The DTM decoder reconstructs a grid from packed escape/delta values into a float height buffer. Terrain queries bilinearly interpolate the inner DTM and fall back to the outer DTM.

### 10.3 Confirmed generation flow

The source exposes these preparation stages:

1. fetch manifest and packs in parallel;
2. validate manifest freshness;
3. decompress and decode packs;
4. paint ground masks;
5. create terrain;
6. build roads/paths/curbs/water;
7. generate generic buildings;
8. add custom landmarks;
9. merge/chunk geometry;
10. build forest and planted vegetation;
11. build near/far grass;
12. add props/furniture;
13. compile/warm shaders;
14. build walk overlay and solid/collision indexes;
15. free large CPU-side geometry arrays after upload where safe.

**CONFIRMED — SOURCE:** If packs are absent/stale, a raw-data fallback loads files such as `stanford.json`, DTM JSON/binary, building/tree LiDAR data, roof data, and style/archetype JSON. Production should use the pack path.

### 10.4 Data provenance and attribution

**CONFIRMED — UI:** OpenStreetMap attribution is always visible. Source includes OSM-derived IDs, building rings, paved areas, roads, place names, and manual corrections.

**INFERRED:** Terrain and tree/roof fields are derived from public elevation/LiDAR sources plus manual processing, but the exact providers and licenses are not exposed in captured code.

**RECOMMENDED — McGill data build:** Create an offline ETL repository that:

1. downloads an explicitly versioned OSM extract for the McGill bounding box;
2. imports municipal/provincial open elevation or LiDAR data with recorded license/provenance;
3. reprojects all sources to a local metric coordinate system centered on Lower Field;
4. normalizes building footprints and multipolygons;
5. assigns height from tags, LiDAR percentiles, or manual overrides;
6. classifies roofs and facade archetypes;
7. rasterizes terrain/ground masks;
8. samples trees and validates canopy/ground separation;
9. emits versioned gzip packs and a manifest with hashes, sizes, bounds, and source dates;
10. emits a human-review report for missing/invalid geometry.

Required provenance fields:

```ts
interface DataProvenance {
  sourceName: string;
  sourceUrl: string;
  license: string;
  retrievedAt: string;
  sourceRevision?: string;
  transformations: string[];
}
```

### 10.5 Minimap generation

**CONFIRMED — SOURCE:** The minimap is not a third-party map widget. It rasterizes the same world vectors into a 1024- or 2048-pixel offscreen 2D canvas:

- field, woods, lawn, garden, pitch, stadium, water/lake bed;
- paved polygons;
- roads/path/steps by class and width;
- building shadows, fills, and outlines.

The live circular map draws a cropped/rotated view, player arrow, target marker, and other players. The full map reuses the raster with pan/zoom and location labels.

**RECOMMENDED:** Generate the base map once after pack decode and cache it as an `ImageBitmap`. Draw only dynamic markers each frame. Update the minimap only when pose/rotation changes beyond a small threshold.

## 11. Client architecture

### 11.1 Confirmed reference module boundaries

Captured production modules map cleanly to these responsibilities:

| Module | Responsibility |
|---|---|
| `stanford-*` | world loader, terrain, roads, buildings, vegetation, collision, water, performance stages |
| `chunk-H7C5*` | game runtime, renderer pipeline, player/bike/camera/input/settings/avatar |
| `chunk-UIWOU*` | Three.js and lower-level rendering utilities |
| `landmarks-quad-*` | Main Quad and nearby landmark construction |
| `landmarks-campus-*` | broader landmark construction and vegetation detail |
| `minimap-*` | minimap, full map, marker and teleport UI |
| `areas-*` | landmark/region definitions, street/area labels, banners |
| `ui-*` | title, character/account sheets, transitions |
| `net-*` | WebSocket multiplayer, nearby chat, notes, remote avatars |
| `chat-*` | campus-wide chat UI |
| `tag-*` | tag game client/UI |
| `hop-*` | fountain-hop state/UI/shader/leaderboard |

### 11.2 Recommended McGill repository structure

```text
apps/
  web/                      # Vite + TypeScript client
  server/                   # HTTP/WebSocket API
packages/
  engine/                   # render loop, quality, cameras, input
  world/                    # pack loader, terrain, building/vegetation builders
  physics/                  # character, bike, queries, collision formats
  gameplay/                 # checkpoints, tag, interactions
  social/                   # shared protocol/types and moderation contracts
  ui/                       # HUD, panels, map, accessibility
  data-schema/              # pack schemas and validators
tools/
  map-pipeline/              # OSM/elevation/LiDAR ETL
  bake-collision/
  bake-landmarks/
  validate-packs/
public/data/pack/
docs/provenance/
```

### 11.3 Recommended runtime order

```text
bootstrap
  -> fetch manifest
  -> stream packs in parallel
  -> decode in Web Workers
  -> build collision-critical terrain/buildings
  -> start title scene
  -> build decorative geometry incrementally
  -> compile/warm shaders
  -> enable Play
  -> attach optional minimap/areas/social/gameplay modules
```

Keep the renderer usable without server connectivity. Social modules must fail closed and leave offline exploration intact.

## 12. Performance behavior and budgets

### 12.1 Confirmed optimization techniques

- gzip-packed typed arrays with compact metadata;
- parallel pack fetch;
- streamed progress reporting;
- inner/outer terrain grids;
- instanced vegetation;
- geometry merging and material batching;
- spatial indexes for buildings, solids, tree tops, and nearby notes;
- near/far vegetation representations;
- shader-side instance rejection;
- frustum and distance culling;
- quality-controlled draw distance/detail;
- shadow-map cadence reduction;
- asynchronous shader compilation and explicit warm-up draws;
- chunked/deferred work using timers;
- releasing large CPU-side geometry arrays after GPU upload;
- remote-avatar pooling and distance-based update thinning;
- 30/60/uncapped frame options;
- inactive/unfocused throttling: about 15 fps unfocused, about 30 fps after extended idle, subject to state;
- minimap base-layer pre-rendering;
- performance marks for data fetch/decode, terrain, buildings, landmarks, forest, grass, props, compile, collision, and first frame.

### 12.2 Observed warnings and possible reference defects

**CONFIRMED — REA:** Console emitted:

- `data/pack/boot.tpk.gz is stale: the building faces were separated the slow way`;
- two `THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.` warnings.

These show the reference has a slow fallback for stale prebaked geometry and redundant geometry conversion. The McGill build should fail its CI pack validation before deployment rather than relying on the slow production path.

### 12.3 Recommended target budgets

| Metric | MVP target | Stretch target |
|---|---:|---:|
| First meaningful title render, broadband desktop | < 4 s | < 2.5 s |
| Play-ready | < 8 s | < 5 s |
| Core world packs compressed | < 8 MiB | < 5 MiB |
| Initial JS+CSS compressed | < 1.5 MiB | < 900 KiB |
| Desktop High | 60 fps p95 frame < 20 ms | 60 fps p95 < 16.7 ms |
| Integrated-GPU Medium | 45 fps | 60 fps |
| Supported mobile Low | stable 30 fps | 45 fps |
| Main-thread long tasks after title | none > 100 ms | none > 50 ms |
| Visible draw calls Medium | < 450 | < 300 |
| GPU texture memory Medium | < 512 MiB | < 384 MiB |
| Total tab working set after warm-up | < 700 MiB | < 500 MiB |

Measure these with a documented hardware matrix. Chrome's observed reference-tab memory is context only, not an acceptance baseline.

### 12.4 Required instrumentation

Add `performance.mark/measure` around:

- manifest/fetch/decompress/decode;
- terrain creation;
- generic buildings;
- each hero landmark;
- collision baking/loading;
- vegetation;
- shader compile/warm-up;
- title-ready, play-ready, first interactive frame;
- map raster generation;
- multiplayer connect and first remote snapshot.

Expose a developer overlay containing FPS, p95 frame time, draw calls, triangles, textures, geometry count, JS heap (when available), current quality, shadow cadence, player position, and active world chunks.

## 13. Server architecture recommendation

### 13.1 Services

```text
CDN/static host
  - HTML, JS, CSS, world packs, textures

HTTP API
  - session/account
  - notes CRUD/report
  - leaderboard read/write
  - multiplayer status

WebSocket gateway
  - room membership
  - quantized snapshots
  - nearby/campus chat
  - note invalidations
  - tag game state

PostgreSQL
  - users/session identities
  - notes/reports/moderation
  - leaderboard runs
  - bans/audit events

Redis or in-memory room service
  - presence
  - rate limits
  - ephemeral tag state
  - fan-out/pub-sub when horizontally scaled
```

### 13.2 Suggested protocol

Use JSON for infrequent control messages and a compact binary frame for positions.

```ts
type ClientControl =
  | { t: "name"; name: string }
  | { t: "look"; look: string }
  | { t: "say"; text: string }
  | { t: "g"; text: string }
  | { t: "tagask"; to: number; fun: boolean }
  | { t: "tagyes"; from: number }
  | { t: "tagno"; from: number }
  | { t: "tagquit" };

interface QuantizedPose {
  id: number;
  xCm: number;
  yCm: number;
  zCm: number;
  yawU16: number;
  speedU8: number;
  modeU8: number;
  flagsU8: number;
}
```

Server responsibilities:

- validate lengths and enum values;
- rate-limit every mutation;
- enforce room capacity;
- authorize social features;
- sanitize display names and messages;
- check plausible movement and tag distance;
- sign or independently validate leaderboard runs;
- maintain audit logs for moderation without exposing them to clients.

## 14. Accessibility, privacy, and safety

### 14.1 Accessibility gaps observed

**CONFIRMED — REA:** Buttons, settings, dialogs, and many text elements are accessible, but the canvas itself has little semantic description. Hidden overlays remain in the accessibility tree in some states, producing items such as Tag Over/Accept even when visually absent.

**RECOMMENDED:** Improve on the reference:

- apply `hidden`/`inert` to inactive panels;
- trap focus in modal dialogs;
- restore focus to the invoking control;
- provide keyboard alternatives for every pointer action;
- announce area changes and interaction prompts through a polite live region;
- offer reduced motion, high contrast, subtitles/text equivalents, and camera-sensitivity controls;
- provide a non-3D searchable campus directory/map;
- expose loading status and errors semantically;
- never rely on color alone for objectives or tag state.

### 14.2 Privacy and moderation

**RECOMMENDED:** The social product requires explicit policy work:

- no precise real-world user location; world coordinates are game-space only;
- do not persist raw movement trails longer than operationally necessary;
- block/report/mute controls;
- profanity/spam and link controls;
- staff moderation console with reason codes;
- retention schedule for chat, notes, reports, and audit events;
- age-appropriate terms and privacy notice;
- opt-out of multiplayer by default if institutional/legal review requires it;
- clearly distinguish official McGill service from an independent project.

**RECOMMENDED (McGill):** Before any feature that collects or processes personal information (for example accounts, multiplayer, chat, notes, leaderboards, analytics or server logs), complete and record a review against Quebec's private-sector privacy law, CQLR c. P-39.1, including the amendments made by Law 25 (2021, c. 25). Name a person responsible for the conclusions; agents cannot certify compliance. This spec states no conclusion about which obligations apply, and other privacy law may also apply.

## 15. Implementation phases

### Phase 0 — Data spike (2–3 weeks)

Deliver:

- local metric coordinate convention;
- OSM extract and provenance record;
- terrain/elevation source evaluation;
- one packed DTM and building-footprint set;
- Arts Building + Lower Field gray-box;
- pack validator and visual debug viewer.

Exit criteria: an agent can place the avatar at known coordinates and height error is acceptable at five surveyed checkpoints.

### Phase 1 — Offline exploration MVP (6–10 weeks)

Deliver:

- title scene and loading progress;
- terrain, generic buildings, paths, ground masks;
- 5 hero landmarks;
- walking/sprint/jump/climb;
- Explore camera and collision avoidance;
- minimap/full map/teleport;
- area labels;
- day/dusk/night presets;
- English and French UI (§7.5);
- Low/Medium/High quality;
- desktop controls and settings;
- OSM/data attribution.

Exit criteria: complete a 10-minute walking route without falling through terrain, camera clipping, or a long task over 100 ms after warm-up.

### Phase 2 — Campus polish (6–8 weeks)

Deliver:

- all priority landmarks except Molson Stadium (Phase 4), so including McIntyre;
- bike;
- snow (cosmetic only) and rain presets, and water as non-enterable scenery;
- vegetation and seasonal variants;
- character customization;
- touch controls for light exploration (§6.3);
- Campus Dash checkpoint activity (Regular only);
- performance/QA overlay;
- accessibility pass.

### Phase 3 — Social beta (8–12 weeks plus moderation readiness)

Deliver:

- account system;
- roomed multiplayer;
- nearby and campus chat;
- notes and reporting;
- leaderboard (Regular only);
- tag (Regular only);
- privacy review, including Quebec Law 25, before collecting personal information (§14.2);
- moderation/admin tools;
- load testing and abuse testing.

### Phase 4 — Fun Mode and expansion

Deliver:

- optional abilities (Fun Mode);
- Fun variants of the dash board and tag;
- additional campus areas, including Molson Stadium;
- Macdonald Campus decision/implementation;
- live events/weather only if operationally justified.

## 16. Acceptance criteria

### 16.1 Functional

- User can load, enter, leave, and re-enter gameplay without reloading the page.
- User can walk from Roddick Gates to upper campus using stairs/paths without collision failure.
- Sprint, jump, slope traversal, and step-up behave consistently at 30–120 fps.
- Camera never enters opaque collision geometry for more than one frame.
- Full map supports pan, zoom, marker, location label, teleport, keyboard close/confirm.
- Minimap can toggle heading-up/north-up and reflects player pose.
- Settings and remapped controls persist locally.
- Quality changes apply without page reload.
- Offline/server failure leaves exploration playable.
- All active dialogs are keyboard navigable; inactive dialogs are absent from the accessibility tree.

### 16.2 Visual

- Lower Field and five hero landmarks are recognizable from reference photographs without relying on labels.
- Day/dusk/night maintain readable paths and avatar silhouette.
- Background buildings use coherent facade/roof archetypes.
- Vegetation density transitions do not visibly pop within normal walking speed.
- Map and 3D world use the same coordinate data and agree at landmark entrances.

### 16.3 Performance

- Meet Phase 1 target budgets on the documented desktop test matrix.
- No stale/invalid prebake warning in production.
- No Three.js warnings during a clean boot and 10-minute traversal.
- Decoding occurs off the main thread where supported.
- Unfocused and idle tabs throttle rendering/network work.
- GPU/context loss produces a recoverable message and safe quality fallback.

### 16.4 Social (when enabled)

- User can hide all other players.
- Server rejects invalid/oversized messages and impossible tag events.
- Mutations are rate-limited and authenticated where required.
- Block/report/mute are usable in fewer than three interactions.
- A moderator can remove a note, restrict an account, and inspect the relevant audit record.

## 17. Testing strategy

### Unit tests

- TPK encoder/decoder round trips for every typed-array type and shuffle mode;
- terrain interpolation at edges and inner/outer boundaries;
- coordinate transforms and map/world agreement;
- keybinding conflicts and persistence;
- movement-state transitions;
- chat/name sanitization;
- leaderboard ranking;
- tag timers/immunity/scoring.

### Golden/data tests

- pack manifest hashes and decoded array lengths;
- no self-intersecting building rings after normalization;
- building heights and terrain at curated checkpoints;
- deterministic vegetation seed snapshots;
- map raster pixel diff at fixed resolution;
- landmark bounding boxes and collision proxies.

### Browser integration tests

- title -> Play -> settings -> resume -> main menu;
- pointer-lock acquisition/release;
- keyboard-only map and settings;
- WebGL context loss/restore;
- Low/Medium/High screenshots at fixed camera poses;
- mobile viewport and coarse-pointer controls;
- offline mode and server disconnect;
- multiplayer interpolation under latency/jitter/loss simulation.

### Performance tests

- cold-cache and warm-cache startup;
- 10-minute scripted route;
- dense landmark view and worst-case upper-campus elevation view;
- 120 remote avatars with interest management;
- memory after repeated main-menu/play transitions;
- device matrix: Apple Silicon laptop, integrated Windows GPU, midrange discrete GPU, current iPhone/iPad, midrange Android.

## 18. Risks and open decisions

1. **Institutional rights and branding:** permission to use McGill marks, building imagery, and the “McGill” name.
2. **Data licensing:** exact elevation/LiDAR source and redistribution conditions.
3. **Terrain complexity:** downtown campus has a steep escarpment, stairs, terraces, and retaining walls; DTM alone will not produce navigable surfaces.
4. **Interior scope:** the reference is primarily exterior. Decide explicitly whether any interiors exist.
5. **Seasonality:** Montreal snow materially changes navigation and art. Decide whether snow is cosmetic or affects physics/paths.
6. **Social moderation:** chat/notes should not ship before staffing and policy exist.
7. **Official SSO:** requires McGill approval and security review.
8. **Mobile support level:** full parity versus view-only/light exploration.
9. **Server authority:** tag and leaderboards need anti-cheat rules; client-only validation is inadequate.
10. **Accessibility:** provide a useful non-3D route/directory experience, not merely canvas ARIA labels.
11. **World extent:** large Montreal context improves skyline shots but increases pack and draw budgets.
12. **Art strategy:** glTF hero models versus code-generated procedural landmarks. A hybrid is recommended.

**RECOMMENDED (McGill):** Current state of these items (records in `.tasktree/details/decisions/`):

- Item 4: exterior only (OPS-001.3).
- Item 5: snow is cosmetic only (OPS-001.7).
- Item 8: light exploration (OPS-001.8).
- Item 11: campus bounds plus a stylized backdrop (OPS-001.9).
- Item 12: hybrid, procedural first (OPS-001.10).
- Item 1 remains open: see SEC-001 for McGill's name and trademark policy and its guidance on AI-made representations of its buildings.
- Item 2: terrain currently uses NRCan HRDEM; licence follow-ups are under DOC-001.

## 19. Recommended first coding-agent task

An independent agent should begin with this bounded milestone:

> Create the TypeScript monorepo skeleton, define the pack schema and local McGill coordinate system, build a Web Worker TPK decoder with tests, and render a gray-box DTM plus OSM building footprints in Three.js. Add an Explore camera, a capsule-based kinematic controller, a 2D debug minimap from the same vectors, and performance marks for fetch/decode/terrain/buildings/first frame. Do not add multiplayer, accounts, or hero art yet.

Definition of done:

- deterministic local build;
- one versioned sample pack committed or reproducibly generated;
- tests for pack decode and coordinate transform;
- avatar can traverse Lower Field gray-box;
- minimap/world landmark alignment is demonstrated;
- debug overlay reports FPS, draw calls, triangles, and player coordinates;
- README records data source, license, generation command, and known inaccuracies.

## 20. Evidence-to-requirement summary

| Area | Evidence strength | Build guidance |
|---|---|---|
| Three.js/WebGL renderer | Confirmed by captured source and runtime warnings | Reuse Three.js unless a strong platform constraint argues otherwise |
| Packed offline world data | Confirmed exact formats/files/sizes | Reproduce the pattern with a documented McGill ETL pipeline |
| Custom kinematic movement | Confirmed by source | Implement deterministic controller; avoid full rigid-body walking |
| Bikes/cameras/map/teleport | Confirmed UI and source | Include in phased scope; map is MVP, bike is phase 2 |
| Multiplayer/chat/notes/tag | Confirmed endpoints/protocol/UI | Treat as optional server-backed beta with moderation |
| Fun Mode | Confirmed source/UI | Phase 4 capability registry |
| Exact original backend/database/deploy | Unknown | Use recommended architecture, not guessed Stanford internals |
| Exact source data providers beyond OSM | Unknown | Select and document McGill-appropriate licensed sources |
| Cold-load network waterfall | Partially observed | Establish new budgets and benchmark the McGill implementation directly |

