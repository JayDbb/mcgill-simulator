/** What the player stands on and collides with must be what is drawn, on real slopes. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildingExtent } from "../src/world/collision.ts";
import { terrainGeometry } from "../src/world/scene.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import { flatWorld, loadRealWorld } from "./helpers.ts";

describe("ground", () => {
  it("samples a twisted cell on the same two triangles the mesh draws", () => {
    const grid = { minX: 0, minZ: 0, cellSize: 4, cols: 2, rows: 2, heights: Float32Array.of(0, 0, 0, 8), synthetic: true };
    // NW, NE and SW are level; only the south-east corner is raised.
    expect(sampleTerrain(grid, 1, 1)).toBeCloseTo(0, 6);
    expect(sampleTerrain(grid, 2, 2)).toBeCloseTo(0, 6);
    expect(sampleTerrain(grid, 3, 3)).toBeCloseTo(4, 6);
  });

  it("matches the rendered terrain mesh everywhere on the real pack", async () => {
    const world = await loadRealWorld();
    const mesh = new THREE.Mesh(terrainGeometry(world.terrain), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const { minX, minZ, maxX, maxZ } = world.bounds;
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    // A deterministic scatter, including the point the reviewer found 3.2 m apart.
    const points: [number, number][] = [[24.1, 84.3]];
    for (let i = 1; i <= 150; i++) {
      points.push([minX + ((i * 0.6180339887) % 1) * (maxX - minX), minZ + ((i * 0.7548776662) % 1) * (maxZ - minZ)]);
    }
    let worst = 0;
    for (const [x, z] of points) {
      ray.set(new THREE.Vector3(x, 1000, z), down);
      const hit = ray.intersectObject(mesh)[0]!;
      worst = Math.max(worst, Math.abs(hit.point.y - sampleTerrain(world.terrain, x, z)));
    }
    expect(worst).toBeLessThan(0.001);
  }, 60_000);

  it("never leaves a gap under a wall", async () => {
    const world = await loadRealWorld();
    const floating: string[] = [];
    for (const building of world.buildings.filter((b) => b.solid)) {
      const { base } = buildingExtent(world, building);
      for (const ring of building.rings) {
        const n = ring.length / 2;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const length = Math.hypot(ring[j * 2]! - ring[i * 2]!, ring[j * 2 + 1]! - ring[i * 2 + 1]!);
          const steps = Math.ceil(length / 0.1) + 1;
          for (let s = 0; s <= steps; s++) {
            const x = ring[i * 2]! + ((ring[j * 2]! - ring[i * 2]!) * s) / steps;
            const z = ring[i * 2 + 1]! + ((ring[j * 2 + 1]! - ring[i * 2 + 1]!) * s) / steps;
            if (base > sampleTerrain(world.terrain, x, z) + 1e-3) floating.push(building.id);
          }
        }
      }
    }
    expect([...new Set(floating)]).toEqual([]);
  }, 60_000);

  it("finds a dip between two wall corners", () => {
    const world = flatWorld([{ id: "b", height: 5, heightSource: "default", solid: true,
      rings: [Float32Array.of(-20, -2, 20, -2, 20, 2, -20, 2)] }], (x) => (Math.abs(x) <= 5 ? -6 : 0));
    expect(buildingExtent(world, world.buildings[0]!).base).toBeLessThanOrEqual(-6);
  });
});
