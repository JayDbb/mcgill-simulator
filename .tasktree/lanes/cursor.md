# Cursor seat log

Append-only. Cursor writes this file. Codex reads it and does not edit it.

## Open contract

- **Brik / WorldCollision:** `FEAT-103.5` step-up and climb need `surfaceHeight(x, z, fromY)` to return walkable solid tops (curbs, stairs, roofs) when `fromY` is at or above that top within ground snap. `FootprintCollision` currently returns terrain only, so step-up works in unit mocks but not on the real pack. Interface already allows this — implementation is world-lane. No type change requested.

## Fulfilled for Codex

- `teleportPlayer(state, x, z, collision, bounds)` — snaps to `surfaceHeight`, rejects out-of-bounds / under-solid (sky raycast hits above surface) / no headroom / capsule overlap; resets vertical speed and grounds. See `src/player/controller.ts`.
- `PlayerState.rideAvailable` / `mounted` + `withRideAvailability` / `mountBike` / `dismountBike` / `callBike` in `src/player/ride.ts`. Hop is `BikeIntent.hop`. Ride prompt UI remains Codex.
- `PlayerState.anim: AnimClip` including `bike` for FEAT-205.1.

## Log

- 2026-12-01T04:01Z cursor seat start. Pulled d9d0080. Author env JayDbb. Will claim FEAT-103.4 next.
- 2026-12-01T04:05Z claimed FEAT-103.4 (8284238). Hardening stepPlayer axis clamp; adding tests/player-movement.test.ts.
- 2026-12-01T04:08Z FEAT-103.4 reviewer APPROVE → [Q]. Next: claim FEAT-103.5.
- 2026-12-01T04:05Z FEAT-103.5 reviewer APPROVE → [Q]. Contract note for Brik surfaceHeight tops. Next FEAT-103.6.
- 2026-12-01T04:06Z FEAT-103.6 reviewer APPROVE → [Q]. Saw Codex teleportPlayer request; implementing next.
- 2026-12-01T04:07Z teleportPlayer reviewer APPROVE; pushed for Codex FEAT-105.5.
- 2026-12-01T04:08Z FEAT-103.7 reviewer APPROVE → [Q]. AnimClip exported for Codex/FEAT-205.1.
- 2026-12-01T04:09Z FEAT-103.1 reviewer APPROVE → [Q]. Spatial indexes stay with Brik/FEAT-103.2.
- 2026-12-01T04:10Z FEAT-103.3 reviewer APPROVE → [Q]. FEAT-103.2 remains Brik. Next FEAT-207.1 / FEAT-202.
- 2026-12-01T04:11Z FEAT-207.1 decision+code APPROVE → [Q]. Next FEAT-202 bike physics.
- 2026-12-01T04:12Z FEAT-202.1 reviewer APPROVE → [Q]. Claiming FEAT-202.2 next.
- 2026-12-01T04:13Z FEAT-202.2 reviewer APPROVE → [Q]. Next water check + ride flag.
- 2026-12-01T04:14Z FEAT-202.3 reviewer APPROVE → [Q].
- 2026-12-01T04:15Z FEAT-202.4 reviewer APPROVE → [Q]. Codex wires Ride prompt from rideAvailable.
- 2026-12-01T04:16Z FEAT-205.1 reviewer APPROVE → [Q] (clip exposure).
- 2026-12-01T04:17Z FEAT-202.5 reviewer APPROVE → [Q]. Phase 1–2 Cursor physics queue clear except Brik FEAT-103.2.
- 2026-12-01T04:17Z FEAT-301.2 reviewer APPROVE → [Q]. Next FEAT-301.3 plausibility.
- 2026-12-01T04:18Z FEAT-301.3 reviewer APPROVE → [Q]. Cursor Phase 3 stretch done. Phase 4 Fun Mode physics still open.
- 2026-12-01T04:19Z FEAT-401.4 reviewer APPROVE → [Q].


## Session report (2026-12-01T04:19Z)

### Completed this session (all [Q] ahead of REL-001 / later gates)
- FEAT-103.1, .3, .4, .5, .6, .7 (consumer / fixed-step / locomotion / ceilings / anim)
- FEAT-202.1–.5 bicycle physics (prompt UI is Codex)
- FEAT-205.1 clip exposure (Codex draws)
- FEAT-207.1 Campus Dash checkpoint decision + reachability
- FEAT-301.2 pose codec, FEAT-301.3 plausibility
- FEAT-401.4 double jump
- Codex contract: teleportPlayer, rideAvailable/mount/call, AnimClip, grass tread samples

### Checks
- Final `npm run check` — 88 tests, pack OK, build OK (re-run after FEAT-401.4)

### Blocked / waiting
- FEAT-103.2 simplified collision meshes — Brik (world). Cursor open contract: surfaceHeight solid tops for real-pack step-up.
- Brik was active on terrain (DATA-001/002) within the last 30 minutes — no takeover.
- REL-001 / TEST-101 / REL-201 parents — Codex/Brik gates; Cursor children wait as [Q].

### Still startable (Phase 4 stretch physics)
- FEAT-401.2 web swing/zip, .3 wall run, .5 glider physics, .6 ledge grab, .7 charge jump, .8 roll/ability anims (physics)
- FEAT-402.2 Fun tag movement validation

### Unverified / notes
- Real-pack step-up/climb needs Brik surfaceHeight tops
- FootprintCollision.ceiling/waterAt still null stand-ins
- Double jump needs edge-triggered jump input when Codex wires Fun Mode
- Signing: recent main commits are unsigned (same as Brik); author env JayDbb used; git config not changed
- No OPS-900 additions
- Unpushed: none after this report commit

### Next
Phase 4 Fun Mode physics still startable: FEAT-401.2, .3, .5, .6, .7, .8, FEAT-402.2. FEAT-103.2 waits on active Brik terrain work.
- 2026-12-01T04:21Z Codex dropped out (user request). Stashed incomplete FEAT-401.6. Releasing that claim. Taking over Codex shell tasks; first FEAT-104.5. Will edit Codex paths and append to codex.md while covering.

- 2026-12-01T04:24Z Covering Codex: FEAT-104.5 reviewed [Q]; next FEAT-104.6 sensitivity.

- 2026-12-01T04:25Z Claimed FEAT-104.6 takeover from justin-codex.

- 2026-12-01T04:26Z FEAT-104.6 [Q] pushed next. Next: stalled Codex UX-101 / FEAT-105.

- 2026-12-01T04:27Z Claimed UX-101.3 takeover.

- 2026-12-01T04:30Z UX-101.3 [Q]. Next stalled Codex: UX-101.4/.5/.7, FEAT-105.1/.3.

- 2026-12-01T04:31Z Claimed UX-101.4 takeover.

- 2026-12-01T04:32Z UX-101.4 [Q]. Next UX-101.5 transition/spawn.

- 2026-12-01T04:33Z Claimed UX-101.5 takeover.

- 2026-12-01T04:35Z UX-101.5 [Q]. Next UX-101.7 or FEAT-105.1.

- 2026-12-01T04:36Z Claimed FEAT-105.1 takeover.

- 2026-12-01T04:37Z FEAT-105.1 [Q]. Next FEAT-105.3 full map.

- 2026-12-01T04:38Z Claimed FEAT-105.3 takeover.

- 2026-12-01T04:40Z FEAT-105.3 [Q]. Next UX-101.7 settings sheet.

- 2026-12-01T04:41Z Claimed UX-101.7 takeover.

- 2026-12-01T04:43Z UX-101.7 [Q]. Codex shell claims cleared for UX-101.3–.5/.7 and FEAT-104.5/.6, 105.1/.3. Next: FEAT-105.4 or UX-101.6.

- 2026-12-01T04:44Z Claimed FEAT-105.4.

- 2026-12-01T04:48Z FEAT-105.4 [Q]. Covering Codex: stalled claims cleared. Remaining startable: FEAT-105.2/.5/.6, UX-101.6/.8, UX-102, TEST-101.*.

- 2026-12-01T04:49Z Claimed FEAT-105.5.

- 2026-12-01T04:51Z FEAT-105.5 [Q]. Next remaining Codex Phase1: FEAT-105.2/.6, UX-101.6/.8, UX-102, TEST-101.*.

- 2026-12-01T04:52Z Claimed FEAT-105.2.

## Covering Codex report (2026-12-01T04:54Z)

### Completed [Q] this session (Codex shell cover)
- FEAT-104.5 remapping/Reset Keys/persistence
- FEAT-104.6 camera sensitivity
- UX-101.3 title scene
- UX-101.4 Play collision gate
- UX-101.5 Roddick spawn + title ease
- UX-101.7 settings Controls/Display
- FEAT-105.1 map base raster
- FEAT-105.2 heading-up/north-up minimap
- FEAT-105.3 full map pan/zoom
- FEAT-105.4 markers/place names
- FEAT-105.5 teleport

### Still startable (Codex Phase 1+)
- UX-101.6 HUD time/weather/prompts
- UX-101.8 frame cap / Show FPS (north-up done in 105.2)
- FEAT-105.6 area banners
- UX-102 a11y baseline
- TEST-101.* binding/offline checks
- Wire remaining Display options

### Blocked / waiting
- REL-001 gate keeps Phase1 at [Q]
- FEAT-105.5 used existing teleportPlayer on main
- Brik surfaceHeight tops still open for Cursor physics

### Unpushed
- none after this commit

- 2026-12-01T04:55Z Fixed broken main: npm run data:build after terrain land (pack hash).

- 2026-12-01T04:56Z Claimed UX-101.8.

- 2026-12-01T04:58Z UX-101.8 [Q]. Remaining Codex Phase1: UX-101.6, FEAT-105.6, UX-102, TEST-101.*.

- 2026-12-01T04:59Z Claimed UX-101.6.

## Covering Codex final (2026-12-01T05:02Z)

### [Q] shipped this cover session
FEAT-104.5, 104.6, UX-101.3–.8, FEAT-105.1–.5, pack rebuild after NRCan terrain.

### Still startable
- FEAT-105.6 area banners
- UX-102 a11y baseline
- TEST-101.* (Codex children)
- Cursor Phase4 Fun Mode leftovers (401.2/3/5–8, 402.2) + stashed 401.6

### Notes
- All shell work independently reviewed; REL-001 still gates [Q]→[x]
- Unpushed: none after this commit

- 2026-12-01T05:03Z Claimed FEAT-105.6.

- 2026-12-01T05:05Z FEAT-105.6 [Q]. Codex Phase1 FEAT-105 complete [Q]. Remaining: UX-102, TEST-101.*.

- 2026-12-01T05:06Z Claimed UX-102.1.

- 2026-12-01T05:10Z UX-102.1 [Q]. Cover pause: remaining UX-102.2–.4 and TEST-101.*. Tree clean after push.

- 2026-12-01T05:11Z Claimed UX-102.2.

- 2026-12-01T05:12Z UX-102.2 [Q]. Remaining: UX-102.3/.4, TEST-101.*.

- 2026-12-01T05:13Z Claimed UX-102.3.

- 2026-12-01T05:14Z UX-102.3 [Q]. Remaining: UX-102.4, TEST-101.*.

- 2026-12-01T05:15Z Claimed UX-102.4.

## Covering Codex stop (2026-12-01T05:16Z)

### Shipped [Q] while covering Codex
FEAT-104.5–.6, UX-101.3–.8, FEAT-105.1–.6, UX-102.1–.4, pack rebuild after NRCan terrain.

### Still startable
- TEST-101.1 / .3 / .4 / .6 (Codex); TEST-101.2 is Brik
- Cursor Phase4 Fun Mode leftovers + stashed FEAT-401.6

### Unpushed
none after this commit

- 2026-12-01T05:17Z Claimed TEST-101.1.

- 2026-12-01T05:18Z TEST-101.1 [Q]. Covering Codex: Phase1 shell UX/FEAT-105/UX-102 largely [Q]. Remaining TEST-101.3/.4/.6 (101.2 Brik).

- 2026-12-01T05:19Z Claimed TEST-101.3.

- 2026-12-01T05:21Z TEST-101.3 [Q]. Remaining TEST-101.4/.6 (101.2 Brik).

- 2026-12-01T05:22Z Claimed TEST-101.4.

- 2026-12-01T05:24Z TEST-101.4 [Q]. Next UX-101.9 title camera clip (Brik journal). Remaining TEST-101.6.

- 2026-12-01T05:25Z Claimed UX-101.9.

- 2026-12-01T05:28Z UX-101.9 [Q]. Outdoor title shots + roof-lift clearance (0/1470 inside, Arts pull 0). Next TEST-101.6.

- 2026-12-01T05:29Z Claiming TEST-101.6 exit route evidence (Codex cover).

- 2026-12-01T06:16Z TEST-101.6 [Q]. 600s exit route 0 inside / 0 fallthrough / 0 long>100ms. Codex Phase1 test children done except Brik 101.2. Next FEAT-103.8.

- 2026-12-01T06:17Z Claiming FEAT-103.8 uphill slope limit.

- 2026-12-01T06:19Z FEAT-103.8 [Q]. maxWalkSlope=1 blocks gradient~4; gentle slopes + step/climb OK.

- 2026-12-01T06:19Z Claiming FEAT-106.1 day/dusk/night lighting (Codex cover).

- 2026-12-01T06:20Z FEAT-106.1 [Q]. Day/dusk/night applyLighting wired to HUD. Next FEAT-106.2.

- 2026-12-01T06:21Z Claiming FEAT-106.2 shadows and building lights.

- 2026-12-01T06:22Z FEAT-106.2 [Q]. Sun shadows + landmark PointLights by time. Next FEAT-106.3.

- 2026-12-01T06:22Z Claiming FEAT-106.3 post-processing Medium/High.

- 2026-12-01T06:24Z FEAT-106.3 [Q]. Quality Low/Med/High; EffectComposer on Med/High. Codex cover continuing FEAT-106.4 next.

- 2026-12-01T06:25Z Claiming FEAT-106.4 pixel budgets / Auto quality.

- 2026-12-01T06:26Z FEAT-106.4 [Q]. Auto quality + DPR caps + shadow cadence. Next FEAT-106.5.

- 2026-12-01T06:27Z Claiming FEAT-106.5 context-loss Low fallback.

- 2026-12-01T06:28Z FEAT-106.5 [Q]. Context-loss marker forces Low; restore path applies Low. Next FEAT-106.6.

- 2026-12-01T06:28Z Claiming FEAT-106.6 idle/unfocused throttle.

- 2026-12-01T06:29Z FEAT-106.6 [Q]. Unfocused/hidden tabs cap at 30 fps. FEAT-106 children all [Q]. Remaining Codex: PERF-101.*; Cursor Phase4 + stash 401.6; TEST-101.2 Brik.

- 2026-12-01T06:29Z Codex FEAT-106 cleared. Next startable: PERF-101.*; Cursor Phase4 (401.2/3/5–8, 402.2) + stash 401.6; TEST-101.2 remains Brik.

- 2026-12-01T06:30Z Claiming PERF-101.1 baseline machine #decision.

- 2026-12-01T06:31Z PERF-101.1 [Q]. Baseline = Apple M5 MBA (decision APPROVE).

- 2026-12-01T06:46Z Claiming PERF-101.2 (stages already in tree; verifying).

- 2026-12-01T06:47Z PERF-101.2 [Q]. Five MVP stages marked. Next PERF-101.3 overlay metrics / Cursor Phase4.

- 2026-12-01T11:42Z Claiming TEST-502.6 Roddick Gates dash coordinate fix.

- 2026-12-01T11:43Z TEST-502.6 [Q]. Roddick approach ~24 m from gates (was ~170 m). Next TEST-502.1 bike wiring.

- 2026-12-01T11:44Z Claiming TEST-502.1 bicycle mount/call/ride wiring.

- 2026-12-01T11:50Z TEST-502.1 [Q]. E/B mount-call-ride wired; one-draw bike mesh; smoke passed; reviewer APPROVE.

- 2026-12-01T11:51Z TEST-502.2 blocked: snow footprints already run via look.update(focus); grassTreadUniform needs a Brik hook on ground/grass (FEAT-204.6) or footprints accepting tread samples. Request: expose `Look.setTreadSamples(Float32Array)` or ground material uniform upload. Skipping until that lands. Claiming TEST-502.3.

- 2026-12-01T11:54Z TEST-502.3 [Q]. H start / hold-abandon / any-order capture / HUD + markers + history; smoke passed; reviewer APPROVE.

- 2026-12-01T11:55Z Claiming TEST-502.4 unreachable-[Q] inventory.

- 2026-12-01T11:56Z TEST-502.4 [Q]. Inventory in integration.md; children .4.1 tread, .4.2 anim/ART-109, .4.3 Fun switch.

- 2026-12-01T11:57Z Claiming TEST-502.5 Phase 3 wait note for poseCodec/plausibility.

- 2026-12-01T11:58Z TEST-502.5 [Q]. Phase 3 wait recorded in multiplayer.md and integration.md.

- 2026-12-01T11:59Z ART-110.1 [B]: smoke expects #debug visible then Backquote hides it; cannot edit tools/smoke.ts. Needs TEST-501 smoke update (open with Backquote, then assert hide). Claiming ART-110.2.

- 2026-12-01T12:00Z ART-110.2 [Q]. Compact fading help; check+smoke; reviewer APPROVE.

- 2026-12-01T12:02Z Claiming ART-110.3 area banner / time readout style.

- 2026-12-01T12:04Z ART-110.3 [Q]. Heure bleue HUD tokens + area/time restyle; check+smoke; reviewer APPROVE.

- 2026-12-01T12:05Z Claiming ART-110.4 collapsed credits control.

- 2026-12-01T12:07Z ART-110.4 [Q]. Collapsed credits; map attribution always visible; check+smoke; reviewer APPROVE. ART-110.5 skipped until ART-108 [x].

- 2026-12-01T12:08Z Claiming FEAT-207.2–.4 (wired via TEST-502.3; marking after review).

- 2026-12-01T12:09Z FEAT-207.2–.4 [Q]. Covered by TEST-502.3 wiring; reviewer APPROVE; REL-001 still blocks [x].

- 2026-12-01T12:09Z Claiming FEAT-203.1 camera presets.

- 2026-12-01T12:12Z FEAT-203.1–.2 [Q]. F presets, Q shoulder, V first-person; check+smoke; reviewer APPROVE.

- 2026-12-01T12:13Z Reclaiming ART-110.1: smoke now supports hidden-by-default debug (a1e8d07).

- 2026-12-01T12:15Z ART-110.1 [Q]. Debug hidden by default; smoke opens with Backquote; reviewer APPROVE.

- 2026-12-01T12:15Z Claiming FEAT-206.1 touch stick/jump/bike buttons.

- 2026-12-01T12:20Z FEAT-206.1 [Q]. Coarse stick/jump/bike; check+smoke; reviewer APPROVE.

- 2026-12-01T12:21Z Claiming FEAT-206.2 drag look and pinch zoom.

- 2026-12-01T12:24Z FEAT-206.2 [Q]. Drag look + pinch zoom; check+smoke; reviewer APPROVE.

- 2026-12-01T12:30Z Claiming FEAT-206.3 mobile HUD / safe areas / minimap size.

- 2026-12-01T12:33Z FEAT-206.3 [Q]. Mobile minimap 108/132 + safe-area touch layout; reviewer APPROVE.

- 2026-12-01T12:34Z Claiming FEAT-206.4 mobile viewport / touch emulation checks.

- 2026-12-01T12:35Z FEAT-206.4 [Q]. Mobile emulation: touch-hud + 108px minimap; screenshot artifacts/feat-206-4-mobile.png.

- 2026-12-01T12:36Z Claiming UX-201.2 high contrast / non-colour cues.

- 2026-12-01T12:43Z UX-201.2 [Q]. High contrast setting + non-colour cues; check+smoke; reviewer APPROVE.

- 2026-12-01T12:46Z Claiming FEAT-401.6; trying stash wip-feat-401.6-ledge-grab.

- 2026-12-01T12:47Z FEAT-401.6 stash conflicts in controller.ts; left stash untouched and skipped per instructions.

- 2026-12-01T12:48Z Claiming FEAT-401.7 charge jump (physics).

- 2026-12-01T12:50Z FEAT-401.7 [Q]. Charge jump physics; ability off by default; check+smoke; reviewer APPROVE.

- 2026-12-01T13:02Z Claiming FEAT-401.3 wall run physics.

- 2026-12-01T13:45Z FEAT-401.3 implementation ready: wallrun mode + kick-off in controller/poseCodec; tests green; check+smoke passed; awaiting independent reviewer.

- 2026-12-01T13:48Z FEAT-401.3 [Q]. Wall run + kick-off physics; ability off by default; check+smoke; reviewer APPROVE.

- 2026-12-01T13:50Z Claiming FEAT-401.2 web swing and zip physics.

- 2026-12-01T13:55Z FEAT-401.2 [Q]. Web swing + zip physics; ability off by default; check+smoke; reviewer APPROVE.

- 2026-12-01T13:55Z Claiming FEAT-401.8 roll and ability animations.

- 2026-12-01T13:57Z Lane request (Brik/render): dedicated AnimClip poses for `roll`, `wallrun`, and `swing` in `src/render/character/pose.ts`. Physics currently uses stand-ins (`land`/`run`/`jump`) so we do not widen AnimClip without render cases.

- 2026-12-01T14:00Z FEAT-401.8 [Q]. Roll physics + ability anim stand-ins; check+smoke; reviewer APPROVE.

- 2026-12-01T14:01Z Claiming FEAT-402.2 Fun tag movement validation (client; server hook requested).

- 2026-12-01T14:02Z Lane request (server): call `checkFunMovementPlausibility` from `src/player/plausibility.ts` when a tag session has `fun: true`. This lane cannot edit `server/`.

- 2026-12-01T14:04Z FEAT-402.2 [Q]. Fun movement plausibility helper; check+smoke; reviewer APPROVE; server wiring lane-requested.

- 2026-12-01T14:04Z Claiming ART-111.1 ambient walking students.

- 2026-12-01T14:05Z Lane request (tools/smoke): raise DRAW_LIMIT by +2 (ambient + steam InstancedMeshes). Until then life enables with `?life=1` so default smoke stays at 57.

- 2026-12-01T14:10Z ART-111.1 [x]. Ambient path walkers + life view; ?life=1 gate; check+smoke; reviewer APPROVE.

- 2026-12-01T14:11Z Claiming ART-111.2 squirrels and ART-111.4 density setting.

- 2026-12-01T14:19Z ART-111.2 + ART-111.4 [x]. Squirrels flee; lifeDensity setting; check+smoke; reviewer APPROVE.

- 2026-12-01T14:19Z Claiming ART-111.3 winter steam vents.

- 2026-12-01T14:24Z ART-111.3 [x]. Winter steam vents; check+smoke; reviewer APPROVE. ART-111 parent left open.

- 2026-12-01T14:24Z Claiming ART-112.1–.4 ambient sound (procedural originals).

- 2026-12-01T14:28Z ART-112.1–.4 [x]. Procedural ambient audio + provenance; check+smoke; reviewer APPROVE. ART-112 parent left open.

- 2026-12-01T14:28Z Claiming TEST-503.1–.4 for justin-cursor [Q] sweep only.

- 2026-12-01T14:31Z TEST-503.1–.4 [x]. justin-cursor [Q] sweep; no reopens; check+smoke; reviewer APPROVE. Parent left open.

- 2026-12-01T14:31Z Claiming DOC-501.1–.3 handoff.

- 2026-12-01T14:32Z DOC-501.1–.3 [x]. Journal line, README controls, session report. Parent left open. Ordered task list exhausted for this seat.

- 2026-12-01T15:05Z Claiming parent closes: TEST-503, ART-111, ART-112 (children already [x]).

- 2026-12-01T15:06Z Claiming FEAT-401.6 ledge grab. Stash wip-feat-401.6 conflicts with current controller; writing fresh physics. Codex.md: teleportPlayer already on main; no new field requests.

- 2026-12-01T15:08Z TEST-503, ART-111, ART-112 parents [x]. Children already [x]; check exit 0; independent reviewer APPROVE.

- 2026-12-01T15:08Z FEAT-401.6 [Q]. ledgeGrab hang/mount/release; poseCodec hang→climb; tests/player-ledge-grab; check exit 0; reviewer APPROVE. Codex.md: no new field requests (teleportPlayer already on main). TEST-502.2 still waiting on FEAT-204.6 [I] brik.

- 2026-12-01T15:09Z Stop: TEST-503/ART-111/ART-112 [x], FEAT-401.6 [Q] pushed (bcaed6f). Codex fields: none open. TEST-502.2 blocked on FEAT-204.6 [I] brik grass-tread hook. No further justin-cursor tasks startable in this seat.

- 2026-12-01T16:13Z Codex usage-limited; taking over remaining Codex list as justin-cursor. First: finish uncommitted UX-201.5 (do not discard).

- 2026-12-01T16:18Z UX-201.5 [Q]. Main-menu return + menu/play memory browser test (20 cycles); check+smoke; reviewer APPROVE. Claiming ART-110 parent close.

- 2026-12-01T16:18Z Claiming FEAT-401.1 Fun Mode registry/switch/bindings.

- 2026-12-01T16:22Z ART-110 parent [x]. Children [x]; check+smoke; reviewer APPROVE.

- 2026-12-01T16:23Z FEAT-401.1 [Q]. Fun tab, master switch, ability registry, bindings; check+smoke; reviewer APPROVE. Next FEAT-401.9.

- 2026-12-01T16:24Z Claiming FEAT-401.9 conditional touch buttons.

- 2026-12-01T16:28Z FEAT-401.9 [Q]. Conditional swing/glider touch buttons; check+smoke; reviewer APPROVE.

- 2026-12-01T16:28Z Claiming FEAT-402.1 separate Fun Dash boards.

- 2026-12-01T16:32Z FEAT-402.1 [Q]. Local Fun/Regular Dash boards; online Fun board needs server. check+smoke; reviewer APPROVE. Claiming TEST-501.2–.5 next; FEAT-205.2 body/hair needs Brik render hooks.

- 2026-12-01T16:32Z Claiming TEST-501.2–.5 (leave .1 [R]).

- 2026-12-01T16:34Z Claiming FEAT-205.2–.4. Body/top/hair mesh variants need Brik hooks in src/render/character (cannot edit render). Will ship name + coat clothing + look code/persistence/rebuild preview in ui/main.

- 2026-12-01T16:34Z Re-claiming FEAT-205.2–.4 (prior claim commit missed status lines). Body/top/hair mesh variants need Brik src/render hooks.

- 2026-12-01T16:35Z TEST-501.2 [Q], .3–.5 [x]. CI smoke/Chrome+xvfb; verify; ci:confirm; pack:identity. Reviewer APPROVE. .1 left [R].

- 2026-12-01T16:42Z FEAT-205.2 [B] (body/top/hair need Brik render hooks). FEAT-205.3–.4 [Q] Character tab name/look/coat preview; check+smoke; reviewer APPROVE.
- 2026-12-01T16:42Z Lane request (Brik/render): Character.setOutfit / body+top+hair mesh variants for FEAT-205.2 SPEC §7.3.
- 2026-12-01T16:42Z Stop: Codex takeover list done or blocked. Open: TEST-501.1 [R], TEST-501.2 [Q] awaiting first CI smoke, TEST-502.2/.4.1 wait FEAT-204.6, FEAT-205.2 [B] on Brik. REL-001 still holds FEAT/UX at [Q].

- 2026-12-01T16:59Z Follow-up: confirm-ci resolves short SHAs; CI smoke on 9ff318f/c99ff98 hung in Smoke step — switch CI to apt google-chrome-stable + 20m smoke timeout (cannot edit tools/smoke.ts).

- 2026-12-01T17:48Z TEST-501.2 still [Q]: latest origin/main CI Smoke still in_progress (no loop). Run: https://github.com/JayDbb/mcgill-simulator/actions/runs/46705375425

- 2026-12-01T17:48Z Claiming TEST-502.2, TEST-502.4.1 (Look.setTreadSamples wired from main), TEST-502.4.3 (Fun Mode → doubleJump).

- 2026-12-01T17:49Z TEST-502.2 + TEST-502.4.1 [x]. main calls look.setTreadSamples(grassTreadUniform); reviewer APPROVE. TEST-502.4.3 [x]. Fun Mode → toPlayerAbilities.doubleJump; FEAT-401.1 [Q]; reviewer APPROVE. TEST-501.2 left [Q] (CI Smoke still running at check time). FEAT-205.2 left [B]; TEST-501.1 left [R].

- 2026-12-01T18:01Z Codex stopped; claiming FEAT-301.1/.4/.5/.6 multiplayer client shell (pose/reconnect/interp/pool/Online tab). Social stays off by default. Leaving SEC-303 to Brik.

## Blocked / needs Brik

- Lane request (Brik/render): deployable glider mesh under `src/render/` for FEAT-401.5 (physics shipped without mesh).
- FEAT-304 stretch: server-observed checkpoint crossings / one-use completion proof so `/api/hop` can reject fabricated-but-plausible complete runs. Current HopLeaderboard already rejects malformed, stale, incomplete, too-fast, and inconsistent submissions.
- FEAT-305 stretch: continuous `tagit`/`tagover` heartbeat fan-out from authoritative poses. Basic `tagask`/`tagyes`/`tagno`/`tagquit` + TagArena already live in `server/gateway.ts`.
- FEAT-302 stretch: apply block/mute filtering on WS chat fan-out (say/g already dispatch from gateway using last pose distance for nearby).

- 2026-12-01T18:03Z Claiming FEAT-302.1–.4, FEAT-303.1–.4, FEAT-304.1–.3, FEAT-305.1–.3, TEST-301.1–.2, FEAT-401.5. TEST-502.4.2 [x]: ART-109 character already driven from PlayerState.anim (no render edit).

- 2026-12-01T18:07Z FEAT-301.1/.4/.5/.6, FEAT-302–305, TEST-301.1–.2, FEAT-401.5 → [Q]. Glider mesh still requested from Brik. Parents left open (REL-001). FEAT-205.2 [B], TEST-501.1 [R], TEST-501.2 [Q] unchanged.

- 2026-12-01T18:09Z FEAT-301 review follow-up: interpolate remotes, pool=120, hide failed title count. Restored gateway chat/tag (TagArena) after a stray edit dropped it.

- 2026-12-01T18:10Z Reconciled [social foundations](580055d0) follow-up: no further code; lane notes corrected (WS chat/tag already in gateway; realtimeSocial.ts not used). Remaining Brik items are glider mesh + hop proof / tag heartbeat / chat mute filter stretches.

- 2026-12-01T20:17Z TEST-501.2 still [Q]: latest origin/main CI (HEAD 58275d5) in_progress — Smoke not finished (no loop). Run: https://github.com/JayDbb/mcgill-simulator/actions/runs/46735314626
- 2026-12-01T20:17Z FEAT-205.2 left [B]: no Character.setOutfit / body+top+hair mesh variants on origin/main (createCharacter still coat OutfitName only). Cannot edit src/render/. TEST-501.1 left untouched.

- 2026-12-01T20:30Z TEST-501.1 [x]. Reviewed Brik a5bb4bf filter (SwiftShader+warning+anchored STALL only). `npm test -- tests/tools-console-filter.test.ts` 24/24; `npm run smoke` exit 0 (log /tmp/smoke-5011.log). Unrelated warnings still reported. Did not rewrite filter.
- 2026-12-01T20:30Z TEST-501.2 still [Q]: once-check of https://github.com/JayDbb/mcgill-simulator/actions/runs/46735314626 — Smoke still in_progress (no loop). FEAT-205.2 left [B].

- 2026-12-02T04:41Z INF-306 [Q]. Railway Postgres adapter + schema on boot; SQLite local/CI; `server:start` serves dist + WS; empty env.example; attach notes. No Railway account, no deploy, social off, loopback stays. Reviewer: tests/server-host-ready + server-security/storage.
- 2026-12-02T04:41Z FEAT-215 claimed (owner brief said FEAT-214; water collision already holds that id). Starting .1 inventory + Molson north-bound prep.
- 2026-12-02T05:30Z FEAT-215 progress: Molson north bound + pack rebuilt; Molson field, Lower Field, Burnside, James, Strathcona Music, Wong hand meshes pushed; Commons refs recorded; recognition reviewers running. No [Q] until reviewer APPROVE. Sculptures need a dedicated Overpass pull. Next generic: Stewart Biology / Ferrier / McConnell.
- 2026-12-02T05:36Z FEAT-215 continued: McConnell Engineering, Queen Victoria statue (+ sculpture inventory from Overpass), McIntyre face variation. Reviewers still pending for [Q]. Next: Stewart Biology / Ferrier if Commons refs exist; else keep improving named heroes (.2).

- 2026-12-02T05:40Z FEAT-215 continued: Duff Medical, Trottier; many recognition reviews pending. INF-306 done. Next: process reviewer APPROVE/REJECT then Stewart Biology/Ferrier if refs appear, else keep improving named heroes.
- 2026-12-02T06:00Z FEAT-215: Molson/Lower Field/Burnside/James recognition APPROVE → [Q]. Reject fixes: Music+RVC Sherbrooke portico (was behind RVC brick), Wong L-plaza canopy, Victoria compact bronze, McIntyre deeper piers, Duff copper/crow-steps, Schulich grey arched porch + pose. Re-review shots in artifacts/recognition-rereview.
- 2026-12-02T06:05Z FEAT-215.6: Otto Maass Chemistry hand-built (Commons refs recorded). Re-reviewers running for Music/Wong/Victoria/McIntyre/Duff/Schulich/Trottier/McConnell/Maass. Next Commons-backed generic: Macdonald-Harrington or Birks.
- 2026-12-02T06:35Z FEAT-215: Victoria + Trottier recognition APPROVE → [Q]. Wong REJECT (flat façade) → move canopy to true L re-entrant [-244.3,-333.8]. Duff REJECT (brick read) → greystone + copper atlas, closer SE pose. Birks porch/hip still awaiting fresh review.
- 2026-12-02T07:00Z FEAT-215: Wong / Duff / Birks recognition APPROVE → [Q]. Hand-building Brown Student Services (Commons CC0 refs recorded).
- 2026-12-02T07:05Z FEAT-215: Brown recognition APPROVE → [Q]. Next Commons-backed generic or sculpture.
- 2026-12-02T07:10Z FEAT-215.6: Elizabeth Wirth Music Building hand-built (Commons refs recorded); recognition reviewer launched.
- 2026-12-02T07:15Z FEAT-215: Wirth recognition APPROVE → [Q] (after east-pose + glass-wing fix). Next sculpture or Commons-backed generic.
- 2026-12-02T07:25Z FEAT-215.4: The Falcon recognition APPROVE → [Q]. Next sculpture (James McGill / Three Graces) or hero fidelity (.2).
- 2026-12-02T07:40Z FEAT-215.4: Three Graces / Friendship Fountain hand-built (Commons refs + GPS); pose `ai`. Recognition reviewer pending.
- 2026-12-02T07:45Z FEAT-215.4: Three Graces recognition APPROVE → [Q]. Next: Adams Building or Tomlinson / Sports Complex.
- 2026-12-02T07:50Z FEAT-215.6: Frank Dawson Adams Building hand-built (Commons CC BY-SA 4.0); pose `aj`. Recognition reviewer pending.
- 2026-12-02T07:55Z FEAT-215.6: Adams recognition APPROVE → [Q]. Next: Sports Complex / Tomlinson or James McGill statue.
- 2026-12-02T08:00Z FEAT-215.4: James McGill statue hand-built (Commons GPS); pose `ak`. Recognition reviewer pending.
- 2026-12-02T08:05Z FEAT-215.4: James McGill recognition APPROVE → [Q]. Next: Sports Complex / Tomlinson Fieldhouse.
- 2026-12-02T08:10Z FEAT-215.6: Skipped Tomlinson duplicate — `currie.ts` already replaces way/28994383 on main. Next: Bronfman or hero fidelity (.2).
- 2026-12-02T08:20Z FEAT-215.6: Bronfman / Desautels hand-built (Commons garden flank; no logo gateway); pose `al`. Recognition reviewer pending.
- 2026-12-02T08:25Z FEAT-215.6: Bronfman REJECT (horizontal ribbons) → deep vertical piers + recessed bays; re-review pending.
- 2026-12-02T08:30Z FEAT-215.6: Bronfman recognition APPROVE → [Q]. Next: Purvis Hall or hero fidelity (.2).
- 2026-12-02T08:35Z FEAT-215.6: Purvis Hall hand-built (Commons CC BY-SA 3.0); pose `am`. Recognition reviewer pending.
- 2026-12-02T08:40Z FEAT-215.6: Purvis recognition APPROVE → [Q]. Next: Commons-backed generic outside swarm list, or hero .2.
- 2026-12-02T08:45Z FEAT-215.6: Wilson Hall hand-built (Commons CC BY-SA 3.0); pose `an`. Recognition reviewer pending.
- 2026-12-02T08:50Z FEAT-215.6: Wilson REJECT (wrong face / flat eave) → remove roof lid, exaggerate twin gables + bay, head-on pose; re-review pending.
- 2026-12-02T08:55Z FEAT-215.6: Wilson recognition APPROVE → [Q]. Next: Chancellor Day Hall.
- 2026-12-02T09:00Z FEAT-215.6: Chancellor Day Hall hand-built (Commons CC BY-SA); pose `ao`. Recognition reviewer pending.
- 2026-12-02T09:05Z FEAT-215.6: Chancellor Day REJECT (clipped pose) → corner turrets on FRONT, stairs, pullback pose; re-review pending.
- 2026-12-02T09:10Z FEAT-215.6: Chancellor Day recognition APPROVE → [Q]. Next: Hosmer House.
- 2026-12-02T09:15Z FEAT-215.6: Hosmer House hand-built (Commons CC BY-SA 3.0); pose `ap`. Recognition reviewer pending.
- 2026-12-02T09:20Z FEAT-215.6: Hosmer recognition APPROVE → [Q]. Next: Thomson House.
- 2026-12-02T09:25Z FEAT-215.6: Thomson House hand-built (Commons CC BY-SA 3.0); pose `aq`. Recognition reviewer pending.
- 2026-12-02T09:30Z FEAT-215.6: Thomson REJECT (no stoop/door) → three-bay portal + raised stoop; close pose; re-review pending.
- 2026-12-02T09:35Z FEAT-215.6: Thomson recognition APPROVE → [Q]. Next: FEAT-215.2 heroes (Gates first).
- 2026-12-02T09:40Z FEAT-215.2: Roddick Gates recognition reviewer launched (pose `gates`); mesh unchanged pending APPROVE/REJECT.
- 2026-12-02T09:45Z FEAT-215.2: Roddick Gates recognition APPROVE → [Q]. Next: Arts Building (pose `a`).
- 2026-12-02T09:55Z FEAT-215.2: Arts Building recognition APPROVE → [Q]. Next: Redpath Museum (pose `e`).
- 2026-12-02T10:00Z FEAT-215.2: Redpath Museum recognition APPROVE → [Q]. Next: libraries (pose `g` McLennan).
- 2026-12-02T10:05Z FEAT-215.2: Libraries (McLennan) recognition APPROVE → [Q]. Next: Leacock (pose `f`).
- 2026-12-02T10:10Z FEAT-215.2: Leacock recognition APPROVE → [Q]. Heroes done. Remodelling Faculty Club from Baumgarten Commons (pose `ar`).
- 2026-12-02T10:20Z FEAT-215.6: Faculty Club recognition APPROVE → [Q]. Hand-building Pulp & Paper Research Centre (Commons CC BY-SA 4.0; pose `as`).

- 2026-12-02T10:30Z FEAT-215.6: Pulp & Paper REJECT (rect ground openings) → fat arched ground floor; re-review pose `as`.
- 2026-12-02T10:35Z FEAT-215.6: Pulp & Paper recognition APPROVE → [Q]. Next: Charles Meredith House (Commons).

- 2026-12-02T10:40Z FEAT-215.6: Charles Meredith House hand-built (Commons CC BY-SA 3.0); pose `at` recognition pending.
- 2026-12-02T10:45Z FEAT-215.6: Meredith House recognition APPROVE → [Q]. Next: Davis House (Commons).

- 2026-12-02T10:50Z FEAT-215.6: Davis House hand-built (Commons CC BY-SA 3.0); triangle budget 255k; pose `au` recognition pending.
- 2026-12-02T10:55Z FEAT-215.6: Davis House recognition APPROVE → [Q]. Next: Duggan House (Commons).

- 2026-12-02T11:00Z FEAT-215.6: Duggan House hand-built (Commons CC BY-SA 3.0); pose `av` recognition pending.
- 2026-12-02T11:05Z FEAT-215.6: Duggan House recognition APPROVE → [Q]. Hand-building Rabinovitch House (pose `aw`).

- 2026-12-02T11:15Z FEAT-215.6: Rabinovitch REJECT (flat façade) → deeper bowed bay + oblique FRONT.out pose; re-review.
- 2026-12-02T11:20Z FEAT-215.6: Rabinovitch recognition APPROVE → [Q]. Next: Alice Graham / Hugessen / Rexford.
- 2026-12-02T11:40Z FEAT-215.6: Alice Graham House hand-built (Commons CC BY-SA 3.0; OSM way/340259952); pose `ax`. REJECT×2 (floating roof / mirrored bay) → rotated frame + solid copper attic + screen-aware bay layout.
- 2026-12-02T11:45Z FEAT-215.6: Alice Graham recognition APPROVE → [Q]. Next: Lady Meredith (Ardvarna) Commons.
- 2026-12-02T12:00Z FEAT-215.6: Lady Meredith House hand-built (Commons CC BY-SA 3.0; OSM way/340257818); pose `ay`. REJECT (z-fight/gables) → clean openings + eave-seated gables.
- 2026-12-02T12:05Z FEAT-215.6: Lady Meredith recognition APPROVE → [Q]. Next: J.K.L. Ross / Seagram / Ludmer Commons.
- 2026-12-02T12:45Z FEAT-215.6: J.K.L. Ross House hand-built (Commons CC BY-SA 3.0; OSM way/121707723); pose `az`. REJECT×n (Peel occluded / blank pavilion) → courtyard face + open portal openings.
- 2026-12-02T12:50Z FEAT-215.6: J.K.L. Ross recognition APPROVE → [Q]. Next: Irving Ludmer / Harrisson Commons.
- 2026-12-02T13:20Z FEAT-215.6: McConnell Arena hand-built (Commons CC BY-SA 3.0; OSM way/30176590); pose `ba`. REJECT×n (pose underground / vault misaligned) → rotated frame + terrain-aware heights.
- 2026-12-02T13:25Z FEAT-215.6: McConnell Arena recognition APPROVE → [Q]. Next: Harrisson / Seagram or review swarm Education/Stewart.

- 2026-12-02T09:05Z FEAT-215.6: Angus–McIntyre Houses recognition APPROVE → [Q]. Next: Harrisson / Seagram / Peterson if Commons.

- 2026-12-02T09:10Z FEAT-215.6: Claiming Sherbrooke 680 (way/372921057) — Commons CC BY-SA 3.0; Seagram/Martlet outside pack bounds; Harrisson GPS overlaps Angus.

- 2026-12-02T09:15Z FEAT-215.6: Sherbrooke 680 recognition APPROVE → [Q] (glass curtain + bronze bands; triangle budget 290k). Next: Neuro / Peoples Church / First Peoples if Commons.

- 2026-12-02T09:20Z FEAT-215.6: Claiming Maison James-Reid-Wilson (way/340253780) — Commons photos; Ludmer missing from pack; Gravel GPS = Thomson already [Q].

- 2026-12-02T09:30Z FEAT-215.6: Maison James-Reid-Wilson recognition APPROVE → [Q] (pink mansard + dormers). Next: Louis-Joseph-Forget if Commons.

- 2026-12-02T09:35Z FEAT-215.6: Claiming Maison Louis-Joseph-Forget (way/340253897) — Commons photos.

- 2026-12-02T09:45Z FEAT-215.6: Maison Louis-Joseph-Forget recognition APPROVE → [Q] (slate mansard + three dormers + bay). Next: Neuro / First Peoples / Peterson if Commons + in pack.

- 2026-12-02T09:50Z FEAT-215.6: Claiming Beatty Hall (way/343727135) — Commons CC BY-SA 4.0 Maison Holt façade. Harrisson GPS overlaps Angus; Ludmer/Seagram still out of reach.

- 2026-12-02T10:05Z FEAT-215.6: Beatty Hall recognition APPROVE → [Q] (columned porch + arched piano nobile + attic colonnade). Next: Hugessen / First Peoples / Neuro if Commons.

- 2026-12-02T10:10Z FEAT-215.6: Claiming Meredith Stables / annex (way/340257871) — Commons CC BY-SA 3.0. Neuro/Genome already on main from Brik.

- 2026-12-02T10:20Z FEAT-215.6: Meredith Stables recognition APPROVE → [Q] (south courtyard mansard dormers + fat gable arch). Next: FACE / Montreal High School (Commons) or other Commons-backed generic.

- 2026-12-02T10:25Z FEAT-215.6: Claiming FACE / Montreal High School (way/80253182) — Commons CC BY-SA 3.0 / 4.0.

- 2026-12-02T10:30Z FEAT-215.6: FACE recognition APPROVE → [Q] (colonnade + pediment + three arches). Next: 1140 Pine / Maude Abbott / other Commons-backed generic.

- 2026-12-02T11:30Z FEAT-215.6: Claiming 1140 Avenue des Pins (relation/19015291) — Commons CC BY-SA 3.0.

- 2026-12-02T11:40Z FEAT-215.6: 1140 Pine recognition APPROVE → [Q] (oriel bay + arch + gable + chimney). Next: Commons-backed generic still a box.

- 2026-12-02T11:45Z FEAT-215.6: Claiming Trottier Space / Maison Adams (way/30176550) — Commons CC BY-SA 4.0.

- 2026-12-02T11:50Z FEAT-215.6: Trottier Space recognition APPROVE → [Q] (greystone mansard + bay + arched entry). Next: La Citadelle / 550 Sherbrooke if Commons.

- 2026-12-02T11:55Z FEAT-215.6: Claiming Residence La Citadelle (way/340072817) — Commons CC BY-SA 4.0.

- 2026-12-02T12:00Z FEAT-215.6: La Citadelle recognition APPROVE → [Q] (white pier-grid tower). Remaining generics lack Commons façade refs.

- 2026-12-02T11:57Z Claimed FEAT-306 + FEAT-215.7/.8/.9.
- 2026-12-02T11:58Z FEAT-306.1–.3 reviewer APPROVE → [Q] (McGill eligibility at sign-in, guest WS poses, chat refuse; offline when social off).
- 2026-12-02T11:58Z FEAT-215.7/.8/.9 reviewer APPROVE → [Q] (Y-plaza cart, goalpost removed, Roddick Gates spawn).

- 2026-12-02T12:08Z UX-203 [x]: ArrowLeft strafes; button focus no longer blocks Input; full map still pans.

- 2026-12-02T12:20Z ART-119.1–.6 [x]: Montréal Collegiate UI shipped; fresh reviewers APPROVE each child; world tokens untouched.

- 2026-12-02T13:30Z Owner opened FEAT-215.13–.17 (Bronfman, Service Point, Armstrong, SSMU, PGSS Thomson House). Not started. Brik told not to take them.
