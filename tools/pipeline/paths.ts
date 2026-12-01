import { fileURLToPath } from "node:url";

const root = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export const PATHS = {
  rawOsm: root("data/raw/osm-campus.json.gz"),
  rawOsmInfo: root("data/raw/osm-campus.info.json"),
  overrides: root("data/overrides.json"),
  report: root("data/reports/osm-quality.md"),
  provenance: root("docs/provenance"),
  packDir: root("public/data/pack"),
  pack: root("public/data/pack/world.pack.gz"),
  manifest: root("public/data/pack/manifest.json"),
};
