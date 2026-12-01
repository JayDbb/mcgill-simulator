/**
 * Writes data/facade-osm-tags.json: the OSM tags that steer facade styles, which the
 * world pack does not carry. Derived from the committed extract (ODbL, © OpenStreetMap
 * contributors; see docs/provenance/openstreetmap.json). Run after data:fetch.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { facadeTags } from "./facade-tags-lib.ts";

const extract = JSON.parse(gunzipSync(readFileSync("data/raw/osm-campus.json.gz")).toString("utf8"));
writeFileSync("data/facade-osm-tags.json", `${JSON.stringify(facadeTags(extract.elements))}\n`);
