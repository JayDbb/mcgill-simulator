# Phase 1: offline exploration MVP

Root index: ../../TASKTREE.md
Order: see the night-run waves in ../../TASKTREE.md

p1-mvp/
├── [ ] DATA-101 Full map data pipeline -> ../../details/p1-mvp/map-pipeline.md
│   ├── [Q] DATA-101.1 Normalize footprints and multipolygons
│   ├── [Q] DATA-101.2 Assign heights from tags, LiDAR or overrides
│   ├── [Q] DATA-101.3 Classify roofs and facade archetypes
│   ├── [Q] DATA-101.4 Inner and outer terrain grids
│   ├── [-] DATA-101.5 Rasterize ground masks
│   ├── [I] DATA-101.6 Sample trees and separate canopy from ground {owner:brik}
│   ├── [Q] DATA-101.7 Report missing or invalid geometry
│   └── [Q] DATA-101.8 Fail CI on stale or invalid packs
├── [ ] FEAT-101 World loading and rendering -> ../../details/p1-mvp/world-rendering.md
│   ├── [I] FEAT-101.1 Manifest, parallel pack streaming and progress {owner:brik}
│   ├── [I] FEAT-101.2 Terrain and ground materials {owner:brik}
│   ├── [I] FEAT-101.3 Roads, paths, stairs and curbs {owner:brik}
│   ├── [I] FEAT-101.4 Generic buildings with facade atlas {owner:brik}
│   ├── [I] FEAT-101.5 Merge and chunk geometry; frustum and distance culling {owner:brik}
│   ├── [I] FEAT-101.6 Baseline instanced trees and ground cover {owner:brik}
│   ├── [I] FEAT-101.7 Shader compile and warm-up {owner:brik}
│   └── [I] FEAT-101.8 Free CPU geometry after upload where safe {owner:brik}
├── [ ] FEAT-102 Five hero landmarks -> ../../details/p1-mvp/hero-landmarks-mvp.md
│   ├── [Q] FEAT-102.1 Confirm the five; proposed: Roddick Gates, Arts, Redpath Museum, Library, Leacock #decision
│   ├── [Q] FEAT-102.2 Roddick Gates
│   ├── [Q] FEAT-102.3 Arts Building
│   ├── [Q] FEAT-102.4 Redpath Museum
│   ├── [Q] FEAT-102.5 Redpath and McLennan library complex
│   ├── [Q] FEAT-102.6 Leacock Building
│   └── [I] FEAT-102.7 Lower Field, Y-Intersection and major stairs {owner:brik}
├── [ ] FEAT-103 Character physics and collision -> ../../details/p1-mvp/locomotion.md
│   ├── [Q] FEAT-103.1 WorldCollision interface and spatial indexes {owner:justin-cursor}
│   ├── [ ] FEAT-103.2 Simplified collision meshes, walk overlay and height field
│   ├── [Q] FEAT-103.3 Fixed step and render interpolation {owner:justin-cursor}
│   ├── [Q] FEAT-103.4 Walk, strafe, sprint and jump {owner:justin-cursor}
│   ├── [Q] FEAT-103.5 Slopes, step-up, climb and ledge-aware movement {owner:justin-cursor}
│   ├── [Q] FEAT-103.6 Ceilings, capsule sweep and wall resolution {owner:justin-cursor}
│   ├── [Q] FEAT-103.7 Movement states and basic placeholder animations {owner:justin-cursor}
│   └── [Q] FEAT-103.8 Uphill slope limit on real terrain (cell gradients reach about 4) {owner:justin-cursor}
├── [ ] FEAT-104 Camera, input and controls -> ../../details/p1-mvp/camera-input.md
│   ├── [Q] FEAT-104.1 Explore preset, orbit and wheel zoom {owner:justin-codex}
│   ├── [Q] FEAT-104.2 Camera collision with raycasts {owner:justin-codex}
│   ├── [Q] FEAT-104.3 Pointer lock and context-menu handling {owner:justin-codex}
│   ├── [Q] FEAT-104.4 Action-based input and MVP default bindings {owner:justin-codex}
│   ├── [Q] FEAT-104.5 Remapping, allowed overlaps, Reset Keys, persistence {owner:justin-cursor}
│   └── [Q] FEAT-104.6 Camera sensitivity setting {owner:justin-cursor}
├── [ ] UX-101 Title, HUD and settings -> ../../details/p1-mvp/title-hud-settings.md
│   ├── [Q] UX-101.1 UI tokens, readable glass fallback {owner:justin-codex}
│   ├── [Q] UX-101.2 French/English string system (added; not in spec) {owner:justin-codex}
│   ├── [Q] UX-101.3 Title scene with camera shots, loading progress and errors {owner:justin-cursor}
│   ├── [Q] UX-101.4 Enable Play only when collision data is ready {owner:justin-cursor}
│   ├── [Q] UX-101.5 Title to gameplay transition and spawn near Roddick Gates {owner:justin-cursor}
│   ├── [Q] UX-101.6 HUD: time, weather preset, prompts, attribution {owner:justin-cursor}
│   ├── [Q] UX-101.7 Settings sheet: Controls and Display tabs {owner:justin-cursor}
│   ├── [Q] UX-101.8 Frame cap, Show FPS and minimap orientation {owner:justin-cursor}
│   └── [Q] UX-101.9 Fix title camera going inside buildings and hiding the avatar at spawn {owner:justin-cursor}
├── [ ] FEAT-105 Minimap, full map and areas -> ../../details/p1-mvp/map-areas.md
│   ├── [Q] FEAT-105.1 Cached map base raster {owner:justin-cursor}
│   ├── [Q] FEAT-105.2 Circular minimap with heading-up and north-up {owner:justin-cursor}
│   ├── [Q] FEAT-105.3 Full map with pan and 1x-8x zoom {owner:justin-cursor}
│   ├── [Q] FEAT-105.4 Marker and place names {owner:justin-cursor}
│   ├── [Q] FEAT-105.5 Teleport snaps to walkable surface and resets velocity {owner:justin-cursor}
│   └── [Q] FEAT-105.6 Area definitions and banners {owner:justin-cursor}
├── [ ] FEAT-106 Lighting and quality profiles -> ../../details/p1-mvp/lighting-quality.md
│   ├── [Q] FEAT-106.1 Sky, sun, fog and exposure presets for day, dusk and night {owner:justin-cursor}
│   ├── [Q] FEAT-106.2 Shadows and building lights {owner:justin-cursor}
│   ├── [Q] FEAT-106.3 Post-processing on Medium and High {owner:justin-cursor}
│   ├── [Q] FEAT-106.4 Pixel budgets, shadow cadence and Auto selection {owner:justin-cursor}
│   ├── [Q] FEAT-106.5 Context-loss recovery and Low fallback {owner:justin-cursor}
│   └── [Q] FEAT-106.6 Idle and unfocused throttling {owner:justin-cursor}
├── [ ] PERF-101 Instrumentation and budgets -> ../../details/p1-mvp/performance-mvp.md
│   ├── [Q] PERF-101.1 Record the available machine as the test baseline #decision {owner:justin-cursor}
│   ├── [Q] PERF-101.2 Performance marks for all load stages {owner:justin-cursor}
│   ├── [ ] PERF-101.3 Developer overlay with all §12.4 metrics
│   ├── [ ] PERF-101.4 Scripted 10-minute route
│   └── [ ] PERF-101.5 Fix budget failures and long tasks over 100 ms
├── [ ] UX-102 Baseline accessibility -> ../../details/p1-mvp/a11y-baseline.md
│   ├── [Q] UX-102.1 hidden/inert panels, focus trap and focus restore {owner:justin-cursor}
│   ├── [Q] UX-102.2 Keyboard alternative for pointer actions in menus and map {owner:justin-cursor}
│   ├── [Q] UX-102.3 Live region for areas and prompts; semantic loading errors {owner:justin-cursor}
│   └── [Q] UX-102.4 Reduced motion option {owner:justin-cursor}
└── [ ] TEST-101 Tests, deployment and MVP gate -> ../../details/p1-mvp/gate-p1.md
    ├── [Q] TEST-101.1 Unit tests: terrain edges, coordinates, bindings, movement states {owner:justin-cursor}
    ├── [ ] TEST-101.2 Golden tests: pack hashes, rings, heights, map raster, collision proxies
    ├── [Q] TEST-101.3 Browser tests: menu flow, pointer lock, keyboard, quality, context loss {owner:justin-cursor}
    ├── [Q] TEST-101.4 Static hosting and CDN config, verified with a local production build {owner:justin-cursor}
    └── [Q] TEST-101.6 Run exit route and record evidence {owner:justin-cursor}
