import { fileURLToPath } from "node:url";

const root = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export const PATHS = {
  rawOsm: root("data/raw/osm-campus.json.gz"),
  rawOsmInfo: root("data/raw/osm-campus.info.json"),
  rawWalls: root("data/raw/walls/osm-walls.json.gz"),
  rawWallsInfo: root("data/raw/walls/osm-walls.info.json"),
  overrides: root("data/overrides.json"),
  rawTerrain: root("data/raw/hrdem-campus.tpk.gz"),
  rawTerrainInfo: root("data/raw/hrdem-campus.info.json"),
  rawSurface: root("data/raw/hrdem-campus-dsm.tpk.gz"),
  rawSurfaceInfo: root("data/raw/hrdem-campus-dsm.info.json"),
  rawOuter: root("data/raw/hrdem-outer.tpk.gz"),
  rawOuterInfo: root("data/raw/hrdem-outer.info.json"),
  reportDir: root("data/reports"),
  checkpoints: root("data/checkpoints.json"),
  heightReport: root("data/reports/height-check.md"),
  provenance: root("docs/provenance"),
  packDir: root("public/data/pack"),
  pack: root("public/data/pack/world.pack.gz"),
  manifest: root("public/data/pack/manifest.json"),
};
