import { fileURLToPath } from "node:url";

const root = (path: string): string => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

export const PROPS_PATHS = {
  raw: root("data/raw/osm-props.json.gz"),
  rawInfo: root("data/raw/osm-props.info.json"),
  placement: root("data/props-placement.json"),
  provenance: root("docs/provenance/openstreetmap-props.json"),
  output: root("public/data/props.json"),
  report: root("data/reports/osm-props.md"),
};
