/**
 * One merged geometry for every building: walls over the collision footprint, a
 * projecting cornice, doors, and roofs that start at the top of the collision prism.
 * Nothing is drawn lower than that top as a roof, so roofs never hide inside it.
 *
 * Vertex attributes (see material.ts):
 *   aUv    metres along the wall run (or across the roof), and metres above floor 0
 *   aBay   bays in the run, fitted bay width, fitted storey height, storeys
 *   aInfo  surface layer, opening layer, kind, window seed (24 bits)
 *   aExtra metres above the ground, door bay (-1 for none), door top, lit share
 */
import * as THREE from "three";
import { finish, type Steps } from "../../core/slice.ts";
import { groupRings, pointInRings, ringSelfIntersects, type Ring } from "../../core/geometry2d.ts";
import { buildingExtent } from "../../world/collision.ts";
import { sampleTerrain } from "../../world/terrain.ts";
import type { Building, WorldData } from "../../world/types.ts";
import { openingLayer, surfaceLayer } from "./atlas.ts";
import { mix32 } from "./hash.ts";
import { facadeStyle, type FacadeOverride, type FacadeStyle, type OsmStyleTags, type RoofShape } from "./style.ts";

/**
 * The last three are used by hand-built landmarks. `pane` is one window or lamp that fills its
 * quad, lit by `Face.lit`; `bare` is a plain surface that gets no roof snow; `lit` is a plain
 * surface washed with warm light, at strength `Face.lit`; `leaf` is ivy, a flower, a hedge or a shrub
 * that follows the season (season.ts) and gets no roof snow, `Face.lit` naming what it is.
 */
export const KIND = { wall: 0, roof: 1, cornice: 2, door: 3, shopWall: 4, pane: 5, bare: 6, lit: 7, leaf: 8 } as const;

/** Where one building sits in the merged geometry. */
export interface FacadeRange {
  id: string;
  start: number;
  count: number;
  style: FacadeStyle;
  /** The shape actually drawn; a footprint that cannot take a pitched roof gets a flat one. */
  roofShape: RoofShape;
  doors: number;
}

export interface FacadeInput {
  tags?: Record<string, OsmStyleTags>;
  overrides?: Record<string, FacadeOverride>;
  /** Buildings drawn elsewhere, such as hand-built landmarks. */
  exclude?: ReadonlySet<string>;
  /** Only these buildings (a ring of the progressive load, PERF-506); all of them when absent. */
  include?: ReadonlySet<string>;
}

export type P2 = readonly [number, number];
export type P3 = readonly [number, number, number];

export interface Corner {
  p: P3;
  u: number;
  v: number;
  ground: number;
  /** Linear RGB for this corner alone (weathered stone); the face colour is used without it. */
  color?: readonly [number, number, number];
}

export interface Face {
  /** Linear RGB multiplier; without it the buffer's grey tint is used. */
  color?: P3;
  /** Overrides the buffer's lit share; the light strength for `pane` and `lit`. */
  lit?: number;
  kind: number;
  layer: number;
  opening: number;
  bay: readonly [number, number, number, number];
  seed: number;
  door: readonly [number, number];
}

export const NO_BAYS = [0, 1, 1, 0] as const;
export const NO_DOOR = [-1, 0] as const;
const WALL_STEP = 4;
const CORNICE_DROP = 0.45;
const CORNICE_LIP = 0.12;
const DOOR_WIDTH = 1.8;
const DOOR_HEIGHT = 2.7;

export class Buffers {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly color: number[] = [];
  readonly uv: number[] = [];
  readonly bay: number[] = [];
  readonly info: number[] = [];
  readonly extra: number[] = [];
  tint = 1;
  lit = 0;

  get count(): number {
    return this.position.length / 3;
  }

  /** A triangle that faces along `toward`, whatever order its corners arrive in. */
  triangle(a: Corner, b: Corner, c: Corner, toward: P3, face: Face): void {
    const e0 = b.p[0] - a.p[0], e1 = b.p[1] - a.p[1], e2 = b.p[2] - a.p[2];
    const f0 = c.p[0] - a.p[0], f1 = c.p[1] - a.p[1], f2 = c.p[2] - a.p[2];
    const n0 = e1 * f2 - e2 * f1, n1 = e2 * f0 - e0 * f2, n2 = e0 * f1 - e1 * f0;
    const length = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2);
    if (length < 1e-6) return;
    let second = b, third = c;
    let sign = 1 / length;
    if (n0 * toward[0] + n1 * toward[1] + n2 * toward[2] < 0) {
      second = c;
      third = b;
      sign = -sign;
    }
    const nx = n0 * sign, ny = n1 * sign, nz = n2 * sign;
    const [cr, cg, cb] = face.color ?? [this.tint, this.tint, this.tint];
    const [b0, b1, b2, b3] = face.bay;
    const door0 = face.door[0], door1 = face.door[1], lit = face.lit ?? this.lit;
    const { position, normal, color, uv, bay, info, extra } = this;
    for (const corner of [a, second, third]) {
      position.push(corner.p[0], corner.p[1], corner.p[2]);
      normal.push(nx, ny, nz);
      color.push(...(corner.color ?? [cr, cg, cb]));
      uv.push(corner.u, corner.v);
      bay.push(b0, b1, b2, b3);
      info.push(face.layer, face.opening, face.kind, face.seed);
      extra.push(corner.ground, door0, door1, lit);
    }
  }

  quad(a: Corner, b: Corner, c: Corner, d: Corner, toward: P3, face: Face): void {
    this.triangle(a, b, c, toward, face);
    this.triangle(a, c, d, toward, face);
  }

  /** Drops vertex ranges `[from, to)` (whole triangles). Ranges must not overlap. */
  remove(ranges: readonly (readonly [number, number])[]): void {
    if (!ranges.length) return;
    const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
    const total = this.count;
    const arrays: [number[], number][] = [[this.position, 3], [this.normal, 3], [this.color, 3], [this.uv, 2],
      [this.bay, 4], [this.info, 4], [this.extra, 4]];
    for (const [array, size] of arrays) {
      let write = sorted[0]![0] * size;
      for (let i = 0; i < sorted.length; i++) {
        const end = (sorted[i + 1]?.[0] ?? total) * size;
        for (let read = sorted[i]![1] * size; read < end; read++) array[write++] = array[read]!;
      }
      array.length = write;
    }
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const set = (name: string, values: number[], size: number): void => {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
    };
    set("position", this.position, 3);
    set("normal", this.normal, 3);
    set("color", this.color, 3);
    set("aUv", this.uv, 2);
    set("aBay", this.bay, 4);
    set("aInfo", this.info, 4);
    set("aExtra", this.extra, 4);
    return geometry;
  }
}

const points = (ring: Ring): P2[] =>
  Array.from({ length: ring.length / 2 }, (_, i) => [ring[i * 2]!, ring[i * 2 + 1]!] as const);

const area = (ring: P2[]): number =>
  ring.reduce((sum, [x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length]!;
    return sum + (x * nz - nx * z) / 2;
  }, 0);

/** Positive area for outlines, negative for holes, so that `outward` always points out of the solid. */
function orient(ring: P2[], positive: boolean): P2[] {
  return area(ring) > 0 === positive ? ring : [...ring].reverse();
}

const direction = (a: P2, b: P2): P2 => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
};

const outward = (d: P2): P2 => [d[1], -d[0]];
const distance = (a: P2, b: P2): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Each corner moved `by` metres along the outward miter; negative moves into the solid. */
function offsetRing(ring: P2[], by: number): P2[] {
  return ring.map((p, i) => {
    const n1 = outward(direction(ring[(i + ring.length - 1) % ring.length]!, p));
    const n2 = outward(direction(p, ring[(i + 1) % ring.length]!));
    // The floor on the denominator keeps sharp corners from shooting far away.
    const scale = by / Math.max(0.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * scale, p[1] + (n1[1] + n2[1]) * scale] as const;
  });
}

/** Removes corners that lie within `tolerance` of the line between their neighbours. */
function simplify(ring: P2[], tolerance: number): P2[] {
  const out = [...ring];
  while (out.length > 3) {
    let best = -1;
    let least = tolerance;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i + out.length - 1) % out.length]!;
      const b = out[(i + 1) % out.length]!;
      const d = direction(a, b);
      const off = Math.abs((out[i]![0] - a[0]) * d[1] - (out[i]![1] - a[1]) * d[0]);
      if (off < least) {
        least = off;
        best = i;
      }
    }
    if (best < 0) break;
    out.splice(best, 1);
  }
  return out;
}

/** A stretch of wall that reads as straight, which windows are fitted to. */
interface Run {
  edges: { a: P2; b: P2; start: number; length: number }[];
  length: number;
  outer: boolean;
}

/** Joins consecutive edges that turn by less than about 8 degrees. */
export function wallRuns(ring: P2[], outer: boolean): Run[] {
  const n = ring.length;
  const turns = (i: number): boolean => {
    const before = direction(ring[(i + n - 1) % n]!, ring[i]!);
    const after = direction(ring[i]!, ring[(i + 1) % n]!);
    return before[0] * after[0] + before[1] * after[1] < 0.99;
  };
  const first = Math.max(0, ring.findIndex((_, i) => turns(i)));
  const runs: Run[] = [];
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n;
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    if (!runs.length || turns(i)) runs.push({ edges: [], length: 0, outer });
    const run = runs.at(-1)!;
    const length = distance(a, b);
    run.edges.push({ a, b, start: run.length, length });
    run.length += length;
  }
  return runs;
}

export const bayCount = (length: number, target: number): number =>
  length < 1.8 ? 0 : Math.max(1, Math.round(length / target));

export function storeys(height: number, target: number, cornice: number): { floors: number; floorHeight: number } {
  const usable = height - cornice;
  if (usable < 2.4) return { floors: 0, floorHeight: Math.max(1, usable) };
  const floors = Math.max(1, Math.round(usable / target));
  return { floors, floorHeight: usable / floors };
}

interface Door {
  run: Run;
  bay: number;
  a: P2;
  b: P2;
  normal: P2;
  bottom: number;
  top: number;
}

interface Site {
  world: WorldData;
  base: number;
  top: number;
  /** Height of floor 0: the highest ground along the footprint. */
  datum: number;
  /** True where a neighbouring building would bury a door. */
  blocked(x: number, z: number): boolean;
}

function placeDoors(site: Site, runs: Run[], style: FacadeStyle): Door[] {
  const perimeter = runs.reduce((sum, run) => sum + run.length, 0);
  const wanted = perimeter > 200 ? 3 : perimeter > 80 ? 2 : 1;
  const order = runs
    .map((run, i) => ({ run, score: run.length * (0.6 + (mix32(style.seed + i) / 4294967296) * 0.8) }))
    .filter(({ run }) => run.outer && run.length >= 4)
    .sort((a, b) => b.score - a.score);
  const doors: Door[] = [];
  for (const { run } of order) {
    if (doors.length >= wanted) break;
    const bays = bayCount(run.length, style.bayWidth);
    const bay = Math.floor(bays / 2);
    const centre = (bay + 0.5) * (run.length / bays);
    const half = DOOR_WIDTH / 2;
    const edge = run.edges.find((e) => centre - half >= e.start && centre + half <= e.start + e.length);
    if (!edge) continue;
    const d = direction(edge.a, edge.b);
    const normal = outward(d);
    const at = (s: number, out: number): P2 =>
      [edge.a[0] + d[0] * (s - edge.start) + normal[0] * out, edge.a[1] + d[1] * (s - edge.start) + normal[1] * out];
    const a = at(centre - half, 0.07);
    const b = at(centre + half, 0.07);
    // Both jambs, and the whole width a step in front, must be in the open.
    const clear = [0.07, 0.4, 1].flatMap((out) => [-half, -half / 2, 0, half / 2, half].map((s) => at(centre + s, out)));
    if (clear.some(([x, z]) => site.blocked(x, z))) continue;
    const ground = [a, at(centre, 0.07), b].map(([x, z]) => sampleTerrain(site.world.terrain, x, z));
    const low = Math.min(...ground);
    const high = Math.max(...ground);
    if (high - low > 0.8 || high + DOOR_HEIGHT > site.top - CORNICE_DROP) continue;
    doors.push({ run, bay, a, b, normal, bottom: low - 0.1, top: high + DOOR_HEIGHT });
  }
  return doors;
}

function addWalls(out: Buffers, site: Site, runs: Run[], style: FacadeStyle, doors: Door[], cornice: number): void {
  const { floors, floorHeight } = storeys(site.top - site.datum, style.floorHeight, cornice);
  runs.forEach((run, index) => {
    const bays = floors ? bayCount(run.length, style.bayWidth) : 0;
    const bayWidth = bays ? run.length / bays : 1;
    const door = doors.find((candidate) => candidate.run === run);
    const face: Face = {
      kind: style.shopfront ? KIND.shopWall : KIND.wall,
      layer: surfaceLayer(style.wall),
      opening: openingLayer(style.windows),
      bay: [bays, bayWidth, floorHeight, floors],
      seed: mix32(style.seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 8,
      door: door ? [door.bay, door.top - site.datum] : NO_DOOR,
    };
    for (const edge of run.edges) {
      const n = outward(direction(edge.a, edge.b));
      // Short pieces let the base course follow the slope along long walls.
      const pieces = Math.max(1, Math.ceil(edge.length / WALL_STEP));
      const corner = (piece: number, y: number): Corner => {
        const t = piece / pieces;
        const x = edge.a[0] + (edge.b[0] - edge.a[0]) * t;
        const z = edge.a[1] + (edge.b[1] - edge.a[1]) * t;
        return {
          p: [x, y, z],
          u: edge.start + edge.length * t,
          v: y - site.datum,
          ground: y - sampleTerrain(site.world.terrain, x, z),
        };
      };
      for (let i = 0; i < pieces; i++) {
        out.quad(corner(i, site.base), corner(i + 1, site.base), corner(i + 1, site.top), corner(i, site.top),
          [n[0], 0, n[1]], face);
      }
    }
  });
}

function addDoors(out: Buffers, site: Site, doors: Door[], style: FacadeStyle): void {
  for (const door of doors) {
    const face: Face = {
      kind: KIND.door, layer: surfaceLayer("trim"), opening: openingLayer("door"),
      bay: NO_BAYS, seed: style.seed >>> 8, door: NO_DOOR,
    };
    const corner = (p: P2, u: number, y: number): Corner =>
      ({ p: [p[0], y, p[1]], u, v: y === door.top ? 1 : 0, ground: y - site.base });
    out.quad(corner(door.a, 0, door.bottom), corner(door.b, 1, door.bottom), corner(door.b, 1, door.top),
      corner(door.a, 0, door.top), [door.normal[0], 0, door.normal[1]], face);
  }
}

const plainFace = (kind: number, layer: number): Face =>
  ({ kind, layer, opening: 0, bay: NO_BAYS, seed: 0, door: NO_DOOR });

/** A projecting band around the top of the walls: fascia, soffit and lid. */
function addCornice(out: Buffers, site: Site, ring: P2[], depth: number): void {
  const edge = offsetRing(ring, depth);
  const low = site.top - CORNICE_DROP;
  const high = site.top + CORNICE_LIP;
  const face = plainFace(KIND.cornice, surfaceLayer("trim"));
  let u = 0;
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    const length = distance(ring[i]!, ring[j]!);
    const n = outward(direction(ring[i]!, ring[j]!));
    const corner = (p: P2, y: number, along: number, v: number): Corner =>
      ({ p: [p[0], y, p[1]], u: u + along, v, ground: 100 });
    out.quad(corner(edge[i]!, low, 0, 0), corner(edge[j]!, low, length, 0),
      corner(edge[j]!, high, length, 1), corner(edge[i]!, high, 0, 1), [n[0], 0, n[1]], face);
    for (const [y, up, v] of [[low, -1, 0.05], [high, 1, 0.9]] as const) {
      out.quad(corner(ring[i]!, y, 0, v), corner(ring[j]!, y, length, v),
        corner(edge[j]!, y, length, v), corner(edge[i]!, y, 0, v), [0, up, 0], face);
    }
    u += length;
  }
}

function addCap(out: Buffers, outline: P2[], holes: P2[][], y: number, layer: number): void {
  const vector = ([x, z]: P2): THREE.Vector2 => new THREE.Vector2(x, z);
  const all = [outline, ...holes].flat();
  const face = plainFace(KIND.roof, layer);
  const corner = (i: number): Corner => ({ p: [all[i]![0], y, all[i]![1]], u: all[i]![0], v: all[i]![1], ground: 100 });
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline.map(vector), holes.map((h) => h.map(vector)))) {
    out.triangle(corner(a!), corner(b!), corner(c!), [0, 1, 0], face);
  }
}

/** One sloped face; texture u runs along the eave `a`-`b` and v up the slope. */
function addSlope(out: Buffers, eave: [P3, P3], upper: P3[], toward: P2, face: Face): void {
  const [a, b] = eave;
  const d = direction([a[0], a[2]], [b[0], b[2]]);
  const corner = (p: P3): Corner => {
    const u = (p[0] - a[0]) * d[0] + (p[2] - a[2]) * d[1];
    const across = Math.abs((p[0] - a[0]) * d[1] - (p[2] - a[2]) * d[0]);
    return { p, u, v: Math.hypot(across, p[1] - a[1]), ground: 100 };
  };
  const facing: P3 = [toward[0], 0.8, toward[1]];
  if (upper.length === 2) out.quad(corner(a), corner(b), corner(upper[1]!), corner(upper[0]!), facing, face);
  else out.triangle(corner(a), corner(b), corner(upper[0]!), facing, face);
}

const lift = (p: P2, y: number): P3 => [p[0], y, p[1]];

/** The four corners of a footprint that is close enough to a rectangle, long side first. */
export function rectangleCorners(ring: P2[]): P2[] | null {
  const quad = simplify(ring, 0.6);
  if (quad.length !== 4 || Math.abs(area(quad) / area(ring) - 1) > 0.07) return null;
  const sides = quad.map((p, i) => direction(p, quad[(i + 1) % 4]!));
  const opposite = (i: number): boolean => sides[i]![0] * sides[i + 2]![0] + sides[i]![1] * sides[i + 2]![1] < -0.9;
  if (!opposite(0) || !opposite(1)) return null;
  const turned = distance(quad[0]!, quad[1]!) >= distance(quad[1]!, quad[2]!) ? quad : [...quad.slice(1), quad[0]!];
  const short = distance(turned[1]!, turned[2]!);
  return short >= 4 && short <= 24 ? turned : null;
}

/** Gable and hip roofs over a near-rectangle. */
function addRidgeRoof(out: Buffers, site: Site, corners: P2[], hip: boolean, style: FacadeStyle): void {
  const [c0, c1, c2, c3] = offsetRing(corners, 0.3) as [P2, P2, P2, P2];
  const short = distance(c1, c2);
  const eave = site.top + CORNICE_LIP + 0.01;
  const ridge = eave + Math.min(5, Math.max(1.4, short * 0.36));
  const mid = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let r0 = mid(c3, c0);
  let r1 = mid(c1, c2);
  if (hip) {
    const along = direction(r0, r1);
    const inset = Math.min(short / 2, distance(r0, r1) * 0.4);
    r0 = [r0[0] + along[0] * inset, r0[1] + along[1] * inset];
    r1 = [r1[0] - along[0] * inset, r1[1] - along[1] * inset];
  }
  const roof = plainFace(KIND.roof, surfaceLayer(style.roof));
  const gable = hip ? roof : plainFace(KIND.wall, surfaceLayer(style.wall));
  const side = (a: P2, b: P2, upper: P2[], face: Face): void => {
    addSlope(out, [lift(a, eave), lift(b, eave)], upper.map((p) => lift(p, ridge)), outward(direction(a, b)), face);
  };
  side(c0, c1, [r0, r1], roof);
  side(c2, c3, [r1, r0], roof);
  side(c1, c2, [r1], gable);
  side(c3, c0, [r0], gable);
}

/** The inner top ring of a mansard, or null when the footprint is too narrow or tangled for it. */
export function mansardRing(ring: P2[]): { eave: P2[]; inner: P2[] } | null {
  const outline = simplify(ring, 0.5);
  const eave = offsetRing(outline, 0.2);
  const flat = (r: P2[]): number[] => r.flatMap(([x, z]) => [x, z]);
  if (ringSelfIntersects(flat(eave))) return null;
  for (const depth of [2.2, 1.5, 1]) {
    const inner = offsetRing(outline, -depth);
    const keeps = inner.every((p, i) => {
      const j = (i + 1) % inner.length;
      const was = direction(outline[i]!, outline[j]!);
      const now = direction(p, inner[j]!);
      return was[0] * now[0] + was[1] * now[1] > 0.7 && pointInRings(p[0], p[1], [flat(outline)]);
    });
    // Seen from above, both triangles of every slope must keep their winding, or a face folds over.
    const flatFaces = eave.every((p, i) => {
      const j = (i + 1) % eave.length;
      return area([p, eave[j]!, inner[j]!]) > 0 && area([p, inner[j]!, inner[i]!]) > 0;
    });
    if (keeps && flatFaces && area(inner) > area(outline) * 0.2 && !ringSelfIntersects(flat(inner))) return { eave, inner };
  }
  return null;
}

function addMansard(out: Buffers, site: Site, shape: { eave: P2[]; inner: P2[] }, style: FacadeStyle): void {
  const low = site.top + CORNICE_LIP + 0.01;
  const high = low + 2.6;
  const layer = surfaceLayer(style.roof);
  const face = plainFace(KIND.roof, layer);
  const { eave, inner } = shape;
  for (let i = 0; i < eave.length; i++) {
    const j = (i + 1) % eave.length;
    addSlope(out, [lift(eave[i]!, low), lift(eave[j]!, low)], [lift(inner[i]!, high), lift(inner[j]!, high)],
      outward(direction(eave[i]!, eave[j]!)), face);
  }
  // A narrow top is capped in the roof metal or slate; a wide one is a dark deck, not one huge sheet.
  addCap(out, inner, [], high, area(inner) > 250 ? surfaceLayer("flat") : layer);
}

function addBuilding(out: Buffers, world: WorldData, building: Building, style: FacadeStyle, blocked: Site["blocked"]): Omit<FacadeRange, "id" | "start" | "count"> {
  const { base, top } = buildingExtent(world, building);
  const site: Site = { world, base, top, datum: top - building.height, blocked };
  out.tint = style.tint;
  out.lit = style.litFraction;
  const groups = groupRings(building.rings).map(({ outer, holes }) => ({
    outline: orient(points(outer), true),
    holes: holes.map((hole) => orient(points(hole), false)),
  }));
  const runs = groups.flatMap(({ outline, holes }) => [
    ...wallRuns(outline, true), ...holes.flatMap((hole) => wallRuns(hole, false)),
  ]);
  const doors = placeDoors(site, runs, style);
  const modern = style.wall === "concrete";
  const cornice = modern ? 0.45 : 0.65;
  addWalls(out, site, runs, style, doors, cornice);
  addDoors(out, site, doors, style);

  let drawn: RoofShape = "flat";
  for (const { outline, holes } of groups) {
    for (const ring of [outline, ...holes]) addCornice(out, site, ring, modern ? 0.08 : 0.22);
    // A flat deck always closes the prism, also underneath a pitched roof.
    const pitched = style.roofShape !== "flat" && !holes.length;
    const flatLayer = surfaceLayer(style.roofShape === "flat" ? style.roof : "flat");
    addCap(out, outline, holes, top + 0.02, flatLayer);
    if (!pitched) continue;
    const rectangle = style.roofShape === "mansard" ? null : rectangleCorners(outline);
    if (rectangle) {
      addRidgeRoof(out, site, rectangle, style.roofShape === "hip", style);
      drawn = style.roofShape;
    } else {
      // Footprints that cannot take a ridge get a mansard, which follows any simple outline.
      const mansard = mansardRing(outline);
      if (!mansard) continue;
      addMansard(out, site, mansard, style);
      drawn = "mansard";
    }
  }
  return { style, roofShape: drawn, doors: doors.length };
}

/** A grid of footprint boxes, so that door checks do not scan every building. */
function neighbourTest(world: WorldData): (self: Building, x: number, z: number) => boolean {
  const boxes = world.buildings.filter((b) => b.solid).map((building) => {
    const xs = building.rings.flatMap((r) => points(r).map((p) => p[0]));
    const zs = building.rings.flatMap((r) => points(r).map((p) => p[1]));
    return { building, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  return (self, x, z) => boxes.some((b) => b.building !== self && x >= b.minX && x <= b.maxX &&
    z >= b.minZ && z <= b.maxZ && pointInRings(x, z, b.building.rings));
}

export function buildFacadeGeometry(world: WorldData, input: FacadeInput = {}): { geometry: THREE.BufferGeometry; ranges: FacadeRange[] } {
  return finish(facadeSteps(world, input));
}

/** The same build in steps, one per building, for `sliced`. */
export function* facadeSteps(world: WorldData, input: FacadeInput = {}): Steps<{ geometry: THREE.BufferGeometry; ranges: FacadeRange[] }> {
  const out = new Buffers();
  const covered = neighbourTest(world);
  const ranges: FacadeRange[] = [];
  for (const building of world.buildings) {
    if (!building.solid || input.exclude?.has(building.id) || (input.include && !input.include.has(building.id))) continue;
    const style = facadeStyle(building, input.tags?.[building.id], input.overrides?.[building.id]);
    const start = out.count;
    const built = addBuilding(out, world, building, style,
      (x, z) => pointInRings(x, z, building.rings) || covered(building, x, z));
    ranges.push({ id: building.id, start, count: out.count - start, ...built });
    yield;
  }
  const geometry = out.geometry();
  geometry.computeBoundingSphere();
  return { geometry, ranges };
}
