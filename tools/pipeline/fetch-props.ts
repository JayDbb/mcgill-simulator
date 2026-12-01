/**
 * Downloads the street-furniture and tree extract. Run only to refresh the versioned
 * input: the props build itself is offline and reads the committed file.
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { CAMPUS_BBOX } from "../../src/core/coords.ts";
import { PROPS_PATHS } from "./props/paths.ts";

const { south, west, north, east } = CAMPUS_BBOX;
const query = `[out:json][timeout:60][bbox:${south},${west},${north},${east}];
(node["natural"="tree"];way["natural"="tree_row"];
node["highway"="street_lamp"];
nwr["amenity"~"^(bench|waste_basket|bicycle_parking)$"];
node["barrier"="bollard"];);
out body geom;`;

const response = await fetch("https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: { "User-Agent": "campus-sim-dev/0.1" },
  body: new URLSearchParams({ data: query }),
});
if (!response.ok) throw new Error(`Overpass request failed: ${response.status}`);
const text = await response.text();
const parsed = JSON.parse(text) as { elements?: unknown[]; osm3s?: { timestamp_osm_base?: string }; remark?: string };
if (!parsed.elements?.length || parsed.remark) throw new Error(`Incomplete Overpass response: ${parsed.remark ?? "no elements"}`);

writeFileSync(PROPS_PATHS.raw, gzipSync(text, { level: 9 }));
writeFileSync(
  PROPS_PATHS.rawInfo,
  `${JSON.stringify({ retrievedAt: new Date().toISOString(), osmTimestamp: parsed.osm3s?.timestamp_osm_base, query }, null, 2)}\n`,
);
console.log(`Saved ${parsed.elements.length} elements (OSM data as of ${parsed.osm3s?.timestamp_osm_base}).`);
console.log("Update docs/provenance/openstreetmap-props.json, then run npm run props:build.");
