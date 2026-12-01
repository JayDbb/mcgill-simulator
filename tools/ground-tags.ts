/**
 * Extracts the OSM way tags the ground layer draws from (crossings, lanes, widths, surfaces)
 * out of the committed raw extract, because the world pack keeps only a way's kind.
 * Offline. Rerun after `npm run data:fetch`: node tools/ground-tags.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { PATHS } from "./pipeline/paths.ts";

const KEEP = ["highway", "footway", "crossing", "crossing:markings", "lanes", "lane_markings", "oneway", "width", "surface"];
export const GROUND_TAGS_PATH = "src/render/layers/ground/wayTags.json";

export function extractGroundTags(): string {
  const raw = JSON.parse(gunzipSync(readFileSync(PATHS.rawOsm)).toString("utf8")) as {
    elements: { type: string; id: number; tags?: Record<string, string> }[];
  };
  // Most ways share a few tag sets, so each set is stored once.
  const sets: string[] = [];
  const ways: string[] = [];
  for (const element of raw.elements.filter((e) => e.type === "way" && e.tags?.highway).sort((a, b) => a.id - b.id)) {
    const tags = JSON.stringify(Object.fromEntries(KEEP.flatMap((key) => (element.tags![key] ? [[key, element.tags![key]]] : []))));
    let index = sets.indexOf(tags);
    if (index < 0) index = sets.push(tags) - 1;
    ways.push(`"way/${element.id}":${index}`);
  }
  return `{"sets":[\n${sets.join(",\n")}\n],\n"ways":{\n${ways.join(",\n")}\n}}\n`;
}

if (import.meta.main) {
  writeFileSync(GROUND_TAGS_PATH, extractGroundTags());
  console.log(`wrote ${GROUND_TAGS_PATH}`);
}
