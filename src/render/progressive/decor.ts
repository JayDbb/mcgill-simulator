/**
 * PERF-506: the snow on roofs and the ploughed banks, ring by ring, over one material each. Both are
 * the layers' own steps (`roofSnowSteps`, `snowbankSteps`) run on a share of their input, so the rings
 * together draw what the whole layers draw.
 */
import * as THREE from "three";
import { sliced, yieldToEventLoop } from "../../core/slice.ts";
import { environmentOf } from "../environment.ts";
import type { Layer } from "../layer.ts";
import type { EdgeContext } from "../layers/ground/edges.ts";
import { SNOWBANK_CELL, snowbankSteps } from "../layers/ground/build.ts";
import { SNOW_GLOW } from "../layers/ground/terrainMaterial.ts";
import { TEXTURES } from "../layers/ground/textures.ts";
import type { Ribbon } from "../layers/ground/ways.ts";
import { roofSnowSteps } from "../layers/roofSnow.ts";
import type { WorldData } from "../../world/types.ts";
import { warmMesh } from "./warm.ts";

export interface RingDecor {
  layers: Layer[];
  /** The caps over a ring's facades, or null if none lie on its roofs. */
  roofSnow(ring: number, buildings: THREE.Object3D): Promise<THREE.Mesh | null>;
  /** The banks along some ways: their meshes (one cell each, SNOWBANK_CELL wide). */
  snowbanks(world: WorldData, edges: EdgeContext, ribbon: (ribbon: Ribbon) => boolean, ring: number): Promise<THREE.Mesh[]>;
}

export function createRingDecor(scene: THREE.Scene, terrainHeight: (x: number, z: number) => number): RingDecor {
  // By name, as the layers do: the caps are a group that the chunk split leaves in place.
  const caps = new THREE.Group();
  caps.name = "roof-snow";
  scene.add(caps);
  const capMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: SNOW_GLOW });
  const banks = new THREE.Group();
  banks.name = "snowbanks";
  scene.add(banks);
  const bankMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, map: TEXTURES.snow(), emissive: SNOW_GLOW });
  // Their shaders are made before Play even if the first ring has no roof snow or banks.
  caps.add(warmMesh(capMaterial, "roof-snow"));
  banks.add(warmMesh(bankMaterial, "snowbanks"));
  return {
    layers: [
      {
        update() {
          caps.visible = environmentOf(scene).snowCover > 0;
        },
      },
      {
        update() {
          // Ploughed banks are a winter thing; a first dusting leaves none.
          banks.visible = environmentOf(scene).season === "winter";
        },
      },
    ],
    async roofSnow(ring, buildings) {
      const cap = await sliced(roofSnowSteps(buildings, terrainHeight));
      if (!cap.triangles) return null;
      const mesh = new THREE.Mesh(cap.geometry(), capMaterial);
      mesh.name = `roof-snow:${ring}`;
      // Like the roofs under it.
      mesh.receiveShadow = true;
      caps.add(mesh);
      return mesh;
    },
    async snowbanks(world, edges, ribbon, ring) {
      await yieldToEventLoop();
      const made: THREE.Mesh[] = [];
      for (const chunk of await sliced(snowbankSteps(world, SNOWBANK_CELL, edges, ribbon))) {
        const mesh = new THREE.Mesh(chunk.geometry(), bankMaterial);
        mesh.name = `snowbanks:${ring}`;
        mesh.receiveShadow = true;
        banks.add(mesh);
        made.push(mesh);
      }
      return made;
    },
  };
}
