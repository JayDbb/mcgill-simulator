import { toLocal } from "../../src/core/coords.ts";
import { groupRings, ringSelfIntersects, ringsTouch, ringWithin } from "../../src/core/geometry2d.ts";
import type { Area, Building, HeightSource, Way, WayKind } from "../../src/world/types.ts";
import { styleOf } from "./classify.ts";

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

/** "dropped": data left out of the pack. "repaired": changed on the way in. "invalid": kept but wrong. */
export interface Issue {
  id: string;
  name?: string;
  severity: "dropped" | "repaired" | "invalid";
  problem: string;
}

export interface Report {
  excluded: Record<string, number>;
  brokenRings: string[];
  selfIntersecting: string[];
  touchingRings: string[];
  issues: Issue[];
}

/** Rings enclosing less than this, in square metres, are slivers and not footprints. */
export const MIN_RING_AREA = 0.5;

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

/** Shoelace area in square metres. Positive is clockwise on a north-up map, since +z is south. */
export function signedArea(ring: ArrayLike<number>): number {
  let twice = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    twice += ring[i * 2]! * ring[j * 2 + 1]! - ring[j * 2]! * ring[i * 2 + 1]!;
  }
  return twice / 2;
}

function reversed(ring: Float32Array): Float32Array {
  const out = new Float32Array(ring.length);
  for (let i = 0; i < ring.length; i += 2) out.set(ring.subarray(i, i + 2), ring.length - 2 - i);
  return out;
}

/**
 * Drops the closing point, consecutive duplicates and zero-width spikes (A, B, A).
 * Returns the reason when what is left is not a ring.
 */
export function cleanRing(points: OsmPoint[]): { ring: Float32Array; spikes: number } | { reason: string } {
  const flat = toFlat(points);
  const kept: [number, number][] = [];
  const equal = (a: [number, number] | undefined, b: [number, number] | undefined): boolean =>
    !!a && !!b && a[0] === b[0] && a[1] === b[1];
  for (let i = 0; i < flat.length; i += 2) {
    const point: [number, number] = [flat[i]!, flat[i + 1]!];
    if (!equal(point, kept.at(-1))) kept.push(point);
  }
  let spikes = 0;
  for (let changed = true; changed && kept.length > 1;) {
    changed = false;
    if (equal(kept[0], kept.at(-1))) {
      kept.pop();
      changed = true;
      continue;
    }
    for (let i = 0; i < kept.length && kept.length > 2; i++) {
      if (equal(kept[(i + kept.length - 1) % kept.length], kept[(i + 1) % kept.length])) {
        // Remove the tip and one of the two equal neighbours.
        for (const index of [i, (i + 1) % kept.length].sort((a, b) => b - a)) kept.splice(index, 1);
        spikes++;
        changed = true;
        break;
      }
    }
  }
  if (kept.length < 3) return { reason: "has fewer than 3 distinct points" };
  const ring = Float32Array.from(kept.flat());
  // A ring that crosses itself can enclose no net area; it is kept and reported as invalid instead.
  if (Math.abs(signedArea(ring)) < MIN_RING_AREA && !ringSelfIntersects(ring)) {
    return { reason: `encloses under ${MIN_RING_AREA} m2` };
  }
  return { ring, spikes };
}

type Note = (severity: Issue["severity"], problem: string) => void;

/**
 * The element's rings in canonical form: each outer ring followed by its holes,
 * outer rings with positive signed area and holes negative. Null when no outer ring
 * is usable. A bad hole is dropped without losing the building.
 */
function ringsOf(element: OsmElement, note: Note): Float32Array[] | null {
  const raw: { points: OsmPoint[]; inner: boolean }[] = [];
  if (element.type === "way") {
    const g = element.geometry ?? [];
    if (g.length > 3 && same(g[0]!, g.at(-1)!)) raw.push({ points: g, inner: false });
    else note("dropped", g.length ? "way is not a closed ring of 3 or more points" : "no geometry");
  } else {
    const members = (element.members ?? []).filter((m) => m.type === "way");
    const missing = members.filter((m) => !m.geometry?.length).length;
    if (missing) note("invalid", `${missing} member way(s) without geometry`);
    for (const inner of [false, true]) {
      const segments = members.filter((m) => (m.role === "inner") === inner).map((m) => m.geometry ?? []);
      const stitched = stitchRings(segments);
      if (!stitched) note("dropped", `${inner ? "inner" : "outer"} members do not close into rings`);
      else for (const points of stitched) raw.push({ points, inner });
    }
    if (!members.some((m) => m.role !== "inner")) note("dropped", "relation has no outer way");
  }

  const rings: { ring: Float32Array; inner: boolean }[] = [];
  for (const { points, inner } of raw) {
    const cleaned = cleanRing(points);
    const role = inner ? "inner" : "outer";
    if ("reason" in cleaned) note("dropped", `${role} ring ${cleaned.reason}`);
    else {
      if (cleaned.spikes) note("repaired", `removed ${cleaned.spikes} zero-width spike(s) from an ${role} ring`);
      rings.push({ ring: cleaned.ring, inner });
    }
  }
  const outers = rings.filter((r) => !r.inner);
  if (!outers.length) return null;
  const usable = rings.filter(({ ring, inner }) => {
    if (!inner || outers.some((o) => ringWithin(ring, o.ring))) return true;
    note("dropped", "inner ring lies outside every outer ring");
    return false;
  });

  // Nesting is read from the geometry, which is also how the renderer and collision read it.
  const out: Float32Array[] = [];
  const placed = new Set<Float32Array>();
  const place = (ring: Float32Array, hole: boolean): void => {
    placed.add(ring);
    if (usable.find((r) => r.ring === ring)!.inner !== hole) {
      note("invalid", `a ring tagged ${hole ? "outer" : "inner"} nests as ${hole ? "a hole" : "an outer ring"}`);
    }
    out.push((signedArea(ring) > 0) === hole ? reversed(ring) : ring);
  };
  for (const { outer, holes } of groupRings(usable.map((r) => r.ring))) {
    place(outer, false);
    for (const hole of holes) place(hole, true);
  }
  if (out.length !== usable.length || placed.size !== usable.length) {
    note("invalid", "ring nesting is ambiguous; rings kept in source order");
    return usable.map((r) => r.ring);
  }
  return out;
}

/** Drops consecutive repeated points of a polyline. */
function dedupeLine(flat: Float32Array): Float32Array {
  return flat.filter((_, i) => {
    const start = i - (i % 2);
    return start === 0 || flat[start] !== flat[start - 2] || flat[start + 1] !== flat[start - 1];
  });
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
  const report: Report = { excluded: {}, brokenRings: [], selfIntersecting: [], touchingRings: [], issues: [] };
  const exclude = (reason: string): void => {
    report.excluded[reason] = (report.excluded[reason] ?? 0) + 1;
  };

  // Sorting by id keeps the output independent of response order.
  for (const element of [...elements].sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id)) {
    const tags = element.tags ?? {};
    const id = `${element.type}/${element.id}`;
    const note: Note = (severity, problem) =>
      void report.issues.push({ id, ...(tags.name ? { name: tags.name } : {}), severity, problem });
    if (tags.building) {
      if (tags.location === "underground" || Number(tags.layer) < 0) {
        exclude("underground building");
        continue;
      }
      if (tags.building === "roof") {
        exclude("roof-only building");
        continue;
      }
      const rings = ringsOf(element, note);
      if (!rings) {
        report.brokenRings.push(id);
        continue;
      }
      if (rings.some(ringSelfIntersects)) {
        report.selfIntersecting.push(id);
        note("invalid", "a ring crosses itself");
      }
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
        style: styleOf(tags),
        rings,
      });
    } else if (tags.highway && element.type === "way") {
      const kind = wayKind(tags);
      if (!kind) exclude("indoor, underground or unbuilt way");
      else {
        const points = dedupeLine(toFlat(element.geometry ?? []));
        if (points.length >= 4) ways.push({ id, kind, points });
        else note("dropped", "way has fewer than 2 distinct points");
      }
    } else if (tags.leisure || tags.landuse === "grass") {
      const rings = ringsOf(element, note);
      if (!rings) {
        report.brokenRings.push(id);
        continue;
      }
      if (rings.some(ringSelfIntersects)) note("invalid", "a ring crosses itself");
      areas.push({ id, ...(tags.name ? { name: tags.name } : {}), kind: tags.leisure === "pitch" ? "pitch" : "green", rings });
    }
  }
  return { buildings, ways, areas, report };
}
