/** Pure, offline pack build from the versioned inputs. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { campusBounds, ORIGIN } from "../../src/core/coords.ts";
import { SCHEMA_VERSION, type DataProvenance, type Manifest } from "../../src/pack/schema.ts";
import { encodeWorld } from "../../src/pack/worldPack.ts";
import type { WorldData } from "../../src/world/types.ts";
import { normalize, type OsmElement, type Overrides } from "./normalize.ts";
import { PATHS } from "./paths.ts";
import { standInTerrain } from "./standInTerrain.ts";

const hash = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

export function buildPack() {
  const rawBytes = readFileSync(PATHS.rawOsm);
  const osm = JSON.parse(gunzipSync(rawBytes).toString("utf8")) as { elements: OsmElement[] };
  const info = readJson<{ retrievedAt: string; osmTimestamp: string }>(PATHS.rawOsmInfo);
  const { buildings, ways, areas, report } = normalize(osm.elements, readJson<Overrides>(PATHS.overrides));
  const bounds = campusBounds();
  const terrain = standInTerrain(bounds);
  const world: WorldData = { origin: { ...ORIGIN }, bounds, terrain, buildings, ways, areas };

  const osmProvenance = readJson<DataProvenance>(`${PATHS.provenance}/openstreetmap.json`);
  if (osmProvenance.retrievedAt !== info.retrievedAt) {
    throw new Error(`docs/provenance/openstreetmap.json retrievedAt must be ${info.retrievedAt}`);
  }
  const sources: DataProvenance[] = [
    {
      ...osmProvenance,
      sourceRevision: `OSM data as of ${info.osmTimestamp}; input sha256 ${hash(rawBytes)}`,
    },
    readJson<DataProvenance>(`${PATHS.provenance}/stand-in-terrain.json`),
  ];

  const decoded = encodeWorld(world);
  const compressed = gzipSync(decoded, { level: 9 });
  const manifest: Manifest = {
    schema: SCHEMA_VERSION,
    pack: {
      file: "world.pack.gz",
      bytes: compressed.length,
      sha256: hash(compressed),
      decodedBytes: decoded.length,
      decodedSha256: hash(decoded),
    },
    origin: world.origin,
    bounds,
    terrainSynthetic: terrain.synthetic,
    counts: { buildings: buildings.length, ways: ways.length, areas: areas.length },
    sources,
  };
  return { world, report, decoded, compressed, manifest };
}
