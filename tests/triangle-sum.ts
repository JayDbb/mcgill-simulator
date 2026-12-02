import type * as THREE from "three";

/**
 * One pair of numbers for a set of triangles that does not depend on their order: a sum of a hash of each
 * (all attributes of its three corners, bit for bit). Two builds with equal sums and counts made the same
 * triangles, with the same positions, normals, colours and texture coordinates.
 */
export function triangleSum(geometry: THREE.BufferGeometry): { triangles: number; sum: [number, number] } {
  const names = Object.keys(geometry.attributes).sort();
  const attributes = names.map((name) => geometry.getAttribute(name) as THREE.BufferAttribute);
  const count = geometry.getAttribute("position").count;
  const view = new Float32Array(1);
  const bits = new Uint32Array(view.buffer);
  const sum: [number, number] = [0, 0];
  for (let t = 0; t + 2 < count; t += 3) {
    let a = 0x811c9dc5;
    let b = 0x9747b28c;
    for (const attribute of attributes) {
      const { array, itemSize } = attribute;
      for (let i = t * itemSize; i < (t + 3) * itemSize; i++) {
        view[0] = array[i]!;
        a = Math.imul(a ^ bits[0]!, 0x01000193);
        b = Math.imul(b ^ (bits[0]! + i - t * itemSize), 0x85ebca6b) ^ (b >>> 15);
      }
    }
    sum[0] = (sum[0] + (a >>> 0)) % 4294967291;
    sum[1] = (sum[1] + (b >>> 0)) % 4294967291;
  }
  return { triangles: count / 3, sum };
}

/** The sum over several geometries, as if they were one. */
export function together(parts: THREE.BufferGeometry[]): { triangles: number; sum: [number, number] } {
  const all = { triangles: 0, sum: [0, 0] as [number, number] };
  for (const part of parts) {
    const one = triangleSum(part);
    all.triangles += one.triangles;
    all.sum = [(all.sum[0] + one.sum[0]) % 4294967291, (all.sum[1] + one.sum[1]) % 4294967291];
  }
  return all;
}
