/**
 * One InstancedMesh per shape. Only instances inside its distance band are uploaded,
 * so distance culling costs no extra draw calls.
 */
import * as THREE from "three";

export interface Placed {
  x: number;
  z: number;
  matrix: THREE.Matrix4;
}

export class CulledInstances {
  readonly mesh: THREE.InstancedMesh;
  private readonly items: readonly Placed[];
  /** Draws items whose horizontal distance from the camera is in [near, far). */
  private readonly near: number;
  private readonly far: number;

  constructor(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, items: readonly Placed[], near: number, far: number) {
    this.items = items;
    this.near = near;
    this.far = far;
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));
    this.mesh.name = name;
    // The instances surround the camera, and the bounds would go stale on every refill.
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  cull(x: number, z: number): void {
    const near = this.near * this.near;
    const far = this.far * this.far;
    let count = 0;
    for (const item of this.items) {
      const d = (item.x - x) ** 2 + (item.z - z) ** 2;
      if (d >= near && d < far) this.mesh.setMatrixAt(count++, item.matrix);
    }
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const UP = new THREE.Vector3(0, 1, 0);

export function placed(x: number, y: number, z: number, heading: number, scale = 1): Placed {
  return {
    x, z,
    matrix: new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(UP, -heading),
      new THREE.Vector3(scale, scale, scale),
    ),
  };
}
