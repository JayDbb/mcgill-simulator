/**
 * ART-104.1: snow lying on roofs, as a separate cap over whatever the mesh named "buildings" (and
 * its children) draws, so it does not depend on how that geometry is made. Cosmetic only. Register
 * it after any layer that reshapes the buildings.
 */
import * as THREE from "three";
import { environmentOf } from "../environment.ts";
import { surfaceLayer } from "../facades/atlas.ts";
import { KIND } from "../facades/geometry.ts";
import { finish, sliced, type Steps } from "../../core/slice.ts";
import type { AsyncLayerFactory, LookContext } from "../layer.ts";
import { MeshBuilder, planarUv, rgb, type Point } from "./ground/mesh.ts";
import { SNOW_GLOW } from "./ground/terrainMaterial.ts";

export const ROOF_SNOW = { depth: 0.12, minUp: 0.85, minHeight: 2.2 } as const;

const TOP = rgb("#d8e1f2");
const SIDE = rgb("#a9b8d6");

/**
 * Slate roofs are steep, but a dark slate pitch still holds a layer of snow, which is what makes the
 * campus read as winter from the street. They carry it down to about 63 degrees; copper stays bare.
 */
const SLATE_MIN_UP = 0.45;
const SLATE = surfaceLayer("slate");

const BARE_CELL = 4;

/** Copper and the like, and foliage (which has its own seasonal dusting): no roof snow. */
const staysBare = (kind: number): boolean => kind === KIND.bare || kind === KIND.leaf;

/**
 * Whether a surface that stays bare lies within the thickness of a cap, such as the eave of a
 * copper roof just above a deck: a cap there would cut through it.
 */
function bareIndex(triangles: readonly THREE.Triangle[]): (p: Point) => boolean {
  const cells = new Map<string, THREE.Triangle[]>();
  for (const t of triangles) {
    const xs = [t.a.x, t.b.x, t.c.x];
    const zs = [t.a.z, t.b.z, t.c.z];
    for (let i = Math.floor(Math.min(...xs) / BARE_CELL); i <= Math.floor(Math.max(...xs) / BARE_CELL); i++) {
      for (let j = Math.floor(Math.min(...zs) / BARE_CELL); j <= Math.floor(Math.max(...zs) / BARE_CELL); j++) {
        const list = cells.get(`${i},${j}`);
        if (list) list.push(t);
        else cells.set(`${i},${j}`, [t]);
      }
    }
  }
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  const hit = new THREE.Vector3();
  return ([x, y, z]) => {
    // From just above the roof under the cap to just above the cap.
    ray.origin.set(x, y + 0.005, z);
    return (cells.get(`${Math.floor(x / BARE_CELL)},${Math.floor(z / BARE_CELL)}`) ?? [])
      .some((t) => ray.intersectTriangle(t.a, t.b, t.c, false, hit) !== null && hit.y - y <= ROOF_SNOW.depth + 0.005);
  };
}

/** Points of a face that are checked: its middle and one near each corner. */
const SAMPLES = [[1 / 3, 1 / 3, 1 / 3], [0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.1, 0.1, 0.8]] as const;

/**
 * `minUp` is the least upward part of a face normal that holds snow (0.85 is a pitch of about
 * 32 degrees), so steeper copper and slate stay visible.
 */

/** Caps every such face well above the ground, with a thin edge where each patch ends. */
export function roofSnowGeometry(
  source: THREE.Object3D, terrainHeight: LookContext["collision"]["terrainHeight"],
): MeshBuilder {
  return finish(roofSnowSteps(source, terrainHeight));
}

/** Faces handled between two steps, so that a slice stays short. */
const FACES_PER_STEP = 1500;

/** The same build in steps, for `sliced`. */
export function* roofSnowSteps(
  source: THREE.Object3D, terrainHeight: LookContext["collision"]["terrainHeight"],
): Steps<MeshBuilder> {
  const cap = new MeshBuilder();
  const uv = planarUv(6);
  const edges = new Map<string, { a: Point; b: Point; inner: Point; uses: number }>();
  const name = (p: Point): string => p.map((v) => Math.round(v * 20)).join(",");
  source.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  source.traverse((object) => {
    if (object instanceof THREE.Mesh && !(object instanceof THREE.InstancedMesh)) meshes.push(object);
  });
  for (const object of meshes) {
    const geometry = object.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute("position");
    const index = geometry.getIndex();
    // Facade geometry marks surfaces that stay free of snow, such as copper domes.
    const info = geometry.getAttribute("aInfo") as THREE.BufferAttribute | undefined;
    const count = index ? index.count : position.count;
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
    const normal = new THREE.Vector3();
    const bare: THREE.Triangle[] = [];
    for (let i = 0; info && i < count; i += 3) {
      if (i % (3 * FACES_PER_STEP) === 0) yield;
      if (!staysBare(info.getZ(index ? index.getX(i) : i))) continue;
      const [a, b, c] = [0, 1, 2].map((k) =>
        new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(object.matrixWorld));
      bare.push(new THREE.Triangle(a, b, c));
    }
    const underBare = bareIndex(bare);
    for (let i = 0; i < count; i += 3) {
      if (i % (3 * FACES_PER_STEP) === 0) yield;
      if (info && staysBare(info.getZ(index ? index.getX(i) : i))) continue;
      for (let k = 0; k < 3; k++) {
        v[k]!.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(object.matrixWorld);
      }
      THREE.Triangle.getNormal(v[0], v[1], v[2], normal);
      const slate = info !== undefined && Math.abs(info.getX(index ? index.getX(i) : i) - SLATE) < 0.5;
      if (normal.y < (slate ? SLATE_MIN_UP : ROOF_SNOW.minUp)) continue;
      const x = (v[0].x + v[1].x + v[2].x) / 3;
      const z = (v[0].z + v[1].z + v[2].z) / 3;
      if ((v[0].y + v[1].y + v[2].y) / 3 - terrainHeight(x, z) < ROOF_SNOW.minHeight) continue;
      if (bare.length && SAMPLES.some(([a, b, c]) => underBare([
        v[0].x * a + v[1].x * b + v[2].x * c, v[0].y * a + v[1].y * b + v[2].y * c, v[0].z * a + v[1].z * b + v[2].z * c,
      ]))) continue;
      const p = v.map((q): Point => [q.x, q.y + ROOF_SNOW.depth, q.z]) as [Point, Point, Point];
      cap.face(p[0], p[1], p[2], [0, 1, 0], uv, TOP);
      for (let k = 0; k < 3; k++) {
        const a = p[k]!, b = p[(k + 1) % 3]!;
        const key = [name(a), name(b)].sort().join("|");
        const edge = edges.get(key);
        if (edge) edge.uses++;
        else edges.set(key, { a, b, inner: p[(k + 2) % 3]!, uses: 1 });
      }
    }
  }
  let walked = 0;
  for (const { a, b, inner, uses } of edges.values()) {
    if (++walked % 1500 === 0) yield;
    if (uses !== 1) continue;
    const down = (p: Point): Point => [p[0], p[1] - ROOF_SNOW.depth - 0.02, p[2]];
    // Outward: square to the edge, away from the triangle it belongs to.
    let nx = b[2] - a[2];
    let nz = a[0] - b[0];
    if (nx * (a[0] - inner[0]) + nz * (a[2] - inner[2]) < 0) {
      nx = -nx;
      nz = -nz;
    }
    cap.quad(a, b, down(b), down(a), [nx, 0, nz], uv, SIDE);
  }
  return cap;
}

export const roofSnow: AsyncLayerFactory = async ({ scene, collision }) => {
  const buildings = scene.getObjectByName("buildings");
  if (!buildings) return {};
  const cap = await sliced(roofSnowSteps(buildings, (x, z) => collision.terrainHeight(x, z)));
  if (cap.triangles) {
    const mesh = new THREE.Mesh(cap.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: SNOW_GLOW }));
    mesh.name = "roof-snow";
    // Like the roofs under it.
    mesh.receiveShadow = true;
    scene.add(mesh);
    return {
      update() {
        // By name: once loaded, render/chunks.ts puts a group of cells in the mesh's place.
        const caps = scene.getObjectByName("roof-snow");
        if (caps) caps.visible = environmentOf(scene).snowCover > 0;
      },
    };
  }
  return {};
};
