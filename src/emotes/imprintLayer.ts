/** Draws the snow angels as dents in the snow. Cosmetic only: one draw call while any is left. */
import * as THREE from "three";
import { sampleTerrain } from "../world/terrain.ts";
import { environmentOf } from "../render/environment.ts";
import type { LayerFactory } from "../render/layer.ts";
import { LIFT } from "../render/layers/ground/build.ts";
import { RibbonIndex } from "../render/layers/ground/lookup.ts";
import { ribbonsOf } from "../render/layers/ground/ways.ts";
import { angelTexels, IMPRINTS, imprintStoreOf } from "./imprints.ts";

/** Each stencil is a grid of this many cells a side, so it follows the ground it lies on. */
const CELLS = 4;
const VERTS = (CELLS + 1) ** 2;
/** The dent's colour in linear light: a cool shadow that reads on both snow and cleared paving. */
const TINT = [0.1, 0.14, 0.3] as const;

export const snowAngels: LayerFactory = ({ scene, world }) => {
  const store = imprintStoreOf(scene);
  const walkways = new RibbonIndex(ribbonsOf(world));
  const positions = new Float32Array(IMPRINTS.max * VERTS * 3);
  const colors = new Float32Array(IMPRINTS.max * VERTS * 4);
  const uvs = new Float32Array(IMPRINTS.max * VERTS * 2);
  const index: number[] = [];
  for (let i = 0; i < IMPRINTS.max; i++) {
    for (let r = 0; r <= CELLS; r++) {
      for (let c = 0; c <= CELLS; c++) uvs.set([c / CELLS, r / CELLS], (i * VERTS + r * (CELLS + 1) + c) * 2);
    }
    for (let r = 0; r < CELLS; r++) {
      for (let c = 0; c < CELLS; c++) {
        const a = i * VERTS + r * (CELLS + 1) + c;
        const b = a + 1;
        const d = a + CELLS + 1;
        index.push(a, d, b, b, d, d + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.BufferAttribute(colors, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", color);
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const texture = new THREE.DataTexture(angelTexels(), IMPRINTS.texels, IMPRINTS.texels);
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: texture, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40,
  }));
  mesh.name = "snow-angels";
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  return {
    update({ dt }) {
      store.step(dt, environmentOf(scene).snowCover > 0);
      const half = IMPRINTS.extent / 2;
      store.items.forEach((item, i) => {
        const forward = { x: Math.sin(item.facing), z: -Math.cos(item.facing) };
        const right = { x: Math.cos(item.facing), z: Math.sin(item.facing) };
        const paved = walkways.covered(item.x, item.z, 0, () => true);
        const alpha = (paved ? 0.6 : 1) * Math.min(1, 2 * (1 - item.age / IMPRINTS.life));
        for (let r = 0; r <= CELLS; r++) {
          for (let c = 0; c <= CELLS; c++) {
            // Row 0 is the head end, which lies behind the walker.
            const u = -half + (c / CELLS) * IMPRINTS.extent;
            const v = -half + (r / CELLS) * IMPRINTS.extent;
            const x = item.x + right.x * u + forward.x * v;
            const z = item.z + right.z * u + forward.z * v;
            const k = i * VERTS + r * (CELLS + 1) + c;
            positions.set([x, sampleTerrain(world.terrain, x, z) + (paved ? LIFT.paint + 0.008 : 0.014), z], k * 3);
            colors.set([TINT[0], TINT[1], TINT[2], alpha], k * 4);
          }
        }
      });
      geometry.setDrawRange(0, store.items.length * CELLS * CELLS * 6);
      mesh.visible = store.items.length > 0;
      position.needsUpdate = true;
      color.needsUpdate = true;
    },
  };
};
