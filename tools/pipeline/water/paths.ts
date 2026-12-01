import { fileURLToPath } from "node:url";

const root = (path: string): string => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

export const WATER_PATHS = {
  raw: root("data/raw/osm-water.json.gz"),
  rawInfo: root("data/raw/osm-water.info.json"),
  provenance: root("docs/provenance/openstreetmap-water.json"),
  output: root("data/water.json"),
};
