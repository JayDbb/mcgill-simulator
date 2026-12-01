/** A tiny vertex-coloured, flat-shaded triangle builder for original low-poly props. */
import * as THREE from "three";

export type Point = readonly [number, number, number];

/** Deterministic random numbers in [0, 1) (mulberry32). */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Kit {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];

  /** Counter-clockwise seen from outside. Faces turned upward take `snow` when given. */
  triangle(a: Point, b: Point, c: Point, color: string, snow?: string): void {
    let used = color;
    if (snow) {
      const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const ny = uz * vx - ux * vz;
      const length = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx) || 1;
      if (ny / length > 0.3) used = snow;
    }
    const rgb = new THREE.Color(used);
    for (const p of [a, b, c]) {
      this.positions.push(p[0], p[1], p[2]);
      this.colors.push(rgb.r, rgb.g, rgb.b);
    }
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: string, snow?: string): void {
    this.triangle(a, b, c, color, snow);
    this.triangle(a, c, d, color, snow);
  }

  /** A tapered prism from `from` to `to`. `caps` closes the far end. */
  limb(from: Point, to: Point, r0: number, r1: number, sides: number, color: string, snow?: string, caps = false): void {
    const axis = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    const side = new THREE.Vector3(Math.abs(axis.y) > 0.95 ? 1 : 0, Math.abs(axis.y) > 0.95 ? 0 : 1, 0).cross(axis).normalize();
    const other = axis.clone().cross(side);
    const ring = (centre: Point, r: number): Point[] => Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(angle) * r, Math.sin(angle) * r];
      return [centre[0] + side.x * c + other.x * s, centre[1] + side.y * c + other.y * s, centre[2] + side.z * c + other.z * s] as const;
    });
    const low = ring(from, r0);
    const high = ring(to, r1);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(low[i]!, low[j]!, high[j]!, high[i]!, color, snow);
    }
    if (caps) for (let i = 0; i < sides; i++) this.triangle(to, high[i]!, high[(i + 1) % sides]!, color, snow);
  }

  /** An upright prism or frustum with a closed top. */
  post(x: number, z: number, y0: number, y1: number, r0: number, r1: number, sides: number, color: string, top?: string): void {
    this.limb([x, y0, z], [x, y1, z], r0, r1, sides, color, undefined, false);
    const point = (i: number): Point => {
      // Matches the ring `limb` makes for a vertical axis.
      const angle = (i / sides) * Math.PI * 2;
      return [x + Math.sin(angle) * r1, y1, z + Math.cos(angle) * r1];
    };
    for (let i = 0; i < sides; i++) this.triangle([x, y1, z], point(i), point(i + 1), top ?? color);
  }

  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, color: string, top?: string): void {
    const [x0, x1, y0, y1, z0, z1] = [cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2, cz - d / 2, cz + d / 2];
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], top ?? color);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color);
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
}
