# Architecture

One Vite + TypeScript + Three.js app plus offline tools. `SPEC.md` §11.2 proposes a monorepo; we split into packages only when something needs to be built or deployed separately, such as the server in Phase 3.

## Layout

| Path | Contents | Lane |
|---|---|---|
| `src/core/` | Coordinates, 2D geometry, fixed timestep, performance marks | shared |
| `src/world/types.ts` | **Shared contract:** `WorldData` and `WorldCollision` | shared |
| `src/world/` | Terrain sampling, collision, barrier pieces, prop collision | Brik |
| `src/render/` | Layer registry, layers (`layers/`), facades, hand-built landmarks, props, character, pixel pass, environment | Brik (look track) |
| `src/pack/` | Pack container, schema, validation, decode worker | Brik |
| `tools/pipeline/` | OSM download, normalization, pack, props and water build and check | Brik |
| `src/player/`, `src/camera/`, `src/ui/` | Controller, bike, input, camera, map, settings, search, passport, games, share | Justin |
| `src/activities/`, `src/emotes/`, `src/photo/` | Sled and snowballs, emotes and imprints, photo mode | see lane files |
| `src/life/`, `src/audio/` | Ambient walkers, steam, bike mesh, dash markers; procedural sound | see AGENT.md, Shared files |
| `src/net/`, `server/` | Wire types and client; the local-only server | see lane files |
| `src/main.ts` | Wires the parts together | Justin |
| `tests/`, `tools/smoke.ts` | Unit tests, per-feature browser checks and the browser smoke test | shared |

A feature-by-feature list with code locations is in [features.md](features.md). The lane column is only as clear as `AGENT.md`, `BRIK.md` and `JUSTIN.md` make it; code does not enforce it.

Tell the other lane before changing a shared file.

## Boot

`main.ts` follows `SPEC.md` §11.3: fetch the manifest and `props.json` in parallel, then the world pack (the title screen counts the bytes) → decode and validate in a worker → build terrain and buildings and the collision index → add the `FIRST_LAYERS` and draw the title scene once → add the other layers one at a time → split the large meshes into cells → compile shaders and draw a warm-up frame → enable Play. The outer terrain pack is not fetched: nothing draws it.

- **Progressive load (PERF-506).** Unless `?load=full`, Play is enabled as soon as the 150 m round the spawn is built: the facades and landmarks, ground (surfaces, details, mask), roof snow and snowbanks of ring 0, with collision for the whole campus, sky, lighting and the avatar. The other rings (to 300, 500, 750 m and the rest) are made after Play, between frames, a budget of 8 ms of work after each frame (16 ms while the player nears the edge of what is built), by `src/render/progressive/` over the same steps and materials as the whole-world layers; each ring is split into cells, its buffers into batches of about 3 MB that are let go a frame apart, and only then counts as built. Rules: the landmarks are built by two workers beside the main thread (`src/pack/decode.worker.ts`), so collision is exact everywhere from the start; the player may not go past the built part (`src/core/progressive.ts`: the live `playBounds` that walking, bikes, skiing and teleport read); flight, the dash, photo mode, the where-is clue and the shared link wait for the whole campus (`featureAllowed`); automation gets `?load=full` unless it asks for `?load=progressive`. A pose is ready when the last ring is.
- A layer in `src/render/registry.ts` is added after the first frame unless it is in `FIRST_LAYERS`. A layer must not need data after its factory returns.
- `src/render/chunks.ts` runs after every layer. It replaces each large mesh named in `CHUNKED_NAMES` with a group of the same name, with one mesh per ground cell. Cells wholly past the fog, and thin details far away, are hidden.
- `src/render/release.ts` drops the CPU arrays of a split mesh after upload only if its geometry has `userData.rebuild` (terrain and buildings), and rebuilds them when a lost context is restored. Do not read those arrays after Play, and do not set `rebuild` on a geometry that is changed after it is built.

## Rules that keep it testable

- Simulation runs at a fixed 60 Hz (`FixedStepper`); rendering interpolates between steps.
- `stepPlayer` is a pure function of state, input and `WorldCollision`. It has no DOM or Three.js dependency.
- The 3D ground texture, minimap and viewer all draw through `src/ui/mapDraw.ts` from the same vectors.
- Rendering and collision take building heights from the same `buildingExtent`.
- The decoder and validator run in both Node and the browser, so tests use the real pack. The pipeline runs only in Node.

## Walkable ground

Ground steeper than `MAX_WALKABLE_SLOPE` (45 degrees) cannot be walked, jumped or teleported onto, from above or below; the player slides along its edge. Blocking only the way up would trap players in sunken spots. Corridors along mapped roads, paths and steps (`WAY_CORRIDOR`) are exempt, because the bare-earth model draws some real stairs and ramps steeper than that. Map teleport also refuses spots shut in by walls and steep ground. `tests/world-slopes.test.ts` checks that every mapped way stays walkable and that no area reachable from the spawn lacks a way back.

`npm test` runs a sample of the world and camera fuzzes; `npm run test:robustness` runs them in full, and `npm run session` drives the built app in Chrome for ten minutes.

## Server (local + host-ready)

`server/` is a separate Node program for the social features in `SPEC.md` §13. Node 24 runs its TypeScript directly; runtime dependencies are `ws` and `pg`. Exploring the campus stays a static site and works with the server stopped. Agents do not create a Railway project or deploy (`OPS-900.9`, `OPS-900.4`).

- The only client code that calls it is `src/ui/social/`, the account and safety dialog, opened from Settings. It is off by default, accepts only a loopback server address, hides itself unless the page is also on loopback, and sends nothing until the player turns it on. `SERVER_ALLOWED_ORIGINS` must name the page's exact origin; the server answers CORS preflights only for those. The session token is kept in `sessionStorage` with the address that issued it. `roster.ts` joins a room to list names for mute, block and report; it sends no position and leaves when the dialog closes. Browser check: `npm run build && node tests/ui-social.browser.ts`.

- Start with `npm run server` (listens on `127.0.0.1:8787`). After `npm run build`, the same process can serve `dist/` and `/api` (and `/api/mp/ws`) on one origin. Social features are off unless `SERVER_SOCIAL_ENABLED=true`; the loopback `SERVER_HOST` refusal stays. See `server/env.example` (empty values; no connection strings). Moderator and operator commands: `npm run server:cli`.
- `src/net/protocol.ts` holds the wire types for both sides. The server reuses `src/player/poseCodec.ts`, `src/player/plausibility.ts` and `src/core/coords.ts`: changing them changes the server.
- Storage sits behind `server/storage/types.ts`. Local and CI use SQLite (`SERVER_DB_PATH`). When `DATABASE_URL` is set, `PostgresStorage` applies `schema.postgres.sql` on boot. How a person attaches Railway Postgres later is in `.tasktree/details/p3-social/deploy-railway.md`.
- Presence and rate limits are held in memory, so it is one process. Redis waits until more than one process shares a room.
- It speaks plain HTTP. A public launch still needs TLS termination on the host, a real mailer, and the human decisions in `docs/policy/` (drafts only). Do not add a mailer in INF-306.
- Tests: `tests/server-*.test.ts`, part of `npm test`.
- Known limit to fix before any launch: a reported person can delete the account before a moderator acts. The ban then fails (404), and signing up again gives a new id, which also removes other people's blocks of them. Fixing it means keeping something about deleted accounts, which needs a privacy decision. Sign-in links are not tied to the requesting browser, and a new email address evades a ban.

## Collision

Built in memory at load from the pack and the landmark outlines; the pack stores no collision data.

- Height field: the terrain grid, sampled on the same triangles as the drawn mesh (`src/world/terrain.ts`).
- Collision meshes: vertical prisms, not render triangles. Building footprints, landmark prisms (`src/world/collision.ts`) and prop posts (`src/world/propCollision.ts`), each with a uniform-grid index.
- Walk overlay: what changes the height field for walking. Landmark floors and landable lids raise `surfaceHeight`; mapped-way corridors lift the uphill limit.
- Golden values for the pack and the landmark and prop proxies are in `tests/golden/`; see `docs/data-format.md`.

## Landmarks

Hand-built models live in `src/render/landmarks/`, one line each in `registry.ts`. Each names the pack buildings it replaces. `buildLandmarks` returns one geometry in the facade kit's vertex layout, plus collision prisms made from the same outlines.

- The facade layer skips the replaced buildings and merges the landmark geometry into the "buildings" mesh, so there are no extra draw calls and roof snow still applies. `KIND.bare` surfaces, such as copper, stay free of snow.
- `FootprintCollision` takes the replaced ids and prisms as its second argument. With `?look=gray` neither is applied, so collision matches the gray boxes.
- The minimap and map still draw the OSM footprints.
- Landmark stairs and landings are `floor` solids: the player walks up them, and they have no walls. Ordinary walls near the ground must stand more than the climb height (1.1 m) above it, because the controller walks into lower ledges on rising ground.
- A building or landmark prism's lid is landable: whoever comes down on it stands there. The underside of an overhead piece is a ceiling that stops a jump. Rays also stop at the sides of floors and the undersides of overhead pieces, so the camera stays out of both.
- Roof snow leaves out faces with a bare surface just above them. The prop pipeline and the ground layer treat landmark prisms as occupied ground.
- The robustness fuzzes, slope flood, long route and prop-trap tests run on the campus with landmarks (`gameCampus` in `tests/robustness.ts`).
- Reference photographs are listed in `docs/provenance/landmark-references.json`. None is stored here. `node tools/landmark-shots.ts` takes the unlabelled recognition screenshots at the lettered `REVIEW_POSES`.

## Stairs, Lower Field and the Y-intersection

`treadsOf` (`ground/stairs.ts`) is the one list of stair treads: the ground layer draws it, and `stairTreads` hands it to `FootprintCollision`, which treats each top like a floor. Treads have no walls and do not change `steepUphill`, so the 45-degree limit still comes from the terrain. `?look=gray` draws and collides no treads. `tests/stair-walk.test.ts` compares the feet with the drawn mesh.

Known inaccuracies, none checked on site:

- Flights follow OSM `highway=steps` lines, including ones tagged indoor or on another layer. Heights come from the NRCan terrain through the 4 m grid, not from real stairs: risers, tread depths, landings and counts do not match `step_count`, and some short flights lose much of their rise ([terrain-features.md](../data/reports/terrain-features.md)). Widths without a tag are assumed to be 2.4 m, and the materials are one grey stone whatever `surface` says.
- A tread more than one step (0.45 m) above the ground before it cannot be picked up from there, so the player walks inside it for a moment (seen on OSM ways 1272849862 and 1282008585). On the steepest treads, walking down is a very short fall.
- The camera's rays and ground clearance, and ambient walkers, use the terrain under the treads.
- Cheek walls stand beside two flights only (`MAJOR_STAIRS`). Their design and size are ours. Handrails come only from the OSM-tagged ones in the barrier data (next section).
- Y-intersection: that this OSM fork is the place called the Y is an inference; the round paving and its size are guesses (`Y_PLAZA`). The Campus Dash "Y-Intersection" checkpoint (`src/player/dash.ts`) is about 31 m away from it, and neither position is verified. No monument or artwork there is modelled.
- Lower Field: the lawn comes from OSM way 19912775, and paths, trees, benches and lamps from OSM. Mapped walls, fences and railings are drawn and collided; see Walls, fences and railings below.

## Walls, fences and railings

OSM `barrier=wall|retaining_wall|city_wall|fence|guard_rail|handrail` ways, plus rails on both sides (or the tagged side) of `highway=steps` with a `handrail` tag, come from `data/raw/walls/` (its own Overpass query, `npm run data:fetch-walls`) through `tools/pipeline/barriers.ts` into the optional `barriers` of `WorldData`. The build cuts openings within 1.2 m of mapped paths and steps, 1.5 m of roads and 1.6 m around gate-type barriers, drops the parts inside buildings and underground, and records each height as `tag` or `default` (`data/reports/barriers.md`).

- `src/world/barriers.ts` cuts each run into pieces of at most 2 m that stand on their own stretch of terrain. `FootprintCollision` makes each piece a thin prism and `src/render/layers/barriers.ts` draws the same pieces, so the drawing and the blocking cannot differ. Walls are boxes; fences and railings are rails and posts inside the same footprint. Snow caps sit on top in winter and under a dusting: two draw calls in all.
- Masonry (wall, retaining wall) is landable and blocks rays; fences and railings let rays and the camera through. None counts as a building for `solidAt`. `new FootprintCollision(world, overrides, { barriers: false })` leaves them out, as the gray-box view does.
- Thickness and heights are ours (OSM maps only the centre line): the defaults are in `tools/pipeline/barriers.ts` and `src/world/barriers.ts`. A retaining wall stands a 0.4 m coping above its high side or its tagged height above its low side. `handrail=yes` does not say which sides, so both get a rail. None of this was checked on site.
- Openings come from mapped ways and gates only. A fence with no mapped gap blocks for real: the 140 m fence OSM way 1275026254 across the Lower Field adds about 45 m to the walk from the spawn to the Arts steps. `tests/barriers-routes.test.ts` checks, by a 1 m pathfinding walk over the collision, that every Campus Dash checkpoint is reachable from the spawn, the Lower Field and each other, and that the Roddick Gates, the major stairs, the sled starts, the bike racks and every named place stay reachable.
- Recorded decision (barrier audit): no gate or opening is invented for the Lower Field fence. It is the one barrier that lengthens walks noticeably: removing it saves 45 m to the Arts steps and up to 134 m to cells just behind it, and removing any other run saves 15 m or less. Every checkpoint, sled start, rack and major stair stays reachable, so the detour is accepted until a mapped gap or gate is found. A straight walk from the spawn (holding forward) stops at this fence, 47 m out, so `tools/smoke.ts` starts its Arts walk from a point past the fence's end (`ARTS_RUN_START`) and `tests/barriers-routes.test.ts` repeats that walk.
- A player who already stands inside a mapped wall or fence (a teleport, a dismount, a landing) walks out of it: where a retaining wall backs onto a building the push-out finds no free side, so `sweepCapsule` lets the capsule leave the barrier it overlaps, and the barrier is solid again from the first step that clears it. A walking vault lifts the player by `PLAYER.climbHeight` (1.1 m), so a railing or fence whose top is within that of the feet can be stepped over, on rising ground; anything taller is crossed only by a jump or a bike hop that clears its top. `tests/barriers-traversal.test.ts` checks this on real fences with jumps, double and charge jumps, ledge grabs and a bike.

## Weather, water and seasons

The HUD's time, weather and season become one `Environment` (`src/render/environment.ts`); `applyEnvironment` (`weatherLight.ts`) lights the scene and records the choice, and layers compare `environmentOf(scene)` each frame. Snowy winter dusk is the default and uses the dusk light unchanged. Snow weather outside winter is a dusting.

- Water comes only from `data/water.json`, built by `npm run water:build` from a committed OSM extract; a test checks that it is current. `src/world/water.ts` turns it into shapes (fountain outlines; streams as ribbons of the drawn half width) that both the layer and `FootprintCollision` read. `waterAt` returns the body over a point; the shapes are barrier-like prisms (`water` flag) that block the player, bike, sled and snowballs, rims stay walkable, and a capsule already inside is pushed out through the nearest shore. `teleportPlayer` lands on the nearest dry spot within 30 m; share-link snapping, `callBike` and Campus Dash refuse water. Reachability: `tests/water-collision.test.ts`.
- Grass is drawn where the pack maps green areas, in seasons without snow. `Look.setTreadSamples(samples)` takes ground contacts as `[x, z, strength, ...]`, as `grassTreadUniform` packs them; call it before `Look.update`. A layer that wants them implements `setTreadSamples` and copies what it keeps.

## Winter activities

`src/activities/` holds sledding and snowballs: winter only and offline. `sled.ts` and `snowball.ts` are pure fixed-step simulations over `WorldCollision`; `activities.ts` connects them to input and the HUD, and `main.ts` only steps, draws and resets it. Sled spots (`spots.ts`) are game spots on real terrain, not a statement that sledding is allowed there. Snowballs are never tested against people. Drawing adds at most three calls. Browser check: `npm run build && node tests/activities.browser.ts`.

## Find a building

`src/ui/wayfinding/` is a search over the named buildings and areas in the pack (`places.ts`, accents ignored) and a straight-line waypoint (`navigation.ts`, `wayfinding.ts`): a HUD arrow measured from the camera heading, a beacon on the minimap (an edge arrow when it is off the circle) and on the map, and the distance in metres. It clears on arrival (inside the footprint or within 15 m of it), with the O key (`clearWaypoint`) or a button; P (`findPlace`) opens the search. Both keys are remappable actions. There is no route: the pack's ways are bare polylines (no node ids, junctions along a line are not vertices, building entrances are unknown, steps are not tagged for access), so a route we could call correct cannot be built, and the UI says it is not a safety or accessibility tool. Browser check: `npm run build && node tests/wayfinding.browser.ts`.

`src/ui/share/` is "Share this place". `link.ts` writes and strictly parses the `?at=` code (`1.<x>.<z>.<facing degrees>.<time><weather><season>`, for example `?at=1.-52.18.270.ksw`): whole metres, at most 40 characters of `[0-9a-z.-]`, coordinates clamped to ±100000, a bad facing or environment letter dropped on its own, anything else ignored. `start.ts` snaps the point to the nearest free spot within 40 m using `teleportPlayer` plus `waterAt`, and gives up (normal spawn) when there is none. `share.ts` is the button, the U key (`shareHere`, remappable), the panel with a readonly field, and `readSharedStart`, which applies the time, weather and season through the HUD selects. Touch devices use the Web Share API; elsewhere the clipboard, with a selected field when it is blocked. `?pose=` wins over a link. The link carries no name, outfit or token. Browser check: `npm run build && node tests/share.browser.ts`.

## Photo mode and emotes

Both are offline and sit in new folders with small hooks in `main.ts`. `src/photo/`: the photo key (Y) freezes the player (it counts as an open panel, so the fixed step stops), hides everything but the canvas and opens a dialog with the time of day and weather (it drives the HUD's own selects) and Save. `photoCamera.ts` wraps `OrbitCamera.place`, so the eye gets the game camera's wall and ground clearance at any tilt, height (+4.5 m to -1 m) and distance (1.6 to 16 m), and the point looked at stays under ceilings; `tests/photo-camera.test.ts` fuzzes it on the real campus. Save draws one frame, enlarges the canvas by a whole number to at least 1080 px (pixel look kept) and writes the credit line "Map data (c) OpenStreetMap contributors (ODbL)" on the picture. Escape always leaves, in the capture phase so it never opens Settings as well.

`src/emotes/`: wave, cheer, sit and (winter, level open ground only) a snow angel, keys 1-4. The walker keeps being simulated, so any movement, jump, ride or snowball ends an emote at once. Poses are `render/character/emotePose.ts`, laid over the animator's clip in `character.ts`; lying down uses the figure's `Seat` tilt. A snow angel held for 1.6 s leaves an imprint (`imprints.ts`, drawn by the `snowAngels` layer, one draw call, fades after four minutes and is cleared when the snow goes). Reduced motion holds every pose still and skips the slow lying down. Browser check: `npm run build && node tests/photo-emotes.browser.ts`.

## Not built yet

- Swimming: water is solid, there is no wading or swimming.
- Interiors, walkable arches and passages in ordinary buildings, entrances taken from data, handrails on stairs OSM does not tag, and a route planner (the waypoint is a straight line).
- The outer terrain pack is built and validated but the app does not load or draw it.
- Online features have no public deployment, moderation tooling beyond the local CLI, or final policies (`docs/policy/` is drafts).
- Verified height and datum accuracy, and a performance budget: see the README's Known inaccuracies.
