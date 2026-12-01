# Codex seat log

Append-only. Codex writes this file. Cursor reads it and does not edit it.

## Requests for Cursor

None yet. Ask for a new pure function or field by appending one signature. Then keep working on another owned task. Do not edit `src/player/controller.ts`.

- FEAT-105.5 requests `teleportPlayer(state: PlayerState, x: number, z: number, collision: WorldCollision, bounds: Bounds): PlayerState` from Cursor. Validate the destination, snap to a walkable surface, and reset velocity. Return the original state when the destination cannot be used.
- FEAT-104.1 is queued behind REL-001. Added three unit tests for the existing Explore implementation. Independent review passed `npm run check` and confirmed live production Chrome orbit and wheel zoom at 4.6 m (default), 2.53 m (minimum), and 18.4 m (maximum). The reviewer inspected four screenshots.

- FEAT-104.3 is queued behind REL-001. Production Chrome and a fresh reviewer verified native pointer lock, explicit release, canvas-scoped context menus and drag fallback. Full smoke passed using the native Apple GPU. Physical Escape release remains unverified.

- FEAT-104.4 is queued behind REL-001. Jump and debug now share the movement action dispatcher. A fresh reviewer passed production smoke and verified WASD, arrows, sprint, short-tap jump, modifier handling, form focus, and blur cleanup. Map and settings actions will be wired with their panels.

- UX-101.1 is queued behind REL-001. Independent production smoke and visual review passed at desktop and mobile sizes. Opaque fallback text measured at least 10.12:1 contrast, and keyboard focus remained visible.

- FEAT-104.2 is queued behind REL-001. Added aspect-aware, pitch-aligned near-plane corner rays. A fresh reviewer reproduced a real-pack corner clip before the change and verified clearance afterward. Unit coverage includes a narrow post, terrain, and wall pull-in. The Arts route sampled the eye for 616 frames; arbitrary near-plane intersections remain outside the sampled evidence.

- UX-101.2 is queued behind REL-001. Production Chrome verified English and French startup, live switching, persistence, accessibility labels, translated errors and separation of attribution from controls at 320–1280 px. Full smoke and independent review passed.

## Takeover
- 2026-12-01T04:21Z justin-cursor covering this seat after Codex dropout (user request). Continuing open shell claims from pushed work.

- 2026-12-01T04:24Z FEAT-104.5 [Q]. Independent review APPROVE. Remapping API, empty ALLOWED_OVERLAPS, Reset Keys, localStorage mcgill.bindings.v1. check+smoke pass.

- 2026-12-01T04:25Z Taking over FEAT-104.6 (Codex stalled/dropped). Covering shell as justin-cursor.

- 2026-12-01T04:26Z FEAT-104.6 [Q]. Sensitivity multiplier 0.25–3, persist mcgill.sensitivity.v1, HUD slider. Independent review APPROVE. check+smoke pass.

- 2026-12-01T04:27Z Taking over UX-101.3 (Codex claimed, no implementation). Covering as justin-cursor.

- 2026-12-01T04:30Z UX-101.3 [Q]. Title shots, progress, Play gating, smoke clicks Play. Independent review APPROVE.

- 2026-12-01T04:31Z Taking over UX-101.4 (Codex claimed, no implementation).

- 2026-12-01T04:32Z UX-101.4 [Q]. Play requires collisionPlayReady + first title frame. Review APPROVE.

- 2026-12-01T04:33Z Taking over UX-101.5 (Codex claimed, no implementation).

- 2026-12-01T04:35Z UX-101.5 [Q]. Roddick spawn, eased title cut. Review APPROVE. smoke pass.

- 2026-12-01T04:36Z Taking over FEAT-105.1 (Codex claimed, no implementation).

- 2026-12-01T04:37Z FEAT-105.1 [Q]. MapBaseRaster + ImageBitmap warm; minimap shares it. Review APPROVE.

- 2026-12-01T04:38Z Taking over FEAT-105.3 (Codex claimed, no implementation).

- 2026-12-01T04:40Z FEAT-105.3 [Q]. Full map pan/zoom 1–8× via MapBaseRaster; M/minimap/Close/Esc. Review APPROVE.

- 2026-12-01T04:41Z Taking over UX-101.7 (Codex claimed, no implementation).

- 2026-12-01T04:43Z UX-101.7 [Q]. Settings Controls/Display; Reset Keys + sensitivity moved in; Esc/Resume. Review APPROVE.

- 2026-12-01T04:44Z Claiming FEAT-105.4 marker/place names (work ahead).

- 2026-12-01T04:48Z FEAT-105.4 [Q]. Named place labels + Marker placed fallback. Review APPROVE after id-fallback fix.

- 2026-12-01T04:49Z Claiming FEAT-105.5 teleport (teleportPlayer already on main).

- 2026-12-01T04:51Z FEAT-105.5 [Q]. Teleport button/Enter → teleportPlayer; smoke moved 211 m. Review APPROVE.

- 2026-12-01T04:52Z Claiming FEAT-105.2 heading-up/north-up minimap.

- 2026-12-01T04:54Z FEAT-105.2 [Q]. Circular clip, north-up default, heading-up rotate, Display toggle persists. Review APPROVE.

- 2026-12-01T04:55Z Rebuilt pack after Brik NRCan terrain left data:check stale; check+smoke pass.

- 2026-12-01T04:56Z Claiming UX-101.8 (north-up already in FEAT-105.2; add frame cap + Show FPS).

- 2026-12-01T04:58Z UX-101.8 [Q]. Frame cap 30/60/uncapped, Show FPS, north-up via 105.2. Review APPROVE.

- 2026-12-01T04:59Z Claiming UX-101.6 HUD time/weather/prompts (attribution already in credits).

- 2026-12-01T05:02Z UX-101.6 [Q]. HUD time/weather presets + prompts region; attribution in credits. Review APPROVE.

- 2026-12-01T05:03Z Claiming FEAT-105.6 area banners.

- 2026-12-01T05:05Z FEAT-105.6 [Q]. Named area enter banners. Review APPROVE. check pass.

- 2026-12-01T05:06Z Claiming UX-102.1 focus trap / inert panels.

- 2026-12-01T05:10Z UX-102.1 [Q]. FocusTrap + inert on settings/full-map. Review APPROVE.

- 2026-12-01T05:11Z Claiming UX-102.2 keyboard map/menu alternatives.

- 2026-12-01T05:12Z UX-102.2 [Q]. Map arrow pan +/- zoom. Review APPROVE.

- 2026-12-01T05:13Z Claiming UX-102.3 live regions.

- 2026-12-01T05:14Z UX-102.3 [Q]. Live regions + assertive errors. Review APPROVE.

- 2026-12-01T05:15Z Claiming UX-102.4 reduced motion.

- 2026-12-01T05:16Z UX-102.4 [Q]. Reduced motion Display toggle + OS prefer; skips title ease. Review APPROVE.

- 2026-12-01T05:17Z Claiming TEST-101.1 — audit/fill binding + movement unit coverage.

- 2026-12-01T05:18Z TEST-101.1 [Q]. Inventory + existing coords/ground/bindings/movement/physics suites. Review APPROVE.

- 2026-12-01T05:19Z Claiming TEST-101.3 — smoke already covers Play flow, pointer lock, keyboard, settings/map; document + strengthen if needed.

- 2026-12-01T05:21Z TEST-101.3 [Q]. Smoke covers Play/settings/map/pointer/keyboard/Display + context-loss. Review APPROVE.

- 2026-12-01T05:22Z Claiming TEST-101.4 static hosting config.

- 2026-12-01T05:24Z TEST-101.4 [Q]. public/_headers + vercel.json; local production smoke. Review APPROVE. No deploy.

- 2026-12-01T05:25Z Claiming UX-101.9 title camera collision (Brik journal).

- 2026-12-01T05:28Z Covering Codex: UX-101.9 [Q] (title clearance APPROVED).

- 2026-12-01T05:29Z Covering Codex: claiming TEST-101.6.

- 2026-12-01T06:16Z Covering Codex: TEST-101.6 [Q].

- 2026-12-01T06:19Z Covering Codex: claiming FEAT-106.1.

- 2026-12-01T06:20Z Covering Codex: FEAT-106.1 [Q].

- 2026-12-01T06:21Z Covering Codex: claiming FEAT-106.2.

- 2026-12-01T06:22Z Covering Codex: FEAT-106.2 [Q].

- 2026-12-01T06:22Z Covering Codex: claiming FEAT-106.3.

- 2026-12-01T06:24Z Covering Codex: FEAT-106.3 [Q].

- 2026-12-01T06:25Z Covering Codex: claiming FEAT-106.4.

- 2026-12-01T06:26Z Covering Codex: FEAT-106.4 [Q].

- 2026-12-01T06:27Z Covering Codex: claiming FEAT-106.5.

- 2026-12-01T06:28Z Covering Codex: FEAT-106.5 [Q].

- 2026-12-01T06:28Z Covering Codex: claiming FEAT-106.6.

- 2026-12-01T06:29Z Covering Codex: FEAT-106.6 [Q]. FEAT-106 queue cleared.

- 2026-12-01T06:30Z Covering Codex: claiming PERF-101.1.

- 2026-12-01T06:31Z Covering Codex: PERF-101.1 [Q].

- 2026-12-01T06:47Z Covering Codex: PERF-101.2 [Q].

- ART-110.5 [x]. The opening title uses the terrain-relative Lower Field vista. The independent reviewer passed `npm run check` (420 tests) and `npm run smoke` on Apple M5 Chrome, verified Play gating and Enter/tap, and reviewed English and French at 1280×720 and 320×700. Reduced motion holds the vista. Screenshots: `artifacts/art-110.5-review-*.png`.

- FEAT-203.2 [Q]. The live Q/V controls were already on main. Fixed clipping at Redpath Hall by casting the shifted camera's near-plane probes along its actual view. The independent reviewer verified the controls and avatar visibility in production Chrome and found no near-plane clips in 100,000 sampled real-pack views across four presets and aspect ratios. `npm run check` (421 tests) and `npm run smoke` passed. Screenshots: `artifacts/feat-203.2-review-*.png`.

- UX-201.1 [Q]. The title links to a standalone directory. Independent production Chrome review verified 130 named places, accent-insensitive search, keyboard/touch selection, map outlines and EN/FR at desktop and phone sizes with WebGL blocked. `npm run check` and `npm run smoke` passed. Screenshots: `artifacts/ux-201.1-review-*.png`.

- UX-201.3 [Q]. Independent Canadian French review verified live locale switching, map hints and marker announcements, settings and touch labels, and Dash timing with decimal commas. Chrome screenshots covered desktop and phones at 320 and 430 px with credits collapsed and expanded; the revised layout keeps Settings and touch controls reachable. `npm run check` and `npm run smoke` passed on the reviewed build. Screenshots: `artifacts/ux-201.3-review-*.png`.

- UX-201.4 [Q]. Run `npm run build && node tests/ui-quality-poses.browser.ts`. Independent Chrome review captured and checked all 15 fixed-pose/profile combinations, verified actual non-pixel drawing-buffer sizes, and inspected screenshots in `artifacts/quality-poses/`. `npm run check` passed, with lint and types rerun after switching to exact viewport capture.
