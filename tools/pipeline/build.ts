/** Pure, offline pack build from the versioned inputs. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { campusBounds, ORIGIN, type Bounds } from "../../src/core/coords.ts";
import { SCHEMA_VERSION, type DataProvenance, type Manifest, type PackFile } from "../../src/pack/schema.ts";
import { encodeOuter } from "../../src/pack/outerPack.ts";
import { encodeWorld } from "../../src/pack/worldPack.ts";
import type { TerrainGrid, WorldData } from "../../src/world/types.ts";
import { barriersFrom, type WallElement } from "./barriers.ts";
import { normalize, type OsmElement, type Overrides } from "./normalize.ts";
import { PATHS } from "./paths.ts";
import { readExtract, windowHash } from "./terrain/extract.ts";
import { terrainFromSource } from "./terrain/grid.ts";
import { OUTER_CELL_SIZE, outerBounds } from "./terrain/outer.ts";
import { estimateHeight, toWindowRings, type SurfaceEstimate } from "./terrain/surface.ts";
import { readSurface } from "./terrain/surfaceExtract.ts";

const hash = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

function packFile(file: string, decoded: Uint8Array): { entry: PackFile; compressed: Buffer } {
  const compressed = gzipSync(decoded, { level: 9 });
  const entry = {
    file, bytes: compressed.length, sha256: hash(compressed), decodedBytes: decoded.length, decodedSha256: hash(decoded),
  };
  return { entry, compressed };
}

/** The coarse grid around the campus, on the inner grid's lattice and height reference. */
function buildOuter(bounds: Bounds, originElevation: number) {
  const { window, sha256 } = readSurface(PATHS.rawOuter);
  const info = readJson<{ retrievedAt: string; etag: string; lastModified: string; centimetresSha256: string; window: Record<string, number> }>(PATHS.rawOuterInfo);
  const georeference = ["cols", "rows", "left", "top", "resX", "resY"] as const;
  if (sha256 !== info.centimetresSha256 || georeference.some((key) => window[key] !== info.window[key])) {
    throw new Error("The outer terrain extract does not match its info file");
  }
  const grid = terrainFromSource(window, outerBounds(bounds), OUTER_CELL_SIZE);
  // terrainFromSource measures from its own source at the origin, here a block mean. Use the inner reference.
  const shift = grid.originElevation! - originElevation;
  const terrain: TerrainGrid = {
    ...grid,
    originElevation,
    heights: grid.heights.map((h) => Math.round((h + shift) * 1000) / 1000 + 0),
  };
  return { terrain, info };
}

export function buildPack() {
  const rawBytes = readFileSync(PATHS.rawOsm);
  const osm = JSON.parse(gunzipSync(rawBytes).toString("utf8")) as { elements: OsmElement[] };
  const info = readJson<{ retrievedAt: string; osmTimestamp: string }>(PATHS.rawOsmInfo);
  const overrides = readJson<Overrides>(PATHS.overrides);
  const bounds = campusBounds();
  const elevation = readExtract(PATHS.rawTerrain);
  const elevationInfo = readJson<{ retrievedAt: string; etag: string; lastModified: string; windowSha256: string; window: Record<string, number | null> }>(PATHS.rawTerrainInfo);
  if (windowHash(elevation) !== elevationInfo.windowSha256) throw new Error("The elevation extract does not match its info file");
  const georeference = ["cols", "rows", "left", "top", "resX", "resY", "noData"] as const;
  if (georeference.some((key) => elevation[key] !== elevationInfo.window[key])) {
    throw new Error("The elevation extract's georeferencing does not match its info file");
  }
  const terrain = terrainFromSource(elevation, bounds);

  const outer = buildOuter(bounds, terrain.originElevation!);

  const surface = readSurface(PATHS.rawSurface);
  const surfaceInfo = readJson<{ retrievedAt: string; etag: string; lastModified: string; centimetresSha256: string; window: Record<string, number> }>(PATHS.rawSurfaceInfo);
  if (surface.sha256 !== surfaceInfo.centimetresSha256) throw new Error("The surface extract does not match its info file");
  const grid = ["cols", "rows", "left", "top", "resX", "resY"] as const;
  if (grid.some((key) => surface.window[key] !== elevation[key] || surface.window[key] !== surfaceInfo.window[key])) {
    throw new Error("The surface extract is not on the terrain extract's grid");
  }
  const estimates = new Map<string, SurfaceEstimate>();
  const { buildings, ways, areas, report } = normalize(osm.elements, overrides, (rings, id) => {
    const estimate = estimateHeight(surface.window, elevation, toWindowRings(rings, elevation));
    estimates.set(id, estimate);
    return estimate.height;
  });
  const heights = {
    buildings,
    withoutSurface: normalize(osm.elements, overrides).buildings,
    estimates,
    tags: new Map(osm.elements.map((e) => [`${e.type}/${e.id}`, e.tags ?? {}])),
  };
  const wallBytes = readFileSync(PATHS.rawWalls);
  const walls = JSON.parse(gunzipSync(wallBytes).toString("utf8")) as { elements: WallElement[] };
  const wallInfo = readJson<{ retrievedAt: string; osmTimestamp: string }>(PATHS.rawWallsInfo);
  const built = barriersFrom(walls.elements, ways, buildings);
  const world: WorldData = { origin: { ...ORIGIN }, bounds, terrain, buildings, ways, areas, barriers: built.barriers };

  const osmProvenance = readJson<DataProvenance>(`${PATHS.provenance}/openstreetmap.json`);
  if (osmProvenance.retrievedAt !== info.retrievedAt) {
    throw new Error(`docs/provenance/openstreetmap.json retrievedAt must be ${info.retrievedAt}`);
  }
  const wallProvenance = readJson<DataProvenance>(`${PATHS.provenance}/openstreetmap-walls.json`);
  if (wallProvenance.retrievedAt !== wallInfo.retrievedAt) {
    throw new Error(`docs/provenance/openstreetmap-walls.json retrievedAt must be ${wallInfo.retrievedAt}`);
  }
  const terrainProvenance = readJson<DataProvenance>(`${PATHS.provenance}/hrdem.json`);
  if (terrainProvenance.retrievedAt !== elevationInfo.retrievedAt) {
    throw new Error(`docs/provenance/hrdem.json retrievedAt must be ${elevationInfo.retrievedAt}`);
  }
  const surfaceProvenance = readJson<DataProvenance>(`${PATHS.provenance}/hrdem-dsm.json`);
  if (surfaceProvenance.retrievedAt !== surfaceInfo.retrievedAt) {
    throw new Error(`docs/provenance/hrdem-dsm.json retrievedAt must be ${surfaceInfo.retrievedAt}`);
  }
  const outerProvenance = readJson<DataProvenance>(`${PATHS.provenance}/hrdem-outer.json`);
  if (outerProvenance.retrievedAt !== outer.info.retrievedAt) {
    throw new Error(`docs/provenance/hrdem-outer.json retrievedAt must be ${outer.info.retrievedAt}`);
  }
  const sources: DataProvenance[] = [
    {
      ...osmProvenance,
      sourceRevision: `OSM data as of ${info.osmTimestamp}; input sha256 ${hash(rawBytes)}`,
    },
    {
      ...wallProvenance,
      sourceRevision: `OSM data as of ${wallInfo.osmTimestamp}; input sha256 ${hash(wallBytes)}`,
    },
    {
      ...terrainProvenance,
      sourceRevision: `ETag ${elevationInfo.etag}, modified ${elevationInfo.lastModified}; window sha256 ${elevationInfo.windowSha256}`,
    },
    {
      ...surfaceProvenance,
      sourceRevision: `ETag ${surfaceInfo.etag}, modified ${surfaceInfo.lastModified}; window sha256 (uint16 cm) ${surfaceInfo.centimetresSha256}`,
    },
    {
      ...outerProvenance,
      sourceRevision: `ETag ${outer.info.etag}, modified ${outer.info.lastModified}; 8 m block means sha256 (uint16 cm) ${outer.info.centimetresSha256}`,
    },
  ];

  const decoded = encodeWorld(world);
  const worldPack = packFile("world.pack.gz", decoded);
  const outerPack = packFile("terrain-outer.pack.gz", encodeOuter(outer.terrain));
  const manifest: Manifest = {
    schema: SCHEMA_VERSION,
    pack: worldPack.entry,
    outerTerrain: {
      pack: outerPack.entry,
      cols: outer.terrain.cols,
      rows: outer.terrain.rows,
      cellSize: outer.terrain.cellSize,
    },
    origin: world.origin,
    bounds,
    terrainSynthetic: terrain.synthetic,
    counts: { buildings: buildings.length, ways: ways.length, areas: areas.length, barriers: built.barriers.length },
    sources,
  };
  return {
    world, report, barrierReport: built.report, decoded, compressed: worldPack.compressed, manifest, heights,
    outer: { terrain: outer.terrain, compressed: outerPack.compressed },
  };
}
