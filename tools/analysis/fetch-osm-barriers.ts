/**
 * DATA-002.6: walls, cliffs, embankments and the university grounds in the campus box.
 * An analysis input only; the pack build does not read it. Needs network.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { CAMPUS_BBOX } from "../../src/core/coords.ts";

const path = (name: string): string => fileURLToPath(new URL(`../../data/raw/${name}`, import.meta.url));
const { south, west, north, east } = CAMPUS_BBOX;
const query = `[out:json][timeout:60][bbox:${south},${west},${north},${east}];
(way["barrier"~"^(retaining_wall|wall|city_wall|fence|guard_rail)$"];
way["man_made"="embankment"];way["embankment"="yes"];way["natural"="cliff"];
way["amenity"="university"];relation["amenity"="university"];);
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

const bytes = gzipSync(text, { level: 9 });
writeFileSync(path("osm-barriers.json.gz"), bytes);
writeFileSync(
  path("osm-barriers.info.json"),
  `${JSON.stringify({ retrievedAt: new Date().toISOString(), osmTimestamp: parsed.osm3s?.timestamp_osm_base, query, sha256: createHash("sha256").update(bytes).digest("hex") }, null, 2)}\n`,
);
console.log(`Saved ${parsed.elements.length} elements (${bytes.length} bytes).`);
