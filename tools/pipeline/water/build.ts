/** Pure, offline build of data/water.json from the versioned extract. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { toLocal, type LatLon } from "../../../src/core/coords.ts";
import { WATER_PATHS } from "./paths.ts";

export interface WaterElement {
  type: "node" | "way" | "relation";
  id: number;
  tags?: Record<string, string>;
  geometry?: LatLon[];
}

export interface WaterFeature {
  /** OSM element, such as "way/143868597". */
  id: string;
  kind: "fountain" | "stream";
  name?: string;
  /** Flat [x, z, ...] in local metres: a closed outline (first point not repeated) or a polyline. */
  points: number[];
}

/** What the game draws, and why the rest is left out. Only mapped outlines and lines count. */
export function classify(element: WaterElement): { kind: WaterFeature["kind"] } | { dropped: string } {
  const tags = element.tags ?? {};
  const line = element.geometry ?? [];
  if (tags.indoor || Number(tags.level ?? 0) < 0) return { dropped: "indoor or underground" };
  if (tags.tunnel || Number(tags.layer ?? 0) < 0) return { dropped: "culvert or tunnel" };
  if (tags.leisure === "swimming_pool") return { dropped: "swimming pool (private or abandoned)" };
  if (tags.amenity === "fountain") {
    const [first, last] = [line[0], line.at(-1)];
    const closed = line.length > 3 && first!.lat === last!.lat && first!.lon === last!.lon;
    return closed ? { kind: "fountain" } : { dropped: "fountain without a mapped outline" };
  }
  if (tags.waterway === "stream" && line.length > 1) return { kind: "stream" };
  return { dropped: "not a drawn kind" };
}

const round = (v: number): number => Math.round(v * 100) / 100;

export function buildWater() {
  const raw = readFileSync(WATER_PATHS.raw);
  const info = JSON.parse(readFileSync(WATER_PATHS.rawInfo, "utf8")) as { retrievedAt: string; osmTimestamp: string };
  const provenance = JSON.parse(readFileSync(WATER_PATHS.provenance, "utf8")) as { retrievedAt: string };
  if (provenance.retrievedAt !== info.retrievedAt) {
    throw new Error(`docs/provenance/openstreetmap-water.json retrievedAt must be ${info.retrievedAt}`);
  }
  const { elements } = JSON.parse(gunzipSync(raw).toString("utf8")) as { elements: WaterElement[] };
  const features: WaterFeature[] = [];
  const dropped: Record<string, string[]> = {};
  for (const element of [...elements].sort((a, b) => a.id - b.id)) {
    const id = `${element.type}/${element.id}`;
    const result = classify(element);
    if ("dropped" in result) {
      (dropped[result.dropped] ??= []).push(id);
      continue;
    }
    const line = element.geometry!.map(toLocal);
    if (result.kind === "fountain") line.pop();
    const name = element.tags?.name;
    features.push({ id, kind: result.kind, ...(name ? { name } : {}), points: line.flatMap((p) => [round(p.x), round(p.z)]) });
  }
  const file = {
    sources: [{
      ...provenance,
      sourceRevision: `OSM data as of ${info.osmTimestamp}; input sha256 ${createHash("sha256").update(raw).digest("hex")}`,
    }],
    dropped,
    features,
  };
  return { file, json: `${JSON.stringify(file)}\n` };
}
