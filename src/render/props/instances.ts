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

  /** Swaps the shape every instance is drawn with; the instances stay where they are. */
  setGeometry(geometry: THREE.BufferGeometry): void {
    this.mesh.geometry = geometry;
  }

  /** `reach` scales both distances, so that a quality level can draw props nearer than the full range. */
  cull(x: number, z: number, reach = 1): void {
    const near = (this.near * reach) ** 2;
    const far = (this.far * reach) ** 2;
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

/** `width` scales the horizontal axes alone (default `scale`), so a crown can be broader or slimmer than it is tall. */
export function placed(x: number, y: number, z: number, heading: number, scale = 1, width = scale): Placed {
  return {
    x, z,
    matrix: new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(UP, -heading),
      new THREE.Vector3(width, scale, width),
    ),
  };
}

/**
 * Places a long or deep prop on the plane that best fits the ground under its four feet, so they
 * neither float nor sink on a slope. The shear keeps uprights vertical. `halfX` and `halfZ` are
 * the distances from the origin to the feet along the prop's local axes.
 */
export function seated(
  height: (x: number, z: number) => number, x: number, z: number, heading: number, halfX: number, halfZ: number,
): Placed {
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
  // Local x is (cos h, sin h) in the world and local z is (-sin h, cos h).
  const corner = (lx: number, lz: number): number => height(x + cos * lx - sin * lz, z + sin * lx + cos * lz);
  const [a, b, c, d] = [corner(halfX, halfZ), corner(halfX, -halfZ), corner(-halfX, halfZ), corner(-halfX, -halfZ)];
  const item = placed(x, (a + b + c + d) / 4, z, heading);
  item.matrix.multiply(new THREE.Matrix4().makeShear((a + b - c - d) / (4 * halfX), 0, 0, 0, 0, (a - b + c - d) / (4 * halfZ)));
  return item;
}
