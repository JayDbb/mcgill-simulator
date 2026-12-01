# ART-105 ground layer: draw calls and memory

Measured by hand on 2026-12-01 on `integ/look`. This file is not generated; remeasure when the ground layer changes.

The ground layer is `src/render/layers/ground.ts`: the tiled terrain material and the road, walkway, paint, curb, stair and steep-face meshes. Snowbanks, roof snow, snowfall and footprints are separate ART-104 layers and are not counted.

## Draw calls, triangles and live objects

Method: production build in Chrome, 1280 x 720, ANGLE on Intel Arrow Lake graphics (OpenGL 4.6, `--use-angle=gl`). Each fixed pose was loaded with `?pose=<name>`, props were allowed to load, and `renderer.info` was read about 2.5 s later. The same run was repeated with `ground` removed from `src/render/registry.ts`. A temporary build added `geometries` and `textures` to the debug snapshot and an `aerial` pose; neither is committed. Values are "all layers / without ground".

| Pose | Draw calls | Triangles | Geometries | Textures | JS heap, MiB |
|---|---:|---:|---:|---:|---:|
| vista | 50 / 38 | 1,031,600 / 714,492 | 50 / 38 | 13 / 5 | 115 / 82 |
| gates | 50 / 38 | 1,040,936 / 723,828 | 50 / 38 | 13 / 5 | 115 / 82 |
| path | 47 / 35 | 985,702 / 668,594 | 47 / 35 | 13 / 5 | 115 / 82 |
| mountain | 49 / 37 | 1,023,680 / 706,572 | 49 / 37 | 13 / 5 | 115 / 82 |
| downtown | 45 / 34 | 982,951 / 666,730 | 45 / 34 | 12 / 5 | 115 / 82 |
| aerial (temporary) | 47 / 35 | 1,024,298 / 707,190 | 47 / 35 | 13 / 5 | 115 / 82 |

The ground layer adds 11 or 12 draw calls, 316,221 to 317,108 triangles, 7 or 8 textures and about 33 MiB of JavaScript heap (`performance.memory.usedJSHeapSize` after a forced collection).

The table was measured before the ART-102 pixel pass was added, which adds one draw call. In play, before that pass, the whole scene peaked at 55 draw calls on the route in `tools/smoke.ts`, in four runs on SwiftShader (155 to 183 polled samples each). With the pass, reading every frame, it peaked at 56 in three runs (406 or 407 frames each). After rebasing onto the sun shadows and quality settings, it peaked at 57 in three runs (407 or 408 frames each). The table also predates those, and shadows on the ground meshes; their cost in the shader is unmeasured. That is not a maximum over the campus. `SPEC.md`'s Medium target is 450.

## Memory by content

Computed from the data, not read from the GPU. MiB is 1,048,576 bytes.

Vertex attributes, from building the meshes on the committed world pack in Node and summing the array sizes:

| Mesh | Triangles | MiB |
|---|---:|---:|
| road-asphalt | 94,136 | 8.62 |
| road-pavers | 5,311 | 0.49 |
| walk-concrete | 70,593 | 6.46 |
| walk-asphalt | 16,904 | 1.55 |
| walk-pavers | 13,042 | 1.19 |
| walk-wood | 887 | 0.08 |
| paint, white and yellow | 29,798 | 2.73 |
| curbs | 60,576 | 7.63 |
| stairs | 22,956 | 2.89 |
| retaining walls and coping | 2,905 | 0.32 |
| Total | 317,108 | 31.96 |

Textures:

- Tiles are 64 x 64 RGBA with mipmaps, about 21 KiB each. Eight account for under 0.2 MiB.
- The lawn mask is a 2192 x 2008 RGBA canvas without mipmaps: about 16.8 MiB as a texture, and the canvas keeps its own copy. It is the largest single texture the layer adds. A one-channel or two-channel data texture would be smaller; that was not tried.
- The layer also disposes of the old stretched terrain texture. Its memory is part of the "without ground" figures above, so the texture counts are net.

Building the surface and detail meshes took about 1.2 s once in Node on this machine. That is not a browser load-time measurement.

## Not measured

- GPU memory in use: the browser does not report it. The figures above are content sizes and ignore driver overhead and any retained CPU copies.
- Process memory, and typed-array memory outside the JavaScript heap.
- Frame times, shader cost and overdraw (ART-102.5, ART-114.3).
- Other GPUs, mobile devices, and viewpoints other than those listed.
