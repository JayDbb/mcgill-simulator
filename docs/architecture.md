# Architecture

One Vite + TypeScript + Three.js app plus offline tools. `SPEC.md` §11.2 proposes a monorepo; we split into packages only when something needs to be built or deployed separately, such as the server in Phase 3.

## Layout

| Path | Contents | Lane |
|---|---|---|
| `src/core/` | Coordinates, 2D geometry, fixed timestep, performance marks | shared |
| `src/world/types.ts` | **Shared contract:** `WorldData` and `WorldCollision` | shared |
| `src/world/` | Terrain sampling, collision, gray-box meshes | Brik |
| `src/pack/` | Pack container, schema, validation, decode worker | Brik |
| `tools/pipeline/` | OSM download, normalization, pack build and check | Brik |
| `src/player/`, `src/camera/`, `src/ui/` | Controller, input, camera, map, overlay | Justin |
| `src/main.ts` | Wires the parts together | Justin |
| `tests/`, `tools/smoke.ts` | Unit tests and browser smoke test | shared |

Tell the other lane before changing a shared file.

## Boot

`main.ts` → fetch manifest and pack → decode and validate in a worker → build terrain and buildings → collision index → render loop.

## Rules that keep it testable

- Simulation runs at a fixed 60 Hz (`FixedStepper`); rendering interpolates between steps.
- `stepPlayer` is a pure function of state, input and `WorldCollision`. It has no DOM or Three.js dependency.
- The 3D ground texture, minimap and viewer all draw through `src/ui/mapDraw.ts` from the same vectors.
- Rendering and collision take building heights from the same `buildingExtent`.
- The decoder and validator run in both Node and the browser, so tests use the real pack. The pipeline runs only in Node.

## Not built yet

Walls, stairs, step-up, climbing, ceilings, standing on roofs and water. `ceiling` and `waterAt` return `null`. Also title screen, settings, remapping, French, quality profiles and touch.
