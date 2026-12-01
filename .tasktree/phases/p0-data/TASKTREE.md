# Phase 0: data spike

Root index: ../../TASKTREE.md
Target: Hours 0-3 (see root schedule)

p0-data/
├── [?] DATA-001 Source data evaluation -> ../../details/p0-data/source-evaluation.md
│   ├── [?] DATA-001.1 Check Montreal LOD2 3D buildings (2016, 2020) cover the campus
│   ├── [?] DATA-001.2 Inspect LOD2 quality, size and textures on 3 landmarks
│   ├── [?] DATA-001.3 Download Montreal 2015 LiDAR tiles for campus; check density and classes
│   ├── [?] DATA-001.4 Compare terrain sources: Quebec 1 m DTM, Montreal DTM, own from LiDAR
│   ├── [?] DATA-001.5 Check what changed on campus since each capture date
│   ├── [I] DATA-001.6 Download a versioned OSM extract and check footprint quality {owner:brik}
│   └── [ ] DATA-001.7 Choose building approach: convert LOD2, extrude OSM or hybrid #decision
├── [I] DATA-002 Coordinates and first geometry -> ../../details/p0-data/coordinates-geometry.md {owner:brik}
│   ├── [ ] DATA-002.1 Define coordinate convention and campus bounds
│   ├── [ ] DATA-002.2 Set the acceptable height error and choose five checkpoints #decision
│   ├── [ ] DATA-002.3 Reprojection script with tests
│   ├── [ ] DATA-002.4 Build one DTM and building-footprint sample
│   ├── [ ] DATA-002.5 Check alignment between terrain, buildings and OSM
│   └── [!] DATA-002.6 Assess escarpment, stairs, terraces and retaining walls (§18.3)
├── [I] INF-001 Project skeleton -> ../../details/p0-data/project-skeleton.md {owner:brik}
│   ├── [ ] INF-001.1 Confirm single app first versus the monorepo in §11.2 #decision
│   ├── [ ] INF-001.2 Vite + TypeScript + Three.js app
│   ├── [ ] INF-001.3 Test runner, lint and type check
│   ├── [ ] INF-001.4 CI config for build and tests; run the same commands locally
│   └── [ ] INF-001.5 README: sources, license, generation command, known inaccuracies
├── [I] FEAT-001 Gray-box walkable prototype -> ../../details/p0-data/graybox.md {owner:brik}
│   ├── [ ] FEAT-001.1 Render gray-box terrain and footprints
│   ├── [ ] FEAT-001.2 Gray-box Arts Building and Lower Field
│   ├── [ ] FEAT-001.3 Basic capsule controller and Explore camera
│   ├── [ ] FEAT-001.4 2D debug minimap from the same vectors
│   ├── [ ] FEAT-001.5 Debug overlay: FPS, draw calls, triangles, position
│   ├── [ ] FEAT-001.6 Performance marks: fetch, decode, terrain, buildings, first frame
│   └── [ ] FEAT-001.7 Visual debug viewer for data
├── [I] DATA-003 Sample pack and validator -> ../../details/p0-data/sample-pack.md {owner:brik}
│   ├── [ ] DATA-003.1 Define pack schema and manifest with hashes, bounds, source dates
│   ├── [ ] DATA-003.2 Choose pack format: TPK-style or an existing format, using measured sizes #decision
│   ├── [ ] DATA-003.3 Encoder, decoder and round-trip tests
│   ├── [ ] DATA-003.4 Decode in a Web Worker
│   └── [ ] DATA-003.5 Pack validator
└── [ ] REL-001 Phase 0 gate -> ../../details/p0-data/gate-p0.md
    ├── [ ] REL-001.1 Verify five checkpoint heights
    └── [ ] REL-001.2 Go/no-go and revised estimate for Phase 1 #decision
