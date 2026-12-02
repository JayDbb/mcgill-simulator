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

/** A cell side for every mesh, or by mesh name (or the name of its group) with the default for the rest. */
export type CellSizes = number | Readonly<Record<string, number>>;

const validCell = (n: number): boolean => Number.isFinite(n) && n >= 64 && n <= 4096;

/**
 * `?cell=N` (measurement only, PERF-501.2): a cell side in metres from 64 to 4096, else the default.
 * `?cell=buildings:192,terrain:768` sets it per mesh; entries that are not valid are left out.
 */
export function cellFromQuery(value: string | null): CellSizes {
  if (value !== null && value.includes(":")) {
    const sizes: Record<string, number> = {};
    for (const entry of value.split(",")) {
      const [name, size] = entry.split(":");
      if (name && size !== undefined && size.trim() !== "" && validCell(Number(size))) sizes[name] = Number(size);
    }
    return sizes;
  }
  const n = value === null || value.trim() === "" ? NaN : Number(value);
  return validCell(n) ? n : CHUNKING.cell;
}

/** The static meshes by name; a group name stands for the meshes in it. */
export const CHUNKED_NAMES = ["terrain", "buildings", "roof-snow", "ground-details"] as const;
export const DETAIL_NAMES: ReadonlySet<string> = new Set(["paint-white", "paint-yellow", "curbs"]);

/** A mesh made for a ring of the progressive load is named "curbs:2": the part before the colon is its kind. */
export const baseName = (name: string): string => name.split(":")[0]!;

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
  /** Kept hidden until it is let go (PERF-506): the first draw of a cell uploads its whole batch of buffers. */
  held?: boolean;
}

export const triangleCount = (geometry: THREE.BufferGeometry): number =>
  (geometry.index ?? geometry.getAttribute("position")).count / 3;

/** Triangles (or corners, for the copies) done before `orderByCellSteps` gives the browser a turn. */
const TURN = 4096;

/**
 * A copy of the geometry with its triangles sorted by the cell their centre lies in, and the range
 * of each cell. The same input always gives the same order, which rebuilding released data relies on.
 * An indexed geometry keeps its vertex attributes and gets a new index.
 */
export function orderByCell(geometry: THREE.BufferGeometry, cell: number): { geometry: THREE.BufferGeometry; ranges: Range[] } {
  return finish(orderByCellSteps(geometry, cell));
}

/**
 * The same in steps of a few thousand triangles, for `sliced`: the largest mesh of the campus has
 * over a million triangles and ordering it in one go is a task of 150 ms and more. Cells are counted
 * and filled into typed arrays, so no list per cell is left for the garbage collector.
 */
export function* orderByCellSteps(geometry: THREE.BufferGeometry, cell: number): Steps<{ geometry: THREE.BufferGeometry; ranges: Range[] }> {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertex = (corner: number): number => (index ? index.getX(corner) : corner);
  const triangles = triangleCount(geometry);
  // Plain arrays are read directly: the accessor calls dominate this loop on a large mesh.
  const direct = !("isInterleavedBufferAttribute" in position) && !(index && "isInterleavedBufferAttribute" in index);
  const xs = position.array;
  const stride = position.itemSize;
  const indices = index?.array;
  // Cells are numbered in the order their first triangle appears.
  const cellIds = new Map<number, number>();
  const cellOf = new Int32Array(triangles);
  const counts: number[] = [];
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
    let id = cellIds.get(key);
    if (id === undefined) {
      cellIds.set(key, (id = counts.length));
      counts.push(0);
    }
    cellOf[t] = id;
    counts[id]!++;
    if (t % TURN === TURN - 1) yield;
  }

  /** For each new corner, the old one. */
  const order = new Uint32Array(triangles * 3);
  const fill = new Int32Array(counts.length);
  let total = 0;
  const first = counts.map((n) => {
    const start = total;
    total += n * 3;
    return start;
  });
  for (let t = 0; t < triangles; t++) {
    const c = cellOf[t]!;
    const at = first[c]! + fill[c]!;
    fill[c]! += 3;
    order[at] = t * 3;
    order[at + 1] = t * 3 + 1;
    order[at + 2] = t * 3 + 2;
    if (t % (TURN * 4) === TURN * 4 - 1) yield;
  }

  const ranges: Range[] = [];
  const point = new THREE.Vector3();
  let turn = 0;
  for (const [id, n] of counts.entries()) {
    const start = first[id]!;
    const end = start + n * 3;
    const box = new THREE.Box3();
    for (let i = start; i < end; i++) {
      box.expandByPoint(point.fromBufferAttribute(position, vertex(order[i]!)));
      if (++turn % (TURN * 3) === 0) yield;
    }
    const sphere = new THREE.Sphere(box.getCenter(new THREE.Vector3()), 0);
    for (let i = start; i < end; i++) {
      point.fromBufferAttribute(position, vertex(order[i]!));
      sphere.radius = Math.max(sphere.radius, sphere.center.distanceTo(point));
      if (++turn % (TURN * 3) === 0) yield;
    }
    ranges.push({ start, count: end - start, box, sphere });
  }

  const out = new THREE.BufferGeometry();
  if (index) {
    for (const [name, attribute] of Object.entries(geometry.attributes)) out.setAttribute(name, attribute);
    const sorted = new Uint32Array(order.length);
    for (let i = 0; i < order.length; i++) {
      sorted[i] = index.getX(order[i]!);
      if (i % (TURN * 8) === TURN * 8 - 1) yield;
    }
    out.setIndex(new THREE.BufferAttribute(sorted, 1));
  } else {
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      const source = attribute as THREE.BufferAttribute;
      const { itemSize } = source;
      const array = new (source.array.constructor as Float32ArrayConstructor)(order.length * itemSize);
      for (let i = 0; i < order.length; i++) {
        for (let k = 0; k < itemSize; k++) array[i * itemSize + k] = source.array[order[i]! * itemSize + k]!;
        if (i % (TURN * 4) === TURN * 4 - 1) yield;
      }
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
  /** The same in turns (`userData.rebuildSteps` if the geometry gave one, else its `rebuild` in one turn). */
  rebuildSteps: (() => Steps<THREE.BufferGeometry>) | null;
  chunks: Chunk[];
}

/** Puts a group with the mesh's name in its place, holding one mesh per cell. */
export function chunkMesh(mesh: THREE.Mesh, cell: number = CHUNKING.cell): ChunkedMesh {
  return finish(chunkMeshSteps(mesh, cell))[0]!;
}

/**
 * Cells of consecutive vertices, from `start` to `end`, as a geometry of their own with the same attributes
 * (not indexed). A buffer is uploaded whole the first time any cell of it is drawn, so a buffer of tens of
 * megabytes is one task of 100-200 ms; in batches of a few megabytes each upload is a short one (PERF-506).
 */
function batchOf(whole: THREE.BufferGeometry, start: number, end: number): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(whole.attributes)) {
    const source = attribute as THREE.BufferAttribute;
    out.setAttribute(name, new THREE.BufferAttribute(source.array.slice(start * source.itemSize, end * source.itemSize), source.itemSize, source.normalized));
  }
  return out;
}

/**
 * Splits a mesh into cells. With `maxBytes` an unindexed mesh whose buffers pass it is split into several
 * geometries, each holding whole cells and at most about that many bytes (a cell larger than that is alone),
 * and the result has one `ChunkedMesh` for each; all their cells are in the one group.
 */
export function* chunkMeshSteps(mesh: THREE.Mesh, cell: number, maxBytes = Infinity): Steps<ChunkedMesh[]> {
  const source = mesh.geometry;
  const again = source.userData.rebuild as (() => THREE.BufferGeometry) | undefined;
  const againSteps = source.userData.rebuildSteps as (() => Steps<THREE.BufferGeometry>) | undefined;
  const { geometry: ordered, ranges } = yield* orderByCellSteps(source, cell);
  // Frees any GPU buffers made while the title scene drew the unsplit mesh.
  source.dispose();
  const group = new THREE.Group();
  group.name = mesh.name;
  // A layer may already have hidden it, such as roof snow out of season.
  group.visible = mesh.visible;
  const detail = DETAIL_NAMES.has(baseName(mesh.name));
  // Runs of whole cells, by vertex bounds in the ordered geometry.
  const vertexBytes = Object.values(ordered.attributes).reduce((sum, attribute) => sum + (attribute as THREE.BufferAttribute).itemSize * 4, 0);
  const batches: { first: number; last: number; start: number; end: number }[] = [];
  for (const [i, range] of ranges.entries()) {
    const open = batches.at(-1);
    // An indexed geometry stays one buffer: its index points into the vertices of all its cells.
    if (!open || (!ordered.getIndex() && (range.start + range.count - open.start) * vertexBytes > maxBytes)) {
      batches.push({ first: i, last: i, start: range.start, end: range.start + range.count });
    } else {
      open.last = i;
      open.end = range.start + range.count;
    }
  }
  const single = batches.length === 1;
  const results: ChunkedMesh[] = [];
  for (const batch of batches) {
    const whole = single ? ordered : batchOf(ordered, batch.start, batch.end);
    const chunks: Chunk[] = [];
    for (let i = batch.first; i <= batch.last; i++) {
      const range = ranges[i]!;
      const part = new THREE.Mesh(cellGeometry(whole, single ? range : { ...range, start: range.start - batch.start }), mesh.material);
      part.name = `${mesh.name}#${i}`;
      part.castShadow = mesh.castShadow;
      part.receiveShadow = mesh.receiveShadow;
      part.renderOrder = mesh.renderOrder;
      group.add(part);
      chunks.push({ mesh: part, sphere: range.sphere, detail });
    }
    results.push({
      name: group.name, whole,
      rebuild: again ? () => {
        const full = orderByCell(again(), cell).geometry;
        return single ? full : batchOf(full, batch.start, batch.end);
      } : null,
      rebuildSteps: again ? function* () {
        const rebuilt = againSteps ? yield* againSteps() : again();
        const full = (yield* orderByCellSteps(rebuilt, cell)).geometry;
        return single ? full : batchOf(full, batch.start, batch.end);
      } : null,
      chunks,
    });
  }
  mesh.parent!.add(group);
  mesh.removeFromParent();
  return results;
}

/** Splits every large mesh listed in `CHUNKED_NAMES`. Call once, after the layers. */
export function chunkScene(scene: THREE.Scene, cell: CellSizes = CHUNKING.cell): ChunkedMesh[] {
  return finish(chunkSteps(scene, cell));
}

/** True for a mesh large enough to split. */
export const chunkable = (object: THREE.Object3D): object is THREE.Mesh =>
  object instanceof THREE.Mesh && !(object instanceof THREE.InstancedMesh) && triangleCount(object.geometry) >= CHUNKING.minTriangles;

/** The same split in steps, one per mesh, for `sliced`. */
export function* chunkSteps(scene: THREE.Scene, cell: CellSizes = CHUNKING.cell): Steps<ChunkedMesh[]> {
  const meshes: THREE.Mesh[] = [];
  for (const name of CHUNKED_NAMES) {
    const found = scene.getObjectByName(name);
    if (!found) continue;
    for (const object of found instanceof THREE.Mesh ? [found] : found.children) if (chunkable(object)) meshes.push(object);
  }
  return yield* chunkSome(meshes, cell);
}

/**
 * Splits these meshes (those large enough), one after another with a turn between. The progressive load
 * calls it for what a ring made, where `chunkSteps` would meet the cells of the rings before it again.
 */
export function* chunkSome(meshes: readonly THREE.Mesh[], cell: CellSizes = CHUNKING.cell, maxBytes = Infinity): Steps<ChunkedMesh[]> {
  const split: ChunkedMesh[] = [];
  for (const mesh of meshes) {
    if (!chunkable(mesh)) continue;
    const kind = baseName(mesh.name);
    split.push(...yield* chunkMeshSteps(mesh, typeof cell === "number" ? cell : (cell[kind] ?? (mesh.parent ? cell[mesh.parent.name] : undefined) ?? CHUNKING.cell), maxBytes));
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
  for (const { mesh, sphere, detail, held } of chunks) {
    if (held) {
      mesh.visible = false;
      continue;
    }
    offset.subVectors(sphere.center, camera.position);
    const fogged = offset.dot(forward) - sphere.radius > fogFar;
    const tiny = detail && offset.length() - sphere.radius > detailDistance;
    mesh.visible = !fogged && !tiny;
  }
}
