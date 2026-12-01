import type { Bounds, LatLon } from "../core/coords.ts";

export const SCHEMA_VERSION = 2;

/** SPEC.md section 10.4. */
export interface DataProvenance {
  sourceName: string;
  sourceUrl: string;
  license: string;
  retrievedAt: string;
  sourceRevision?: string;
  transformations: string[];
}

export interface PackFile {
  file: string;
  bytes: number;
  sha256: string;
  decodedBytes: number;
  decodedSha256: string;
}

export interface Manifest {
  schema: number;
  pack: PackFile;
  /** The coarse terrain around the campus (src/pack/outerPack.ts). */
  outerTerrain: { pack: PackFile; cols: number; rows: number; cellSize: number };
  origin: LatLon;
  bounds: Bounds;
  terrainSynthetic: boolean;
  counts: { buildings: number; ways: number; areas: number; barriers?: number };
  sources: DataProvenance[];
}
