import { fileURLToPath } from "node:url";

const root = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export const PATHS = {
  rawOsm: root("data/raw/osm-campus.json.gz"),
  rawOsmInfo: root("data/raw/osm-campus.info.json"),
  overrides: root("data/overrides.json"),
  rawTerrain: root("data/raw/hrdem-campus.tpk.gz"),
  rawTerrainInfo: root("data/raw/hrdem-campus.info.json"),
  checkpoints: root("data/checkpoints.json"),
  heightReport: root("data/reports/height-check.md"),
  report: root("data/reports/osm-quality.md"),
  provenance: root("docs/provenance"),
  packDir: root("public/data/pack"),
  pack: root("public/data/pack/world.pack.gz"),
  manifest: root("public/data/pack/manifest.json"),
};
