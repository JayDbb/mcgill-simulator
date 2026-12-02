# Human-only queue (non-blocking)

Root index: ../../TASKTREE.md
Agents add to this queue and keep working. No agent task, parent or gate depends on it.

human-only/
└── [H] OPS-900 Human-only actions -> ../../details/human-only/queue.md
    ├── [H] OPS-001.1 Team size, available hours and target date
    ├── [H] SEC-001.2 Choose public name; keep McGill Simulator as working name only until cleared
    ├── [H] SEC-001.3 Decide whether to request written approval from McGill
    ├── [H] TEST-101.5 Release decision; needs SEC-001 and DOC-001 if public
    ├── [H] REL-201.2 Release decision
    ├── [H] SEC-301.2 Name who moderates and the response process
    ├── [H] SEC-302.2 McGill SSO: needs institutional approval
    ├── [H] TEST-301.3 Beta launch decision
    ├── [H] OPS-900.1 Test on real iPhone, Android and other hardware in the device matrix
    ├── [H] OPS-900.2 Provide any access that needs an account, payment or signed agreement
    ├── [-] OPS-900.3 Push the swarm branch and merge it into main (not needed: all work is on main)
    ├── [H] OPS-900.4 Deploy or publish anything outside the local machine
    ├── [H] OPS-900.5 Ask Quebec's geodesy service whether CC-BY covers station sheet heights, or provide openly licensed survey checkpoints
    ├── [x] OPS-900.6 Decide on AI-made McGill landmarks and the public repository: McGill's visual identity guide restricts AI representations of its buildings and landmarks
    ├── [H] OPS-900.7 Decide whether the NRCan geodetic station reports may be used as the independent height reference: read NRCan's terms and confirm the Open Government Licence - Canada covers the City of Montreal marks (docs/provenance/height-reference-candidates.md)
    ├── [H] OPS-900.8 Decide the frame-rate budget for integrated GPUs: the Intel iGPU measures 33 ms median and 67 ms p95 at 1080p High (and the SPEC Medium target is 45 fps); either keep the budget and fund optimisation, or lower the target or the supported hardware list (docs/gate-p2-evidence.md, data/reports/performance.md)
      Update 2026-12-02 (clean window, data/reports/performance.md): with almost no other GPU use the Intel iGPU measures 13 to 15 ms GPU, 48 fps mean at 1080p High (51 Medium, 54 Low), 53.8 fps mean over the 10-minute route, p95 frame 33 ms; the earlier 33 ms median was mostly our own contention (a second Chrome at 45 percent GPU tripled the time). The SPEC 45 fps target is met as a mean, not as a p95; 60 fps is missed on Intel. Suggested decision: keep 45 fps mean as the integrated GPU target and 60 fps for discrete GPUs, and keep Low as the fallback.
    └── [H] OPS-900.9 The Railway project exists (owner, 2026-12-02). Still human-only: add Railway Postgres and set the variables in INF-306.9. Agents do not do this.
