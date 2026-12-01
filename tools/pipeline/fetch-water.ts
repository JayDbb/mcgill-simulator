/**
 * Downloads the campus water extract. Run only to refresh the versioned input:
 * the water build itself is offline and reads the committed file.
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { CAMPUS_BBOX } from "../../src/core/coords.ts";
import { WATER_PATHS } from "./water/paths.ts";

const { south, west, north, east } = CAMPUS_BBOX;
const query = `[out:json][timeout:60][bbox:${south},${west},${north},${east}];
(nwr["natural"~"^(water|wetland|spring)$"];nwr["water"];nwr["waterway"];nwr["amenity"="fountain"];
nwr["leisure"~"^(swimming_pool|paddling_pool|splash_pad|water_park)$"];nwr["playground"="splash_pad"];
nwr["man_made"~"^(reservoir_covered|water_well|storage_tank)$"];nwr["landuse"~"^(reservoir|basin)$"];);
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

writeFileSync(WATER_PATHS.raw, gzipSync(text, { level: 9 }));
writeFileSync(
  WATER_PATHS.rawInfo,
  `${JSON.stringify({ retrievedAt: new Date().toISOString(), osmTimestamp: parsed.osm3s?.timestamp_osm_base, query }, null, 2)}\n`,
);
console.log(`Saved ${parsed.elements.length} elements (OSM data as of ${parsed.osm3s?.timestamp_osm_base}).`);
console.log("Update docs/provenance/openstreetmap-water.json, then run npm run water:build.");
