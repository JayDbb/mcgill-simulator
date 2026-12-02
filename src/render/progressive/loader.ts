/**
 * PERF-506: the ring by ring build of what is drawn of the campus. Ring 0 (about 150 m round the spawn) is
 * made before Play; the others follow between frames. Each ring makes its facades and landmarks, its ground
 * (surfaces, details, mask), the snow on its roofs and the banks by its ways, splits what it made into cells,
 * and only then counts as built, so that the player's safe radius (core/progressive.ts) never passes
 * what is drawn.
 */
import type * as THREE from "three";
import { inRing, ringBox, RING_COUNT, type WorldBuild } from "../../core/progressive.ts";
import { span } from "../../core/perf.ts";
import { sliced, yieldToEventLoop, yieldToFrame } from "../../core/slice.ts";
import type { WorldData } from "../../world/types.ts";
import { chunkSome, type CellSizes, type ChunkedMesh } from "../chunks.ts";
import type { Layer, LookContext } from "../layer.ts";
import type { BuiltLandmarks } from "../landmarks/build.ts";
import { createGround } from "../layers/ground.ts";
import { createBuildingRings } from "./buildings.ts";
import { createRingDecor } from "./decor.ts";
import { planBuildings, planGround } from "./plan.ts";

/** A buffer of a ring is split to batches of about this many bytes, so that the first draw of each uploads in a short task. */
const UPLOAD_BYTES = 3_000_000;

export interface RingLoader {
  /** The layers that animate what the rings make (textures by season, weather wetness, snow by season). */
  layers: Layer[];
  /** Everything ring 0 needs that is not geometry: plans, the gray prisms of the rings beyond, the material set. */
  prepare(): Promise<void>;
  /** Makes ring `ring` and marks it built. Rings are made in order. */
  buildRing(ring: number): Promise<void>;
}

export interface RingLoaderOptions {
  context: LookContext;
  world: WorldData;
  built: BuiltLandmarks;
  build: WorldBuild;
  cell: CellSizes;
  /** Called with every split a ring makes, so that the caller can cull and release them. */
  onSplit(splits: ChunkedMesh[]): void;
}

export function createRingLoader({ context, world, built, build, cell, onSplit }: RingLoaderOptions): RingLoader {
  const { scene, renderer, collision } = context;
  const plan = planBuildings(world, built, build);
  const groundPlan = planGround(world, build);
  const buildings = createBuildingRings(scene, renderer, world, plan);
  const ground = createGround(context);
  const decor = createRingDecor(scene, (x, z) => collision.terrainHeight(x, z));
  const { centre } = build;
  const worldBox = world.bounds;
  return {
    layers: [ground.layer, ...decor.layers],
    async prepare() {
      // Every material the ground will use exists before any ring is drawn: a ring then adds meshes, not shaders.
      ground.reserveMaterials();
      await sliced(buildings.grayRings());
      await yieldToEventLoop();
      const { outer, inner } = ringBox(0, centre, worldBox);
      await ground.start({ outer, inner });
    },
    async buildRing(ring) {
      if (ring >= RING_COUNT) return;
      const made: THREE.Mesh[] = [];
      const endRing = span(`ring${ring}`);
      let end = span(`ring${ring}:facades`);
      const facades = await sliced(buildings.facadeRing(ring, built));
      end();
      // What a ring beyond the first makes is not drawn until it is split into cells and let go (below).
      if (facades) {
        facades.visible = ring === 0;
        made.push(facades);
      }
      end = span(`ring${ring}:mask`);
      if (ring > 0) await ground.paintMask(ringBox(ring, centre, worldBox));
      end();
      end = span(`ring${ring}:ground`);
      const surfaces = await ground.build({
        region: (x, z) => inRing(ring, x, z, centre),
        ribbon: (each) => groundPlan.ribbonRing.get(each) === ring,
        walls: ring === 0,
        suffix: String(ring),
        hidden: ring > 0,
      });
      made.push(...surfaces);
      end();
      end = span(`ring${ring}:snow`);
      const caps = facades ? await decor.roofSnow(ring, facades) : null;
      if (caps) {
        caps.visible = ring === 0;
        made.push(caps);
      }
      const banks = await decor.snowbanks(world, ground.edges(), (each) => groundPlan.ribbonRing.get(each) === ring, ring);
      if (ring > 0) for (const bank of banks) bank.visible = false;
      end();
      end = span(`ring${ring}:chunks`);
      // The terrain is whole from the start: it is split with the first ring, and the splits of every ring go to the caller.
      const terrain = ring === 0 ? scene.getObjectByName("terrain") : null;
      if (terrain) made.unshift(terrain as THREE.Mesh);
      // The cells take their group's visibility from the mesh they replace.
      for (const mesh of made) mesh.visible = true;
      const splits = await sliced(chunkSome(made, cell, UPLOAD_BYTES));
      // A ring beyond the first comes in one batch of buffers at a time, a frame apart: all of them in one
      // frame is an upload of tens of megabytes in one task (200 ms). Ring 0 is drawn by the warm-up.
      if (ring > 0) for (const split of splits) for (const chunk of split.chunks) chunk.held = true;
      onSplit(splits);
      end();
      if (ring > 0) {
        for (const split of splits) {
          await yieldToFrame();
          for (const chunk of split.chunks) chunk.held = false;
        }
        for (const bank of banks) bank.visible = true;
      }
      build.markBuilt(ring);
      endRing();
    },
  };
}
