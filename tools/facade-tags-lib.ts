import type { OsmStyleTags } from "../src/render/facades/style.ts";
import type { OsmElement } from "./pipeline/normalize.ts";

const KEYS = ["building", "building:material", "roof:shape", "roof:material", "start_date", "amenity"] as const;

export function facadeTags(elements: OsmElement[]): Record<string, OsmStyleTags> {
  const result: Record<string, OsmStyleTags> = {};
  for (const element of [...elements].sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id)) {
    if (!element.tags?.building) continue;
    const kept: Record<string, string> = {};
    for (const key of KEYS) {
      const value = element.tags[key];
      // "building=yes" says nothing about use, so it is left out.
      if (value && !(key === "building" && value === "yes")) kept[key] = value;
    }
    if (Object.keys(kept).length) result[`${element.type}/${element.id}`] = kept;
  }
  return result;
}
