/**
 * Splits the large static meshes into square ground cells, so that three can leave out the cells
 * outside the view and outside the sun's shadow box, and hides the cells that are too far to see.
 * It runs after every layer, so layers still see whole meshes. All cells of a mesh share its vertex
 * buffers and differ only in their draw range.
 */
import * as THREE from "three";
import { finish, type Steps } from "../core/slice.ts";

export const CHUNKING = {
  /** Side of a cell in metres. Smaller cells leave out more triangles and cost more draw calls. */
  cell: 384,
  /** Smaller meshes stay whole: splitting them would cost draw calls and save little. */
  minTriangles: 15_000,
  /** Paint and curbs are thinner than one art pixel well before this distance, in metres. */
  detailDistance: 420,
} as const;

/** The static meshes by name; a group name stands for the meshes in it. */
export const CHUNKED_NAMES = ["terrain", "buildings", "roof-snow", "ground-details"] as const;
export const DETAIL_NAMES: ReadonlySet<string> = new Set(["paint-white", "paint-yellow", "curbs"]);

export interface Range {
  /** In indices for an indexed geometry, else in vertices. */
  start: number;
  count: number;
  box: THREE.Box3;
  sphere: THREE.Sphere;
}

export interface Chunk {
  mesh: THREE.Mesh;
  sphere: THREE.Sphere;
  detail: boolean;
}

export const triangleCount = (geometry: THREE.BufferGeometry): number =>
  (geometry.index ?? geometry.getAttribute("position")).count / 3;

/**
 * A copy of the geometry with its triangles sorted by the cell their centre lies in, and the range
 * of each cell. The same input always gives the same order, which rebuilding released data relies on.
 * An indexed geometry keeps its vertex attributes and gets a new index.
 */
export function orderByCell(geometry: THREE.BufferGeometry, cell: number): { geometry: THREE.BufferGeometry; ranges: Range[] } {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertex = (corner: number): number => (index ? index.getX(corner) : corner);
  const triangles = triangleCount(geometry);
  // Plain arrays are read directly: the accessor calls dominate this loop on a large mesh.
  const direct = !("isInterleavedBufferAttribute" in position) && !(index && "isInterleavedBufferAttribute" in index);
  const xs = position.array;
  const stride = position.itemSize;
  const indices = index?.array;
  const cells = new Map<number, number[]>();
  for (let t = 0; t < triangles; t++) {
    let x = 0;
    let z = 0;
    for (let k = 0; k < 3; k++) {
      if (direct) {
        const v = indices ? indices[t * 3 + k]! : t * 3 + k;
        x += xs[v * stride]! / 3;
        z += xs[v * stride + 2]! / 3;
      } else {
        x += position.getX(vertex(t * 3 + k)) / 3;
        z += position.getZ(vertex(t * 3 + k)) / 3;
      }
    }
    // Two cell numbers in one key: cells are kilometres across at most, far inside 16 bits.
    const key = (Math.floor(x / cell) + 32768) * 65536 + (Math.floor(z / cell) + 32768);
    const found = cells.get(key);
    if (found) found.push(t);
    else cells.set(key, [t]);
  }

  /** For each new corner, the old one. */
  const order = new Uint32Array(triangleCount(geometry) * 3);
  const ranges: Range[] = [];
  const point = new THREE.Vector3();
  let start = 0;
  for (const triangles of cells.values()) {
    let at = start;
    const box = new THREE.Box3();
    for (const t of triangles) {
      for (let k = 0; k < 3; k++) {
        order[at++] = t * 3 + k;
        box.expandByPoint(point.fromBufferAttribute(position, vertex(t * 3 + k)));
      }
    }
    const sphere = new THREE.Sphere(box.getCenter(new THREE.Vector3()), 0);
    for (let i = start; i < at; i++) {
      point.fromBufferAttribute(position, vertex(order[i]!));
      sphere.radius = Math.max(sphere.radius, sphere.center.distanceTo(point));
    }
    ranges.push({ start, count: at - start, box, sphere });
    start = at;
  }

  const out = new THREE.BufferGeometry();
  if (index) {
    for (const [name, attribute] of Object.entries(geometry.attributes)) out.setAttribute(name, attribute);
    const sorted = new Uint32Array(order.length);
    order.forEach((old, i) => { sorted[i] = index.getX(old); });
    out.setIndex(new THREE.BufferAttribute(sorted, 1));
  } else {
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      const source = attribute as THREE.BufferAttribute;
      const { itemSize } = source;
      const array = new (source.array.constructor as Float32ArrayConstructor)(order.length * itemSize);
      order.forEach((old, i) => {
        for (let k = 0; k < itemSize; k++) array[i * itemSize + k] = source.array[old * itemSize + k]!;
      });
      out.setAttribute(name, new THREE.BufferAttribute(array, itemSize, source.normalized));
    }
  }
  return { geometry: out, ranges };
}

/** One geometry per cell over the buffers of `whole`. */
export function cellGeometry(whole: THREE.BufferGeometry, range: Range): THREE.BufferGeometry {
  const part = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(whole.attributes)) part.setAttribute(name, attribute);
  part.setIndex(whole.getIndex());
  part.setDrawRange(range.start, range.count);
  // Three would otherwise bound every vertex in the shared buffers, and nothing would be left out.
  part.boundingBox = range.box;
  part.boundingSphere = range.sphere;
  return part;
}

export interface ChunkedMesh {
  name: string;
  /** Holds the shared buffers, for releasing their CPU copies. */
  whole: THREE.BufferGeometry;
  /** Builds the same buffers again, if the geometry said how (`userData.rebuild`). */
  rebuild: (() => THREE.BufferGeometry) | null;
  chunks: Chunk[];
}

/** Puts a group with the mesh's name in its place, holding one mesh per cell. */
export function chunkMesh(mesh: THREE.Mesh, cell: number = CHUNKING.cell): ChunkedMesh {
  const source = mesh.geometry;
  const again = source.userData.rebuild as (() => THREE.BufferGeometry) | undefined;
  const { geometry: whole, ranges } = orderByCell(source, cell);
  // Frees any GPU buffers made while the title scene drew the unsplit mesh.
  source.dispose();
  const group = new THREE.Group();
  group.name = mesh.name;
  // A layer may already have hidden it, such as roof snow out of season.
  group.visible = mesh.visible;
  const detail = DETAIL_NAMES.has(mesh.name);
  const chunks = ranges.map((range, i): Chunk => {
    const part = new THREE.Mesh(cellGeometry(whole, range), mesh.material);
    part.name = `${mesh.name}#${i}`;
    part.castShadow = mesh.castShadow;
    part.receiveShadow = mesh.receiveShadow;
    part.renderOrder = mesh.renderOrder;
    group.add(part);
    return { mesh: part, sphere: range.sphere, detail };
  });
  mesh.parent!.add(group);
  mesh.removeFromParent();
  return { name: group.name, whole, rebuild: again ? () => orderByCell(again(), cell).geometry : null, chunks };
}

/** Splits every large mesh listed in `CHUNKED_NAMES`. Call once, after the layers. */
export function chunkScene(scene: THREE.Scene): ChunkedMesh[] {
  return finish(chunkSteps(scene));
}

/** The same split in steps, one per mesh, for `sliced`. */
export function* chunkSteps(scene: THREE.Scene): Steps<ChunkedMesh[]> {
  const meshes: THREE.Mesh[] = [];
  for (const name of CHUNKED_NAMES) {
    const found = scene.getObjectByName(name);
    if (!found) continue;
    for (const object of found instanceof THREE.Mesh ? [found] : found.children) {
      if (object instanceof THREE.Mesh && !(object instanceof THREE.InstancedMesh) &&
        triangleCount(object.geometry) >= CHUNKING.minTriangles) meshes.push(object);
    }
  }
  const split: ChunkedMesh[] = [];
  for (const mesh of meshes) {
    split.push(chunkMesh(mesh));
    yield;
  }
  return split;
}

const forward = new THREE.Vector3();
const offset = new THREE.Vector3();

/**
 * Distance culling. A cell is hidden when all of it is past the end of the fog, where it would
 * only be flat haze; fog is measured along the view direction, so this is too. Thin details are
 * also hidden beyond `detailDistance`. The frustum test is three's own.
 */
export function cullByDistance(
  chunks: readonly Chunk[], camera: THREE.Camera, fogFar: number, detailDistance: number = CHUNKING.detailDistance,
): void {
  camera.getWorldDirection(forward);
  for (const { mesh, sphere, detail } of chunks) {
    offset.subVectors(sphere.center, camera.position);
    const fogged = offset.dot(forward) - sphere.radius > fogFar;
    const tiny = detail && offset.length() - sphere.radius > detailDistance;
    mesh.visible = !fogged && !tiny;
  }
}
