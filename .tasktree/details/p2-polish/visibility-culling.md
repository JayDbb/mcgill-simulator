# PERF-502: Draw only what the player can see

Distance culling saves under 1 percent (performance.md). Measure first where Intel integrated GPU time goes (per pass), then: finer culling without more draw calls (three.js BatchedMesh with per-piece frustum culling), cell size choice, occlusion by the building prisms (precomputed per cell), levels of detail and billboards for the far, cheaper shaders on Medium and Low. Done when: measured before and after on NVIDIA and Intel, no budget changed to pass, goldens and tests truthful.
