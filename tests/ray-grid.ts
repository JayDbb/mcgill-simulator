import * as THREE from "three";

/**
 * The nearest front-facing hit of a ray on one non-indexed triangle mesh, the same answer as
 * `THREE.Raycaster.intersectObject` on a single-sided mesh, found through a uniform grid over the
 * triangles' x/z extents instead of a test against every triangle. Built once per mesh.
 */
export class RayGrid {
  private readonly pos: Float32Array;
  private readonly minX: number;
  private readonly minZ: number;
  private readonly cell: number;
  private readonly nx: number;
  private readonly nz: number;
  private readonly cells: number[][];
  private readonly stamp: Int32Array;
  private serial = 0;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly ray = new THREE.Ray();
  private readonly hit = new THREE.Vector3();

  constructor(mesh: THREE.Mesh, cell = 2) {
    this.pos = mesh.geometry.getAttribute("position").array as Float32Array;
    const count = this.pos.length / 9;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < this.pos.length; i += 3) {
      minX = Math.min(minX, this.pos[i]!); maxX = Math.max(maxX, this.pos[i]!);
      minZ = Math.min(minZ, this.pos[i + 2]!); maxZ = Math.max(maxZ, this.pos[i + 2]!);
    }
    this.minX = minX - 1e-3;
    this.minZ = minZ - 1e-3;
    this.cell = cell;
    this.nx = Math.max(1, Math.ceil((maxX - this.minX) / cell) + 1);
    this.nz = Math.max(1, Math.ceil((maxZ - this.minZ) / cell) + 1);
    this.cells = Array.from({ length: this.nx * this.nz }, () => []);
    this.stamp = new Int32Array(count);
    for (let t = 0; t < count; t++) {
      const o = t * 9;
      const xs = [this.pos[o]!, this.pos[o + 3]!, this.pos[o + 6]!];
      const zs = [this.pos[o + 2]!, this.pos[o + 5]!, this.pos[o + 8]!];
      const x0 = this.col(Math.min(...xs)), x1 = this.col(Math.max(...xs));
      const z0 = this.row(Math.min(...zs)), z1 = this.row(Math.max(...zs));
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) this.cells[j * this.nx + i]!.push(t);
    }
  }

  private col(x: number): number { return Math.min(this.nx - 1, Math.max(0, Math.floor((x - this.minX) / this.cell))); }
  private row(z: number): number { return Math.min(this.nz - 1, Math.max(0, Math.floor((z - this.minZ) / this.cell))); }

  /** Distance to the nearest drawn (front-facing) surface along a unit direction, or Infinity within `far`. */
  distance(origin: THREE.Vector3, direction: THREE.Vector3, far = 400): number {
    this.ray.set(origin, direction);
    this.serial++;
    let best = Infinity;
    const test = (list: number[]): void => {
      for (const t of list) {
        if (this.stamp[t] === this.serial) continue;
        this.stamp[t] = this.serial;
        const o = t * 9;
        this.a.set(this.pos[o]!, this.pos[o + 1]!, this.pos[o + 2]!);
        this.b.set(this.pos[o + 3]!, this.pos[o + 4]!, this.pos[o + 5]!);
        this.c.set(this.pos[o + 6]!, this.pos[o + 7]!, this.pos[o + 8]!);
        if (!this.ray.intersectTriangle(this.a, this.b, this.c, true, this.hit)) continue;
        const d = this.hit.distanceTo(origin);
        if (d <= far && d < best) best = d;
      }
    };
    // Walk the cells the ray crosses in x/z (Amanatides and Woo; the direction is a unit vector, so the
    // parameter is a distance), stopping once the nearest hit lies behind the cell boundary reached.
    const maxX = this.minX + this.nx * this.cell, maxZ = this.minZ + this.nz * this.cell;
    let s0 = 0, s1 = far;
    for (const [o, d, lo, hi] of [[origin.x, direction.x, this.minX, maxX], [origin.z, direction.z, this.minZ, maxZ]] as const) {
      if (Math.abs(d) < 1e-12) {
        if (o < lo || o >= hi) return Infinity;
        continue;
      }
      const t0 = (lo - o) / d, t1 = (hi - o) / d;
      s0 = Math.max(s0, Math.min(t0, t1));
      s1 = Math.min(s1, Math.max(t0, t1));
    }
    if (s0 > s1) return Infinity;
    const px = origin.x + direction.x * s0, pz = origin.z + direction.z * s0;
    let i = this.col(px), j = this.row(pz);
    const stepI = Math.sign(direction.x), stepJ = Math.sign(direction.z);
    const boundary = (index: number, step: number, base: number): number => base + (step > 0 ? index + 1 : index) * this.cell;
    let tx = stepI === 0 ? Infinity : s0 + (boundary(i, stepI, this.minX) - px) / direction.x;
    let tz = stepJ === 0 ? Infinity : s0 + (boundary(j, stepJ, this.minZ) - pz) / direction.z;
    const dx = stepI === 0 ? Infinity : Math.abs(this.cell / direction.x);
    const dz = stepJ === 0 ? Infinity : Math.abs(this.cell / direction.z);
    for (;;) {
      test(this.cells[j * this.nx + i]!);
      const t = Math.min(tx, tz);
      if (best <= t || t > s1) break;
      if (tx < tz) { i += stepI; tx += dx; } else { j += stepJ; tz += dz; }
      if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) break;
    }
    return best;
  }
}
