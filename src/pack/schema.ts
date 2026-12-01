import type { Bounds, LatLon } from "../core/coords.ts";

export const SCHEMA_VERSION = 1;

/** SPEC.md section 10.4. */
export interface DataProvenance {
  sourceName: string;
  sourceUrl: string;
  license: string;
  retrievedAt: string;
  sourceRevision?: string;
  transformations: string[];
}

export interface Manifest {
  schema: number;
  pack: { file: string; bytes: number; sha256: string; decodedBytes: number; decodedSha256: string };
  origin: LatLon;
  bounds: Bounds;
  terrainSynthetic: boolean;
  counts: { buildings: number; ways: number; areas: number };
  sources: DataProvenance[];
}
