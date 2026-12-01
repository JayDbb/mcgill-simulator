/** Maps WorldData to and from the TPK1 container. */
import type { Area, Barrier, Building, TerrainGrid, Way, WorldData } from "../world/types.ts";
import { decodePack, encodePack, type PackArray } from "./format.ts";
import { SCHEMA_VERSION } from "./schema.ts";

type WithoutRings<T> = Omit<T, "rings"> & { ringCount: number };

export interface WorldMeta {
  schema: number;
  origin: WorldData["origin"];
  bounds: WorldData["bounds"];
  terrain: Omit<TerrainGrid, "heights">;
  buildings: WithoutRings<Building>[];
  ways: Omit<Way, "points">[];
  areas: WithoutRings<Area>[];
  /** Absent in packs made before barriers; the arrays barrierLengths and barrierCoords go with it. */
  barriers?: Omit<Barrier, "points">[];
}

function concat(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

const lengths = (parts: Float32Array[]): Uint32Array => Uint32Array.from(parts, (p) => p.length / 2);

export function encodeWorld(world: WorldData, shuffle = true): Uint8Array {
  const { heights, ...terrain } = world.terrain;
  const buildingRings = world.buildings.flatMap((b) => b.rings);
  const areaRings = world.areas.flatMap((a) => a.rings);
  const wayLines = world.ways.map((w) => w.points);
  const barrierLines = world.barriers?.map((b) => b.points);
  const meta: WorldMeta = {
    schema: SCHEMA_VERSION,
    origin: world.origin,
    bounds: world.bounds,
    terrain,
    buildings: world.buildings.map(({ rings, ...rest }) => ({ ...rest, ringCount: rings.length })),
    ways: world.ways.map(({ id, kind }) => ({ id, kind })),
    areas: world.areas.map(({ rings, ...rest }) => ({ ...rest, ringCount: rings.length })),
    ...(world.barriers && { barriers: world.barriers.map((barrier) => ({ id: barrier.id, kind: barrier.kind, height: barrier.height, heightSource: barrier.heightSource })) }),
  };
  return encodePack(
    meta,
    {
      terrainHeights: heights,
      buildingRingLengths: lengths(buildingRings),
      buildingCoords: concat(buildingRings),
      wayLengths: lengths(wayLines),
      wayCoords: concat(wayLines),
      areaRingLengths: lengths(areaRings),
      areaCoords: concat(areaRings),
      ...(barrierLines && { barrierLengths: lengths(barrierLines), barrierCoords: concat(barrierLines) }),
    },
    shuffle,
  );
}

function required<T extends PackArray>(arrays: Record<string, PackArray>, name: string, type: new (n: number) => T): T {
  const array = arrays[name];
  if (!(array instanceof type)) throw new Error(`Pack is missing array "${name}" of the expected type`);
  return array;
}

/** Splits a coordinate array back into lines and checks that every point is accounted for. */
function splitter(coords: Float32Array, pointCounts: Uint32Array, label: string) {
  let line = 0;
  let offset = 0;
  return {
    next(): Float32Array {
      const count = pointCounts[line++];
      if (count === undefined || offset + count * 2 > coords.length) throw new Error(`${label}: lengths exceed data`);
      const part = coords.subarray(offset, offset + count * 2);
      offset += count * 2;
      return part;
    },
    finish(): void {
      if (line !== pointCounts.length || offset !== coords.length) throw new Error(`${label}: unused data`);
    },
  };
}

export function decodeWorld(bytes: Uint8Array): WorldData {
  const { meta, arrays } = decodePack<WorldMeta>(bytes);
  if (meta.schema !== SCHEMA_VERSION) throw new Error(`Unsupported world schema ${meta.schema}`);
  const buildingLines = splitter(required(arrays, "buildingCoords", Float32Array), required(arrays, "buildingRingLengths", Uint32Array), "buildings");
  const wayLines = splitter(required(arrays, "wayCoords", Float32Array), required(arrays, "wayLengths", Uint32Array), "ways");
  const areaLines = splitter(required(arrays, "areaCoords", Float32Array), required(arrays, "areaRingLengths", Uint32Array), "areas");
  const barrierLines = meta.barriers
    ? splitter(required(arrays, "barrierCoords", Float32Array), required(arrays, "barrierLengths", Uint32Array), "barriers")
    : null;
  const take = (source: { next(): Float32Array }, count: number): Float32Array[] =>
    Array.from({ length: count }, () => source.next());

  const world: WorldData = {
    origin: meta.origin,
    bounds: meta.bounds,
    terrain: { ...meta.terrain, heights: required(arrays, "terrainHeights", Float32Array) },
    buildings: meta.buildings.map(({ ringCount, ...rest }) => ({ ...rest, rings: take(buildingLines, ringCount) })),
    ways: meta.ways.map((way) => ({ ...way, points: wayLines.next() })),
    areas: meta.areas.map(({ ringCount, ...rest }) => ({ ...rest, rings: take(areaLines, ringCount) })),
    ...(meta.barriers && barrierLines && { barriers: meta.barriers.map((barrier) => ({ ...barrier, points: barrierLines.next() })) }),
  };
  buildingLines.finish();
  wayLines.finish();
  areaLines.finish();
  barrierLines?.finish();
  return world;
}
