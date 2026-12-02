/**
 * Builds every registered landmark: one geometry in the facade kit's vertex layout, the
 * collision prisms that match it, and the ids of the generic buildings it replaces.
 */
import * as THREE from "three";
import type { SolidOverrides } from "../../world/collision.ts";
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
  solids: BuiltLandmarks["solids"];
  replaced: string[];
  ranges: LandmarkRange[];
  /** Forecourts the landmarks pave, as flat world rings. */
  paved: number[][];
  /** Vertex arrays by attribute name. */
  arrays: Record<string, Float32Array>;
}

/** The whole default landmark build as data, in one go: for a worker, which has no frame to keep. */
export function buildLandmarkTransfer(world: WorldData): LandmarkTransfer {
  const memo = finish(construct(world, LANDMARKS));
  const out = memo.out as Buffers;
  const arrays: Record<string, Float32Array> = {};
  for (const [name, key] of ATTRIBUTES) arrays[name] = Float32Array.from(out[key]);
  return {
    solids: memo.solids as LandmarkTransfer["solids"], replaced: [...memo.replaced], ranges: memo.ranges,
    paved: pavedBy.get(world) ?? [], arrays,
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
  pavedBy.set(world, transfer.paved);
  remembered.set(world, {
    solids: transfer.solids, replaced: new Set(transfer.replaced), ranges: transfer.ranges,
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
  return { solids: kit.solids, replaced, ranges, out: kit.out };
}
