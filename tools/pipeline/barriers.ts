/**
 * Walls, fences, railings and gates from the OSM extract in data/raw/walls/ to `Barrier` runs.
 *
 * Every run is solid end to end: the build cuts openings where a mapped way crosses or runs along
 * a barrier and around gates, and drops the parts inside buildings. That keeps every mapped path,
 * flight of steps and gate walkable and lets the renderer and the collision draw each run as is.
 */
import { toLocal } from "../../src/core/coords.ts";
import { pointInRings } from "../../src/core/geometry2d.ts";
import type { Barrier, BarrierKind, Building, Way, WayKind } from "../../src/world/types.ts";

export interface WallElement {
  type: "node" | "way" | "relation";
  id: number;
  tags?: Record<string, string>;
  lat?: number;
  lon?: number;
  geometry?: { lat: number; lon: number }[];
}

/** Heights of ours for barriers without a tag, in metres. Recorded as defaults in the pack. */
export const DEFAULT_HEIGHT = { wall: 1.8, retaining: 1.2, fence: 1.5, railing: 1.0 } as const satisfies Record<BarrierKind, number>;
/** A chain-link fence is taller than other fences. */
const CHAIN_LINK_HEIGHT = 1.8;
const GUARD_RAIL_HEIGHT = 0.8;
/** Tagged heights outside this are taken for typos. */
const HEIGHT_RANGE = [0.2, 12] as const;

/** Half-width of the opening cut where a mapped way meets a barrier, measured from the way's line. */
export const OPENING: Readonly<Record<WayKind, number>> = { road: 1.5, path: 1.2, steps: 1.2 };
/** Radius of the opening around a gate, lift gate or entrance. */
export const GATE_OPENING = 1.6;
/** Rails beside steps stand this far outside the treads (half of the assumed 2.4 m width, plus a margin). */
const HANDRAIL_OFFSET = 1.3;

const KINDS: Record<string, BarrierKind> = {
  wall: "wall", city_wall: "wall", retaining_wall: "retaining", fence: "fence", guard_rail: "railing", handrail: "railing",
};
const GATES = new Set(["gate", "swing_gate", "lift_gate", "sliding_gate", "entrance", "kissing_gate", "turnstile", "stile"]);

/** Spacing of the checks for openings along a line, and the bisection that finds each edge. */
const SAMPLE = 0.25;
/** Runs shorter than this are slivers left between two openings. */
const MIN_RUN = 0.3;

interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function boxOf(flat: ArrayLike<number>): Box {
  const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (let i = 0; i + 1 < flat.length; i += 2) {
    box.minX = Math.min(box.minX, flat[i]!);
    box.maxX = Math.max(box.maxX, flat[i]!);
    box.minZ = Math.min(box.minZ, flat[i + 1]!);
    box.maxZ = Math.max(box.maxZ, flat[i + 1]!);
  }
  return box;
}

const mm = (v: number): number => Math.round(v * 1000) / 1000;

export interface BarrierReport {
  sourceLines: number;
  runs: number;
  /** Metres of barrier line before and after the openings and building cuts. */
  metresMapped: number;
  metresKept: number;
  byKind: Record<BarrierKind, number>;
  defaultHeights: number;
  gates: number;
  handrailFlights: number;
  skipped: string[];
}

type Point = [number, number];

function project(points: { lat: number; lon: number }[]): Point[] {
  const out: Point[] = [];
  for (const point of points) {
    const { x, z } = toLocal(point);
    const next: Point = [mm(x), mm(z)];
    const last = out.at(-1);
    if (!last || last[0] !== next[0] || last[1] !== next[1]) out.push(next);
  }
  return out;
}

function distanceToLine(x: number, z: number, line: ArrayLike<number>): number {
  let best = Infinity;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const [ax, az, bx, bz] = [line[i]!, line[i + 1]!, line[i + 2]!, line[i + 3]!];
    const dx = bx - ax;
    const dz = bz - az;
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lengthSq));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

function heightOf(tags: Record<string, string>, kind: BarrierKind): { height: number; source: Barrier["heightSource"] } {
  const tagged = Number.parseFloat(tags.height ?? "");
  if (tagged >= HEIGHT_RANGE[0] && tagged <= HEIGHT_RANGE[1]) return { height: mm(tagged), source: "tag" };
  if (kind === "fence" && tags.fence_type === "chain_link") return { height: CHAIN_LINK_HEIGHT, source: "default" };
  if (tags.barrier === "guard_rail") return { height: GUARD_RAIL_HEIGHT, source: "default" };
  return { height: DEFAULT_HEIGHT[kind], source: "default" };
}

function kindOf(tags: Record<string, string>): BarrierKind | null {
  const kind = KINDS[tags.barrier ?? ""];
  if (!kind) return null;
  return kind === "fence" && tags.fence_type === "railing" ? "railing" : kind;
}

/** The line moved sideways by `offset` (positive: to the left of its direction), corners at the mean normal. */
function offsetLine(line: Point[], offset: number): Point[] {
  const normals = line.slice(1).map(([bx, bz], i) => {
    const [ax, az] = line[i]!;
    const length = Math.hypot(bx - ax, bz - az) || 1;
    // Left of the direction: with +x east and +z south, left of east is north, which is -z.
    return [(bz - az) / length, -(bx - ax) / length] as Point;
  });
  return line.map((point, i): Point => {
    const before = normals[i - 1] ?? normals[i]!;
    const after = normals[i] ?? normals[i - 1]!;
    let nx = before[0] + after[0];
    let nz = before[1] + after[1];
    const length = Math.hypot(nx, nz) || 1;
    nx /= length;
    nz /= length;
    // Keeps the distance from each segment equal to the offset at a bend.
    const scale = 1 / Math.max(0.5, nx * after[0] + nz * after[1]);
    return [mm(point[0] + nx * offset * scale), mm(point[1] + nz * offset * scale)];
  });
}

interface Source {
  id: string;
  kind: BarrierKind;
  height: number;
  heightSource: Barrier["heightSource"];
  line: Point[];
  /** The way this line belongs to, which it may run beside. */
  own?: string;
  /** A gate or entrance that is a line: it is open along its length. */
  openings?: boolean;
}

export function barriersFrom(
  elements: readonly WallElement[], ways: readonly Way[], buildings: readonly Building[],
): { barriers: Barrier[]; report: BarrierReport } {
  const report: BarrierReport = {
    sourceLines: 0, runs: 0, metresMapped: 0, metresKept: 0, byKind: { wall: 0, retaining: 0, fence: 0, railing: 0 },
    defaultHeights: 0, gates: 0, handrailFlights: 0, skipped: [],
  };
  const sorted = [...elements].sort((a, b) => (a.type === b.type ? a.id - b.id : a.type < b.type ? -1 : 1));
  const sources: Source[] = [];
  const gatePoints: Point[] = [];
  const gateLines: Point[][] = [];
  const wayIds = new Set(ways.map((w) => w.id));

  for (const element of sorted) {
    const tags = element.tags ?? {};
    const name = `${element.type}/${element.id}`;
    if (element.type === "node" && GATES.has(tags.barrier ?? "") && Number.isFinite(element.lat) && Number.isFinite(element.lon)) {
      const { x, z } = toLocal({ lat: element.lat!, lon: element.lon! });
      gatePoints.push([mm(x), mm(z)]);
      report.gates++;
      continue;
    }
    if (element.type !== "way" || !element.geometry || element.geometry.length < 2) continue;
    const underground = tags.location === "underground" || tags.tunnel === "yes" || Number(tags.layer) < 0;
    if (GATES.has(tags.barrier ?? "")) {
      gateLines.push(project(element.geometry));
      report.gates++;
      continue;
    }
    if (tags.highway === "steps" && tags.handrail && tags.handrail !== "no") {
      if (underground || tags.indoor === "yes") continue;
      if (!wayIds.has(name)) {
        report.skipped.push(`${name}: steps with a handrail that the pack does not draw`);
        continue;
      }
      const line = project(element.geometry);
      if (line.length < 2) continue;
      const sides = tags.handrail === "left" ? [1] : tags.handrail === "right" ? [-1] : tags.handrail === "yes" || tags.handrail === "both" ? [1, -1] : [];
      const half = Number.parseFloat(tags.width ?? "") > 0.5 && Number.parseFloat(tags.width ?? "") < 30
        ? Number.parseFloat(tags.width!) / 2 + 0.1 : HANDRAIL_OFFSET;
      report.handrailFlights++;
      for (const side of sides) {
        sources.push({
          id: `${name}:${side > 0 ? "left" : "right"}`, kind: "railing", height: DEFAULT_HEIGHT.railing, heightSource: "default",
          line: offsetLine(line, side * half), own: name,
        });
      }
      continue;
    }
    const kind = kindOf(tags);
    if (!kind) continue;
    if (underground) {
      report.skipped.push(`${name}: underground`);
      continue;
    }
    const line = project(element.geometry);
    if (line.length < 2) continue;
    const { height, source } = heightOf(tags, kind);
    sources.push({ id: name, kind, height, heightSource: source, line });
  }

  const buildingRings = buildings.filter((b) => b.solid).map((b) => ({ rings: b.rings, box: boxOf(b.rings.flatMap((r) => Array.from(r))) }));
  const wayBoxes = ways.map((way) => ({ way, box: boxOf(way.points) }));
  const gateBoxes = gateLines.map((line) => ({ line: line.flat(), box: boxOf(line.flat()) }));
  /** What can open the line, found once per line so that each check looks only at what is near. */
  const openerFor = (source: Source): ((x: number, z: number) => boolean) => {
    const box = boxOf(source.line.flat());
    const near = (other: Box, reach: number): boolean =>
      other.minX - reach <= box.maxX && other.maxX + reach >= box.minX && other.minZ - reach <= box.maxZ && other.maxZ + reach >= box.minZ;
    const gatesHere = gatePoints.filter(([x, z]) => near({ minX: x, maxX: x, minZ: z, maxZ: z }, GATE_OPENING));
    const gateLinesHere = gateBoxes.filter((g) => near(g.box, GATE_OPENING));
    const waysHere = wayBoxes.filter((w) => w.way.id !== source.own && near(w.box, OPENING[w.way.kind]));
    const buildingsHere = buildingRings.filter((b) => near(b.box, 0));
    return (x, z) => {
      for (const point of gatesHere) if (Math.hypot(x - point[0], z - point[1]) < GATE_OPENING) return true;
      for (const gate of gateLinesHere) if (distanceToLine(x, z, gate.line) < GATE_OPENING) return true;
      for (const { way } of waysHere) if (distanceToLine(x, z, way.points) < OPENING[way.kind]) return true;
      return buildingsHere.some((b) => pointInRings(x, z, b.rings));
    };
  };

  const barriers: Barrier[] = [];
  for (const source of sources) {
    report.sourceLines++;
    const { line } = source;
    const cumulative = [0];
    for (let i = 1; i < line.length; i++) {
      cumulative.push(cumulative[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
    }
    const total = cumulative.at(-1)!;
    if (total < MIN_RUN) continue;
    const at = (s: number): Point => {
      let i = 1;
      while (i < line.length - 1 && cumulative[i]! < s) i++;
      const span = cumulative[i]! - cumulative[i - 1]!;
      const t = span === 0 ? 0 : (s - cumulative[i - 1]!) / span;
      return [line[i - 1]![0] + (line[i]![0] - line[i - 1]![0]) * t, line[i - 1]![1] + (line[i]![1] - line[i - 1]![1]) * t];
    };
    const opener = openerFor(source);
    const isClosed = (s: number): boolean => !opener(...at(s));
    // Where, within (s0, s1], the state flips from `state`.
    const edge = (s0: number, s1: number, state: boolean): number => {
      let [low, high] = [s0, s1];
      for (let i = 0; i < 16; i++) {
        const mid = (low + high) / 2;
        if (isClosed(mid) === state) low = mid;
        else high = mid;
      }
      return (low + high) / 2;
    };
    const intervals: [number, number][] = [];
    let state = isClosed(0);
    let start = state ? 0 : -1;
    let previous = 0;
    const steps = Math.ceil(total / SAMPLE);
    for (let k = 1; k <= steps; k++) {
      const s = Math.min(total, (k * total) / steps);
      const now = isClosed(s);
      if (now !== state) {
        const flip = edge(previous, s, state);
        if (state) intervals.push([start, flip]);
        else start = flip;
        state = now;
      }
      previous = s;
    }
    if (state) intervals.push([start, total]);

    report.metresMapped += total;
    let n = 0;
    for (const [s0, s1] of intervals) {
      if (s1 - s0 < MIN_RUN) continue;
      const pts: Point[] = [at(s0)];
      for (let i = 1; i < line.length - 1; i++) if (cumulative[i]! > s0 + 1e-6 && cumulative[i]! < s1 - 1e-6) pts.push(line[i]!);
      pts.push(at(s1));
      const rounded = pts.map(([x, z]): Point => [mm(x), mm(z)]);
      const points = Float32Array.from(rounded.flat());
      barriers.push({ id: `${source.id}#${n++}`, kind: source.kind, height: source.height, heightSource: source.heightSource, points });
      report.metresKept += s1 - s0;
      report.byKind[source.kind]++;
      if (source.heightSource === "default") report.defaultHeights++;
    }
  }
  report.runs = barriers.length;
  return { barriers, report };
}
