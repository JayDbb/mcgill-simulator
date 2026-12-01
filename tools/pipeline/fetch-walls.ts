/**
 * Downloads the walls, fences, railings and gates in the campus box into their own directory,
 * data/raw/walls/. Run only to refresh the versioned input: the pack build is offline and
 * reads the committed file. The response is untrusted data; the build checks every element.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { gzipSync } from "node:zlib";
import { CAMPUS_BBOX } from "../../src/core/coords.ts";
import { PATHS } from "./paths.ts";

const { south, west, north, east } = CAMPUS_BBOX;
const GATES = "gate|swing_gate|lift_gate|sliding_gate|entrance|kissing_gate|turnstile|stile";
const query = `[out:json][timeout:60][bbox:${south},${west},${north},${east}];
(way["barrier"~"^(wall|retaining_wall|city_wall|fence|guard_rail|handrail)$"];
way["barrier"~"^(${GATES})$"];
node["barrier"~"^(${GATES})$"];
way["highway"="steps"]["handrail"];);
out body geom;`;

let text: string;
for (let attempt = 0, wait = 5000; ; attempt++, wait *= 2) {
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "User-Agent": "campus-sim-dev/0.1" },
    body: new URLSearchParams({ data: query }),
  });
  if (response.ok) {
    text = await response.text();
    break;
  }
  if (attempt >= 5) throw new Error(`Overpass request failed: ${response.status}`);
  console.log(`Overpass answered ${response.status}; retrying in ${wait / 1000} s`);
  await new Promise((resolve) => setTimeout(resolve, wait));
}
const parsed = JSON.parse(text) as { elements?: unknown[]; osm3s?: { timestamp_osm_base?: string }; remark?: string };
if (!parsed.elements?.length || parsed.remark) throw new Error(`Incomplete Overpass response: ${parsed.remark ?? "no elements"}`);

mkdirSync(dirname(PATHS.rawWalls), { recursive: true });
writeFileSync(PATHS.rawWalls, gzipSync(text, { level: 9 }));
writeFileSync(
  PATHS.rawWallsInfo,
  `${JSON.stringify({ retrievedAt: new Date().toISOString(), osmTimestamp: parsed.osm3s?.timestamp_osm_base, query }, null, 2)}\n`,
);
console.log(`Saved ${parsed.elements.length} elements (OSM data as of ${parsed.osm3s?.timestamp_osm_base}).`);
console.log("Update docs/provenance/openstreetmap-walls.json, then run npm run data:build.");
