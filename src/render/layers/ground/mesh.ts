/** A small triangle-soup builder shared by the ground layers. */
import * as THREE from "three";

export type Point = [number, number, number];
export type Color = readonly [number, number, number];

const UPRIGHT = [0, 1, 2] as const;
const FLIPPED = [0, 2, 1] as const;

export class MeshBuilder {
  readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];

  get triangles(): number {
    return this.positions.length / 9;
  }

  vertex(p: Point, normal: Point, u: number, v: number, color?: Color): void {
    this.positions.push(p[0], p[1], p[2]);
    this.normals.push(normal[0], normal[1], normal[2]);
    this.uvs.push(u, v);
    if (color) this.colors.push(color[0], color[1], color[2]);
  }

  /** A flat-shaded triangle, turned so that it faces `toward`. `color` is one colour or one per corner. */
  face(a: Point, b: Point, c: Point, toward: Point, uv: (p: Point) => [number, number], color?: Color | Color[]): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (length < 1e-9) return;
    const flip = nx * toward[0] + ny * toward[1] + nz * toward[2] < 0;
    const sign = flip ? -1 : 1;
    nx *= sign / length;
    ny *= sign / length;
    nz *= sign / length;
    const perVertex = Array.isArray(color?.[0]) ? (color as Color[]) : null;
    const normal: Point = [nx, ny, nz];
    const corners = [a, b, c];
    for (const i of flip ? FLIPPED : UPRIGHT) {
      const p = corners[i]!;
      const [u, v] = uv(p);
      this.vertex(p, normal, u, v, perVertex ? perVertex[i] : (color as Color | undefined));
    }
  }

  quad(a: Point, b: Point, c: Point, d: Point, toward: Point, uv: (p: Point) => [number, number], color?: Color): void {
    this.face(a, b, c, toward, uv, color);
    this.face(a, c, d, toward, uv, color);
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const set = (name: string, data: number[], size: number): void => {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    };
    set("position", this.positions, 3);
    set("normal", this.normals, 3);
    set("uv", this.uvs, 2);
    if (this.colors.length) set("color", this.colors, 3);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** World-planar texture coordinates: `tile` metres per repeat, turned by `angle`. */
export const planarUv = (tile: number, angle = 0): ((p: Point) => [number, number]) => {
  const cos = Math.cos(angle) / tile;
  const sin = Math.sin(angle) / tile;
  return (p) => [p[0] * cos + p[2] * sin, p[2] * cos - p[0] * sin];
};

export const rgb = (hex: string): Color => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
