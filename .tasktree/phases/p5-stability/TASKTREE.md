# Stability track: integration and hardening

Root index: ../../TASKTREE.md
Runs all night beside every other phase. Not behind REL-001.

p5-stability/
├── [ ] TEST-501 Keep main green -> ../../details/p5-stability/main-green.md
│   ├── [R] TEST-501.1 Make smoke exit 0: handle the SwiftShader ReadPixels warnings narrowly without hiding other warnings
│   ├── [Q] TEST-501.2 Run smoke in CI {owner:justin-cursor}
│   ├── [x] TEST-501.3 One pre-push command that runs check and smoke {owner:justin-cursor}
│   ├── [x] TEST-501.4 After each push, confirm CI and fix or revert before pushing more {owner:justin-cursor}
│   └── [x] TEST-501.5 Confirm the pack builds identically on both people's machines {owner:justin-cursor}
├── [ ] TEST-502 Wire built modules into the game -> ../../details/p5-stability/integration.md
│   ├── [Q] TEST-502.1 Bicycle: ride.ts mount, call and ride {owner:justin-cursor}
│   ├── [x] TEST-502.2 Wire tread.ts once grass or snow rendering exists {owner:justin-cursor}
│   ├── [Q] TEST-502.3 Campus Dash: dash.ts start, checkpoints and results {owner:justin-cursor}
│   ├── [Q] TEST-502.4 List every other unreachable [Q] feature and add tasks {owner:justin-cursor}
│   │   ├── [x] TEST-502.4.1 Wire tread.ts after Brik grass/tread hook (see TEST-502.2) {owner:justin-cursor}
│   │   ├── [x] TEST-502.4.2 Drive avatar from PlayerState.anim once ART-109 skinned mesh lands {owner:justin-cursor}
│   │   └── [x] TEST-502.4.3 Expose Fun Mode switch so FEAT-401.4 double-jump is reachable (needs FEAT-401.1) {owner:justin-cursor}
│   ├── [Q] TEST-502.5 Multiplayer helpers poseCodec.ts and plausibility.ts: record that they wait for Phase 3 {owner:justin-cursor}
│   └── [Q] TEST-502.6 Fix the Roddick Gates position in dash.ts, which review found about 135 m off {owner:justin-cursor}
├── [x] TEST-503 Verify the [Q] backlog -> ../../details/p5-stability/q-sweep.md {owner:justin-cursor}
│   ├── [x] TEST-503.1 Phase 1 [Q] tasks {owner:justin-cursor}
│   ├── [x] TEST-503.2 Phase 2 [Q] tasks {owner:justin-cursor}
│   ├── [x] TEST-503.3 Phase 3 and 4 [Q] tasks {owner:justin-cursor}
│   └── [x] TEST-503.4 Report of reopened tasks {owner:justin-cursor}
├── [x] TEST-504 World robustness -> ../../details/p5-stability/robustness.md
│   ├── [x] TEST-504.1 Fuzz walking, jumping and climbing at every solid building
│   ├── [x] TEST-504.2 Long scripted route including the hill and stairs
│   ├── [x] TEST-504.3 Camera clipping fuzz on slopes
│   ├── [x] TEST-504.4 Reduce steep-slope and stuck spots, with FEAT-103.8
│   └── [x] TEST-504.5 Zero console errors over a ten-minute session
├── [I] PERF-501 Performance with the new look -> ../../details/p5-stability/night-perf.md {owner:brik}
│   ├── [I] PERF-501.1 Automated frame-time and draw-call report on a fixed route {owner:brik}
│   ├── [I] PERF-501.2 Chunk and cull new geometry and props {owner:brik}
│   ├── [I] PERF-501.3 Quality levels for pixel scale, props, snow and life {owner:brik}
│   └── [I] PERF-501.4 Compare with SPEC.md budgets and record gaps {owner:brik}
└── [x] DOC-501 Keep docs and handoff current {owner:justin-codex} -> ../../details/p5-stability/night-handoff.md
    ├── [x] DOC-501.1 Hourly journal summary per lane {owner:justin-cursor}
    ├── [x] DOC-501.2 README screenshots and controls match the game {owner:justin-cursor}
    └── [x] DOC-501.3 Final report in .tasktree/sessions/ with before and after pairs {owner:justin-cursor}
