/**
 * Builds every registered landmark: one geometry in the facade kit's vertex layout, the
 * collision prisms that match it, and the ids of the generic buildings it replaces.
 */
import * as THREE from "three";
import type { Solid, SolidOverrides } from "../../world/collision.ts";
import type { WorldData } from "../../world/types.ts";
import { span } from "../../core/perf.ts";
import { finish, type Steps } from "../../core/slice.ts";
import type { Buffers } from "../facades/geometry.ts";
import { Kit } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { LANDMARKS } from "./registry.ts";

export interface LandmarkRange {
  name: string;
  /** Vertices of this landmark in the geometry, and its prisms in `solids`. */
  start: number;
  count: number;
  solidStart: number;
  solidCount: number;
  datum: number;
}

export interface BuiltLandmarks extends SolidOverrides {
  geometry: THREE.BufferGeometry;
  ranges: LandmarkRange[];
}

interface Memo {
  solids: BuiltLandmarks["solids"];
  replaced: BuiltLandmarks["replaced"];
  ranges: LandmarkRange[];
  /** Forecourts the landmarks pave, as flat world rings. */
  paved: number[][];
  /** Makes a geometry in the facade kit's layout each time it is asked. */
  out: { geometry(): THREE.BufferGeometry };
}

/** The vertex arrays of a landmark build: attribute name, the `Buffers` field and the item size (the order `Buffers.geometry` sets them in). */
const ATTRIBUTES = [
  ["position", "position", 3], ["normal", "normal", 3], ["color", "color", 3], ["aUv", "uv", 2],
  ["aBay", "bay", 4], ["aInfo", "info", 4], ["aExtra", "extra", 4],
] as const;

/**
 * A landmark build in a form that crosses from a worker (PERF-506): plain data and typed arrays, which a
 * message moves without copying the big ones. The build is a pure function of the world, so it can be made anywhere.
 */
export interface LandmarkTransfer {
  solids: PackedSolids;
  replaced: string[];
  ranges: LandmarkRange[];
  /** Forecourts the landmarks pave, as flat world rings, in one array: the length of each, and the numbers. */
  pavedLengths: Uint32Array;
  paved: Float64Array;
  /** Vertex arrays by attribute name. */
  arrays: Record<string, Float32Array>;
}

/**
 * The collision prisms as a few typed arrays. A message full of small objects and small arrays costs the
 * receiving thread over a hundred milliseconds to read (thousands of solids, each with arrays of its own);
 * these arrays move without being read, and `unpackSolids` makes the objects in a few milliseconds.
 */
export interface PackedSolids {
  base: Float64Array;
  top: Float64Array;
  /** Bits 0-3: floor, landable, barrier, passRays are true; bits 4-7: each of them was set at all (so `false` stays `false`). */
  flags: Uint8Array;
  /** Rings of each solid, and numbers (x, z pairs) of each ring, then all of them. */
  ringCount: Uint32Array;
  ringLength: Uint32Array;
  points: Float32Array;
}

const FLAGS = ["floor", "landable", "barrier", "passRays"] as const;

export function packSolids(solids: readonly Solid[]): PackedSolids {
  const rings = solids.reduce((sum, solid) => sum + solid.rings.length, 0);
  const points = solids.reduce((sum, solid) => sum + solid.rings.reduce((inner, ring) => inner + ring.length, 0), 0);
  const packed: PackedSolids = {
    base: new Float64Array(solids.length), top: new Float64Array(solids.length), flags: new Uint8Array(solids.length),
    ringCount: new Uint32Array(solids.length), ringLength: new Uint32Array(rings), points: new Float32Array(points),
  };
  let ringAt = 0;
  let pointAt = 0;
  for (const [i, solid] of solids.entries()) {
    if (solid.water) throw new Error("Landmark solids have no water");
    packed.base[i] = solid.base;
    packed.top[i] = solid.top;
    packed.flags[i] = FLAGS.reduce((bits, name, bit) =>
      bits | (solid[name] ? 1 << bit : 0) | (solid[name] !== undefined ? 16 << bit : 0), 0);
    packed.ringCount[i] = solid.rings.length;
    for (const ring of solid.rings) {
      packed.ringLength[ringAt++] = ring.length;
      packed.points.set(ring, pointAt);
      pointAt += ring.length;
    }
  }
  return packed;
}

export function unpackSolids(packed: PackedSolids): Solid[] {
  const solids: Solid[] = [];
  let ringAt = 0;
  let pointAt = 0;
  for (let i = 0; i < packed.base.length; i++) {
    const rings: Float32Array[] = [];
    for (let k = 0; k < packed.ringCount[i]!; k++) {
      const length = packed.ringLength[ringAt++]!;
      rings.push(packed.points.subarray(pointAt, pointAt + length));
      pointAt += length;
    }
    const flags = packed.flags[i]!;
    const solid: Solid = { rings, base: packed.base[i]!, top: packed.top[i]! };
    for (const [bit, name] of FLAGS.entries()) if (flags & (16 << bit)) solid[name] = (flags & (1 << bit)) !== 0;
    solids.push(solid);
  }
  return solids;
}

/**
 * Where the landmarks are cut in two for two workers: the early ones of the list are the large ones, so a fifth
 * of them is about half of the work (measured: the first 19 of 85 take half the time).
 */
export function landmarkSplit(): number {
  return Math.round(LANDMARKS.length * 0.22);
}

/**
 * The default landmark build as data, in one go: for a worker, which has no frame to keep. With `part` only
 * those landmarks of the list (`from` up to `to`) are built; `mergeTransfers` joins two parts that make the
 * whole, in the order of the list, as one worker would have made it.
 */
export function buildLandmarkTransfer(world: WorldData, part?: { from: number; to: number }): LandmarkTransfer {
  const memo = finish(construct(world, part ? LANDMARKS.slice(part.from, part.to) : LANDMARKS));
  const out = memo.out as Buffers;
  const arrays: Record<string, Float32Array> = {};
  for (const [name, key] of ATTRIBUTES) arrays[name] = Float32Array.from(out[key]);
  const paved = memo.paved;
  return {
    solids: packSolids(memo.solids), replaced: [...memo.replaced], ranges: memo.ranges,
    pavedLengths: Uint32Array.from(paved, (ring) => ring.length), paved: Float64Array.from(paved.flat()), arrays,
  };
}

const concat = <T extends Float32Array | Float64Array | Uint32Array | Uint8Array>(first: T, second: T): T => {
  const joined = new (first.constructor as new (length: number) => T)(first.length + second.length);
  joined.set(first);
  joined.set(second, first.length);
  return joined;
};

/** Two parts of the landmark list, the earlier first, as the one build of both: in turns, for `sliced`. */
export function* mergeTransfers(a: LandmarkTransfer, b: LandmarkTransfer): Steps<LandmarkTransfer> {
  const vertices = a.arrays.position!.length / 3;
  const solids = a.solids.base.length;
  const arrays: Record<string, Float32Array> = {};
  for (const [name] of ATTRIBUTES) {
    arrays[name] = concat(a.arrays[name]!, b.arrays[name]!);
    yield;
  }
  return {
    solids: {
      base: concat(a.solids.base, b.solids.base), top: concat(a.solids.top, b.solids.top),
      flags: concat(a.solids.flags, b.solids.flags), ringCount: concat(a.solids.ringCount, b.solids.ringCount),
      ringLength: concat(a.solids.ringLength, b.solids.ringLength), points: concat(a.solids.points, b.solids.points),
    },
    replaced: [...a.replaced, ...b.replaced],
    ranges: [...a.ranges, ...b.ranges.map((range) => ({ ...range, start: range.start + vertices, solidStart: range.solidStart + solids }))],
    pavedLengths: concat(a.pavedLengths, b.pavedLengths), paved: concat(a.paved, b.paved), arrays,
  };
}

/** The attribute arrays as a geometry that wraps them (no copy). */
function geometryOf(arrays: Record<string, Float32Array>): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const [name, , size] of ATTRIBUTES) geometry.setAttribute(name, new THREE.BufferAttribute(arrays[name]!, size));
  return geometry;
}

/**
 * Takes a build made elsewhere as this world's default landmarks: what `rememberLandmarks` and the first
 * `landmarkSteps` would have kept. The layers that each need the landmarks share it until `forgetLandmarks`.
 */
export function adoptLandmarks(world: WorldData, transfer: LandmarkTransfer): void {
  let at = 0;
  const paved = Array.from(transfer.pavedLengths, (length) => {
    const ring = Array.from(transfer.paved.subarray(at, at + length));
    at += length;
    return ring;
  });
  pavedBy.set(world, paved);
  remembered.set(world, {
    solids: unpackSolids(transfer.solids), replaced: new Set(transfer.replaced), ranges: transfer.ranges, paved,
    out: { geometry: () => geometryOf(transfer.arrays) },
  });
}

/** Worlds whose default landmark build is kept for now, so that the layers that each need it share one. */
const remembered = new Map<WorldData, Memo | null>();

/**
 * While loading, the default landmarks are built three times (collision, ground, facades). From
 * here until `forgetLandmarks`, the first build is kept and the others only copy its vertices into
 * a geometry of their own. The CPU copy is large, so forget it once the layers are made.
 */
export function rememberLandmarks(world: WorldData): void {
  remembered.set(world, null);
}

export function forgetLandmarks(world: WorldData): void {
  remembered.delete(world);
}

export function buildLandmarks(world: WorldData, landmarks: readonly Landmark[] = LANDMARKS): BuiltLandmarks {
  return finish(landmarkSteps(world, landmarks));
}

/** Only the collision prisms: from the remembered build if there is one, without making a geometry. */
export function landmarkSolids(world: WorldData): BuiltLandmarks["solids"] {
  const memo = remembered.get(world);
  if (memo) return memo.solids;
  const built = buildLandmarks(world);
  built.geometry.dispose();
  return built.solids;
}

const pavedBy = new WeakMap<WorldData, number[][]>();

/** Forecourts the landmarks mark with `kit.paved`, as flat world rings (built with the solids, once). */
export function landmarkPaved(world: WorldData): number[][] {
  if (!pavedBy.has(world)) landmarkSolids(world);
  return pavedBy.get(world) ?? [];
}

/** The same build in steps, one per landmark, for `sliced`. */
export function* landmarkSteps(world: WorldData, landmarks: readonly Landmark[] = LANDMARKS): Steps<BuiltLandmarks> {
  const keep = landmarks === LANDMARKS && remembered.has(world);
  const memo = keep ? remembered.get(world) : null;
  const built = memo ?? (yield* construct(world, landmarks));
  if (keep && !memo) remembered.set(world, built);
  // Turning a million numbers into typed arrays is 30 ms of its own.
  yield;
  const geometry = built.out.geometry();
  geometry.computeBoundingSphere();
  return { geometry, solids: built.solids, replaced: built.replaced, ranges: built.ranges };
}

function* construct(world: WorldData, landmarks: readonly Landmark[]): Steps<Memo> {
  const kit = new Kit(world);
  const present = new Set(world.buildings.map((building) => building.id));
  const replaced = new Set<string>();
  const ranges: LandmarkRange[] = [];
  for (const landmark of landmarks) {
    if (![...landmark.replaces, ...(landmark.needs ?? [])].every((id) => present.has(id))) continue;
    const start = kit.out.count;
    const solidStart = kit.solids.length;
    const endBuild = span(`lm:${landmark.name}`);
    landmark.build(kit);
    endBuild();
    const endCull = span(`cull:${landmark.name}`);
    kit.cullFlush(start);
    endCull();
    for (const id of landmark.replaces) replaced.add(id);
    ranges.push({
      name: landmark.name, start, count: kit.out.count - start,
      solidStart, solidCount: kit.solids.length - solidStart, datum: kit.datum,
    });
    yield;
  }
  if (landmarks === LANDMARKS) pavedBy.set(world, kit.pavedRings);
  return { solids: kit.solids, replaced, ranges, out: kit.out, paved: kit.pavedRings };
}
