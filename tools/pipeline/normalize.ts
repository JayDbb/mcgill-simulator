import { toLocal } from "../../src/core/coords.ts";
import { ringSelfIntersects, ringsTouch } from "../../src/core/geometry2d.ts";
import type { Area, Building, HeightSource, Way, WayKind } from "../../src/world/types.ts";

interface OsmPoint {
  lat: number;
  lon: number;
}

export interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  tags?: Record<string, string>;
  geometry?: OsmPoint[];
  members?: { type: string; role: string; geometry?: OsmPoint[] }[];
}

export type Overrides = Record<string, { solid?: boolean; height?: number; reason: string }>;

export interface Report {
  excluded: Record<string, number>;
  brokenRings: string[];
  selfIntersecting: string[];
  touchingRings: string[];
}

export const DEFAULT_HEIGHT = 10;
export const LEVEL_HEIGHT = 3.5;

const same = (a: OsmPoint, b: OsmPoint): boolean => a.lat === b.lat && a.lon === b.lon;
const round = (v: number): number => Math.round(v * 100) / 100;

function toFlat(points: OsmPoint[]): Float32Array {
  const out: number[] = [];
  for (const point of points) {
    const { x, z } = toLocal(point);
    out.push(round(x), round(z));
  }
  return Float32Array.from(out);
}

/** Joins relation member ways end to end. Returns null if any ring cannot close. */
export function stitchRings(segments: OsmPoint[][]): OsmPoint[][] | null {
  const open = segments.filter((s) => s.length > 1).map((s) => [...s]);
  const rings: OsmPoint[][] = [];
  while (open.length) {
    const ring = open.shift()!;
    while (!same(ring[0]!, ring.at(-1)!)) {
      const end = ring.at(-1)!;
      const index = open.findIndex((s) => same(s[0]!, end) || same(s.at(-1)!, end));
      if (index < 0) return null;
      const [next] = open.splice(index, 1) as [OsmPoint[]];
      if (!same(next[0]!, end)) next.reverse();
      ring.push(...next.slice(1));
    }
    rings.push(ring);
  }
  return rings;
}

/** Drops the closing point and consecutive duplicates; null when fewer than 3 points remain. */
function cleanRing(points: OsmPoint[]): Float32Array | null {
  const flat = toFlat(points);
  const out: number[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    if (flat[i] !== out.at(-2) || flat[i + 1] !== out.at(-1)) out.push(flat[i]!, flat[i + 1]!);
  }
  if (out.length >= 4 && out[0] === out.at(-2) && out[1] === out.at(-1)) out.length -= 2;
  return out.length >= 6 ? Float32Array.from(out) : null;
}

function ringsOf(element: OsmElement): Float32Array[] | null {
  let raw: OsmPoint[][] | null;
  if (element.type === "way") {
    const g = element.geometry ?? [];
    raw = g.length > 3 && same(g[0]!, g.at(-1)!) ? [g] : null;
  } else {
    const members = (element.members ?? []).filter((m) => m.type === "way");
    const outer = stitchRings(members.filter((m) => m.role !== "inner").map((m) => m.geometry ?? []));
    const inner = stitchRings(members.filter((m) => m.role === "inner").map((m) => m.geometry ?? []));
    raw = outer?.length && inner ? [...outer, ...inner] : null;
  }
  if (!raw) return null;
  const rings = raw.map(cleanRing);
  return rings.every((r) => r !== null) ? (rings as Float32Array[]) : null;
}

/** The `height` tag in metres, or null when missing or in a form that is not read. */
export function taggedHeight(tags: Record<string, string>): number | null {
  const tagged = /^\s*(\d+(?:\.\d+)?)\s*(m)?\s*$/.exec(tags.height ?? "");
  return tagged && Number(tagged[1]) > 0 ? Number(tagged[1]) : null;
}

/** A height guessed from `building:levels`, or null. */
export function levelsHeight(tags: Record<string, string>): number | null {
  const levels = Number(tags["building:levels"]);
  return Number.isFinite(levels) && levels > 0 ? levels * LEVEL_HEIGHT : null;
}

/** Priority: override, height tag, surface model, levels tag, default (data/reports/building-heights.md). */
export function heightOf(
  tags: Record<string, string>,
  { override, surface }: { override?: number | undefined; surface?: number | null } = {},
): { height: number; source: HeightSource } {
  if (override !== undefined) return { height: override, source: "override" };
  const tagged = taggedHeight(tags);
  if (tagged !== null) return { height: tagged, source: "height-tag" };
  if (surface !== undefined && surface !== null) return { height: surface, source: "surface-model" };
  const levels = levelsHeight(tags);
  if (levels !== null) return { height: levels, source: "levels-tag" };
  return { height: DEFAULT_HEIGHT, source: "default" };
}

function wayKind(tags: Record<string, string>): WayKind | null {
  const highway = tags.highway!;
  if (["corridor", "elevator", "construction", "proposed", "bus_stop", "platform"].includes(highway)) return null;
  if (tags.tunnel === "yes" || tags.indoor === "yes") return null;
  if (highway === "steps") return "steps";
  return ["footway", "path", "pedestrian", "cycleway"].includes(highway) ? "path" : "road";
}

/** `surfaceHeight` is asked for every kept building; without it, only overrides, tags and the default apply. */
export function normalize(
  elements: OsmElement[],
  overrides: Overrides,
  surfaceHeight?: (rings: Float32Array[], id: string) => number | null,
) {
  const buildings: Building[] = [];
  const ways: Way[] = [];
  const areas: Area[] = [];
  const report: Report = { excluded: {}, brokenRings: [], selfIntersecting: [], touchingRings: [] };
  const exclude = (reason: string): void => {
    report.excluded[reason] = (report.excluded[reason] ?? 0) + 1;
  };

  // Sorting by id keeps the output independent of response order.
  for (const element of [...elements].sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id)) {
    const tags = element.tags ?? {};
    const id = `${element.type}/${element.id}`;
    if (tags.building) {
      if (tags.location === "underground" || Number(tags.layer) < 0) {
        exclude("underground building");
        continue;
      }
      if (tags.building === "roof") {
        exclude("roof-only building");
        continue;
      }
      const rings = ringsOf(element);
      if (!rings) {
        report.brokenRings.push(id);
        continue;
      }
      if (rings.some(ringSelfIntersects)) report.selfIntersecting.push(id);
      if (rings.some((a, i) => rings.slice(i + 1).some((b) => ringsTouch(a, b)))) {
        report.touchingRings.push(`${id}${tags.name ? ` (${tags.name})` : ""}`);
      }
      const override = overrides[id];
      const { height, source } = heightOf(tags, { override: override?.height, surface: surfaceHeight?.(rings, id) ?? null });
      buildings.push({
        id,
        ...(tags.name ? { name: tags.name } : {}),
        height,
        heightSource: source,
        solid: override?.solid ?? true,
        rings,
      });
    } else if (tags.highway && element.type === "way") {
      const kind = wayKind(tags);
      if (!kind) exclude("indoor, underground or unbuilt way");
      else if ((element.geometry?.length ?? 0) > 1) ways.push({ id, kind, points: toFlat(element.geometry!) });
    } else if (tags.leisure || tags.landuse === "grass") {
      const rings = ringsOf(element);
      if (!rings) {
        report.brokenRings.push(id);
        continue;
      }
      areas.push({ id, ...(tags.name ? { name: tags.name } : {}), kind: tags.leisure === "pitch" ? "pitch" : "green", rings });
    }
  }
  return { buildings, ways, areas, report };
}
