/** PERF-506: a ring's big buffers are split into batches of cells, so that no upload is one long task. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { chunkMeshSteps, chunkSome } from "../src/render/chunks.ts";
import { releaseAfterUpload } from "../src/render/release.ts";
import { finish } from "../src/core/slice.ts";

/** A soup of small triangles spread over a 1 km square, with the attributes of a ground mesh. */
function soup(triangles: number): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  let seed = 11;
  const random = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (let t = 0; t < triangles; t++) {
    const [x, z] = [random() * 1000, random() * 1000];
    for (const [dx, dz] of [[0, 0], [2, 0], [0, 2]]) {
      position.push(x + dx!, random(), z + dz!);
      normal.push(0, 1, 0);
      uv.push(random(), random());
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

const meshOf = (geometry: THREE.BufferGeometry, into = new THREE.Scene()): THREE.Mesh => {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = "ground:1";
  into.add(mesh);
  return mesh;
};

describe("chunking in batches", () => {
  it("keeps every vertex, in whole cells, and no batch holds much more than the limit", () => {
    const scene = new THREE.Scene();
    const mesh = meshOf(soup(20_000), scene);
    const total = 20_000 * 3;
    const perVertex = (3 + 3 + 2) * 4;
    const results = finish(chunkMeshSteps(mesh, 100, 400_000));
    expect(results.length).toBeGreaterThan(3);
    let seen = 0;
    for (const result of results) {
      const vertices = result.whole.getAttribute("position").count;
      const drawn = result.chunks.reduce((sum, chunk) => sum + chunk.mesh.geometry.drawRange.count, 0);
      // Whole cells exactly fill their batch, and each cell sits inside it.
      expect(vertices).toBe(drawn);
      for (const chunk of result.chunks) expect(chunk.mesh.geometry.drawRange.start + chunk.mesh.geometry.drawRange.count).toBeLessThanOrEqual(vertices);
      // One cell may pass the limit on its own; a batch of several does not.
      if (result.chunks.length > 1) expect(vertices * perVertex).toBeLessThanOrEqual(400_000);
      seen += drawn;
    }
    expect(seen).toBe(total);
    // One group holds all the cells.
    expect(scene.children.length).toBe(1);
    expect(scene.children[0]!.children.length).toBe(results.reduce((sum, result) => sum + result.chunks.length, 0));
  });

  it("is one batch when the buffer is under the limit, as the whole load makes it", () => {
    const results = finish(chunkMeshSteps(meshOf(soup(5_000)), 100));
    expect(results).toHaveLength(1);
    const batches = finish(chunkSome([meshOf(soup(20_000))], 100, 100_000_000));
    expect(batches).toHaveLength(1);
  });

  it("rebuilds each batch to the same arrays after they are dropped, as a restored context needs", () => {
    const geometry = soup(20_000);
    geometry.userData.rebuild = () => soup(20_000);
    const results = finish(chunkMeshSteps(meshOf(geometry), 100, 400_000));
    expect(results.length).toBeGreaterThan(3);
    for (const result of results) {
      const original = Float32Array.from(result.whole.getAttribute("position").array);
      const released = releaseAfterUpload(result.whole, result.rebuild!, result.rebuildSteps!);
      // What an upload does: the arrays go, once the GPU has them.
      for (const attribute of Object.values(result.whole.attributes)) (attribute as THREE.BufferAttribute).onUploadCallback?.();
      expect(result.whole.getAttribute("position").array).toBeNull();
      released.restore();
      expect(Array.from(result.whole.getAttribute("position").array)).toEqual(Array.from(original));
    }
  });
});
