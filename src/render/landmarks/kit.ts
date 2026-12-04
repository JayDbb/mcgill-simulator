/**
 * Modelling helpers for hand-built landmarks. A landmark works in its own frame:
 * `s` along the main facade, `d` out of it, and heights above a chosen datum. The kit
 * writes the same vertex attributes as the facade kit, so everything joins the one
 * "buildings" mesh, and it collects the solid prisms that collision uses, so the
 * drawn walls and the blocking walls come from the same outlines.
 */
import * as THREE from "three";
import type { Ring } from "../../core/geometry2d.ts";
import type { Solid } from "../../world/collision.ts";
import { sampleTerrain } from "../../world/terrain.ts";
import type { Building, WorldData } from "../../world/types.ts";
import { openingLayer, surfaceLayer, type Opening, type Surface } from "../facades/atlas.ts";
import { Buffers, KIND, NO_BAYS, NO_DOOR, type Corner, type Face, type P2, type P3 } from "../facades/geometry.ts";
import { hashString, unit } from "../facades/hash.ts";
import { culled } from "./cullCache.ts";
import { coveredRanges, type Volume } from "./flush.ts";
import { grime, mottled, SNOW_LEDGE, toneOf, weathered } from "./weather.ts";

export type { P2 } from "../facades/geometry.ts";

/** A material. `kind` defaults to a plain surface that can collect roof snow. */
export interface Paint {
  surface: Surface;
  color?: string;
  kind?: number;
  /** Warm light strength for `pane` and `lit`. */
  lit?: number;
  /** Weathered stone (see weather.ts): tone, grime and streaks in vertex colour, from 0 to 1. */
  weather?: number;
  /** Brick mottling (see `brick` in weather.ts), from 0 to 1; needs `weather`. */
  mottle?: number;
  /** Brightens weathered stone beyond its tile (vertex colour above 1), for pale limestone; default 1. */
  lift?: number;
}

/** A point in the landmark frame: s, height above the datum, d. */
export type At = readonly [number, number, number];

/** A vertical plane to hang details on: `u` runs along it and `out` away from it. */
export interface Wall {
  origin: P2;
  along: P2;
  out: P2;
}

export interface WindowSpec {
  /** Chance that the window is lit. */
  lit?: number;
  /** Colour of the dressed-stone surround; null for none. */
  surround?: string | null;
  hood?: "flat" | "pediment";
  opening?: Opening;
  /** Tints the frame, such as dark metal on a modern building. */
  frame?: string;
}

const WALL_STEP = 4;

export const signedArea = (poly: readonly P2[]): number =>
  poly.reduce((sum, [x, z], i) => {
    const [nx, nz] = poly[(i + 1) % poly.length]!;
    return sum + (x * nz - nx * z) / 2;
  }, 0);

/** Positive winding, so that (dz, -dx) of each edge points out of the shape. */
export const ccw = (poly: readonly P2[]): P2[] => (signedArea(poly) > 0 ? [...poly] : [...poly].reverse());

/** PERF-503: an arch may be this far (m) inside its circle: under one art pixel (0.02 m) at 5 m and less beyond. */
const ARC_ERROR = 0.025;

/** An underside this close to (or below) the terrain is on it: not drawn (metres). */
const BURIED = 0.02;

const sameEdge = (edge: readonly [P2, P2], a: P2, b: P2): boolean => {
  const near = (p: P2, q: P2): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
  return (near(edge[0], a) && near(edge[1], b)) || (near(edge[0], b) && near(edge[1], a));
};

/** A blocking wall lower than this above the ground can be walked into on a slope. */
export const MIN_BARRIER = 1.2;

export const rect = (s0: number, s1: number, d0: number, d1: number): P2[] => [[s0, d0], [s1, d0], [s1, d1], [s0, d1]];

export const ngon = (s: number, d: number, r: number, n: number, phase = Math.PI / n): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2;
    return [s + Math.cos(a) * r, d + Math.sin(a) * r] as const;
  });

/** A wall along an edge of a positively wound outline. */
export function edgeWall(a: P2, b: P2): Wall & { length: number } {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const along: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  return { origin: a, along, out: [along[1], -along[0]], length };
}

/** Planes at a fixed d or s that face +d, +s or -s. `u` is then s or d itself. */
export const frontWall = (d: number): Wall => ({ origin: [0, d], along: [1, 0], out: [0, 1] });
export const sideWall = (s: number, facing: 1 | -1): Wall => ({ origin: [s, 0], along: [0, 1], out: [facing, 0] });

export const onWall = (wall: Wall, u: number, out = 0): P2 =>
  [wall.origin[0] + wall.along[0] * u + wall.out[0] * out, wall.origin[1] + wall.along[1] * u + wall.out[1] * out];

export class Kit {
  readonly out = new Buffers();
  readonly solids: Solid[] = [];
  /** Flat [x, z, ...] world rings of hard forecourts; the ground layer paves the lawn verge around them. */
  readonly pavedRings: number[][] = [];
  readonly world: WorldData;
  private axis: P2 = [1, 0];
  /** World position of the frame's (0, 0); the origin unless a landmark moves it. */
  private origin: P2 = [0, 0];
  /** World height of local height 0. */
  datum = 0;
  private seed = 0;
  private windows = 0;
  private tones = 0;
  /** Vertex ranges (in `out`) of faces that stand against a wall and may be hidden by it. */
  private flush: [number, number][] = [];
  /** While a slab is drawn every one of its faces is a candidate for `cullFlush`. */
  private markAll = false;
  private snowTop = false;
  /** Vertex ranges of walls, lids and floors: the faces that can hide others. */
  private solidFaces: [number, number][] = [];
  /** Solid prisms of the landmark being built, in world metres. */
  private volumes: Volume[] = [];

  /** Drops the recorded faces that a coplanar face of this landmark (from vertex `from`) covers. Call once it is built. */
  cullFlush(from: number): void {
    const ranges = this.flush.filter(([start]) => start >= from);
    this.flush = [];
    const volumes = this.volumes;
    const solid = this.solidFaces.filter(([start]) => start >= from);
    this.solidFaces = [];
    this.volumes = [];
    // PERF-505: the ranges come from the build-time cache when this landmark's inputs are unchanged.
    if (ranges.length) {
      this.out.remove(culled(this.out.position, from, this.out.count, ranges, solid, volumes,
        () => coveredRanges(this.out, ranges, volumes, solid)));
    }
  }

  constructor(world: WorldData) {
    this.world = world;
    this.out.tint = 1;
    this.out.lit = 0;
  }

  /** Starts a landmark: `axis` is the world direction of +s; +d is 90 degrees clockwise on the map. */
  frame(name: string, axis: P2 = [1, 0], datum = 0, origin: P2 = [0, 0]): void {
    this.origin = origin;
    const length = Math.hypot(...axis);
    this.axis = [axis[0] / length, axis[1] / length];
    this.datum = datum;
    this.seed = hashString(name);
    this.windows = 0;
    this.tones = 0;
  }

  toWorld([s, d]: P2): P2 {
    const [ax, az] = this.axis;
    return [s * ax - d * az + this.origin[0], s * az + d * ax + this.origin[1]];
  }

  toFrame([wx, wz]: P2): P2 {
    const [ax, az] = this.axis;
    const [x, z] = [wx - this.origin[0], wz - this.origin[1]];
    return [x * ax + z * az, -x * az + z * ax];
  }

  outline(building: Building, ring = 0): P2[] {
    const points: Ring = building.rings[ring]!;
    return ccw(Array.from({ length: points.length / 2 }, (_, i) => this.toFrame([points[i * 2]!, points[i * 2 + 1]!])));
  }

  /** Ground height above the datum. */
  ground(p: P2): number {
    const [x, z] = this.toWorld(p);
    return sampleTerrain(this.world.terrain, x, z) - this.datum;
  }

  /** True when a level face at `y` lies on or under the ground at its corners, edge middles and middle. */
  private buried(poly: readonly P2[], y: number): boolean {
    const mid: P2 = [poly.reduce((n, p) => n + p[0], 0) / poly.length, poly.reduce((n, p) => n + p[1], 0) / poly.length];
    const samples = [...poly, mid, ...poly.map((a, i): P2 => {
      const b = poly[(i + 1) % poly.length]!;
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    })];
    return samples.every((p) => y - this.ground(p) <= BURIED);
  }

  /** A little under the lowest ground along an outline, so walls never float. */
  footing(poly: readonly P2[]): number {
    let low = Infinity;
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]!;
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      for (let k = 0; k <= steps; k++) {
        low = Math.min(low, this.ground([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]));
      }
    });
    return low - 0.5;
  }

  private face(paint: Paint): Face {
    const color = paint.color ? new THREE.Color(paint.color) : new THREE.Color(1, 1, 1);
    return {
      kind: paint.kind ?? KIND.roof,
      layer: surfaceLayer(paint.surface),
      opening: 0,
      bay: NO_BAYS,
      seed: 0,
      door: NO_DOOR,
      color: [color.r, color.g, color.b],
      lit: paint.lit ?? 0,
    };
  }

  private corner([s, y, d]: At, u: number, v: number): Corner {
    const [x, z] = this.toWorld([s, d]);
    const height = this.datum + y;
    return { p: [x, height, z], u, v, ground: height - sampleTerrain(this.world.terrain, x, z) };
  }

  private direction([s, y, d]: At): P3 {
    // A direction turns with the frame but does not move with its origin.
    const [ax, az] = this.axis;
    return [s * ax - d * az, y, s * az + d * ax];
  }

  /** Gives weathered stone its own tone, grime and streak per corner; any other paint is untouched. */
  private weather(paint: Paint, corners: Corner[]): Corner[] {
    const w = paint.weather;
    if (!w) return corners;
    const lit = this.face(paint).color!;
    const lift = paint.lift ?? 1;
    const base: [number, number, number] = [lit[0] * lift, lit[1] * lift, lit[2] * lift];
    const n = this.tones++;
    const tone = toneOf((label) => unit(this.seed, `${label} ${n}`));
    const top = Math.max(...corners.map((c) => c.p[1]));
    const span = top - Math.min(...corners.map((c) => c.p[1]));
    const mottle = paint.mottle ?? 0;
    return corners.map((c) => {
      const color = weathered(base, tone, w, grime(c.ground, w) + (tone.streak && span > 0.3 ? (w * 0.24 * (top - c.p[1])) / span : 0));
      return {
        ...c,
        color: mottle
          ? mottled(color, unit(this.seed, `mottle ${Math.round(c.u / 1.5)} ${Math.round(c.v / 1.5)} ${n & 3}`), c.ground, top - c.p[1], mottle)
          : color,
      };
    });
  }

  /** Textured by metres: along the first edge, and up the face (height for upright faces). */
  private corners(points: readonly At[]): Corner[] {
    const [a, b, c] = [points[0]!, points[1]!, points[2]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const e = [(b[0] - a[0]) / length, (b[1] - a[1]) / length, (b[2] - a[2]) / length] as const;
    const upright = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) < 1e-4;
    return points.map((p) => {
      const r = [p[0] - a[0], p[1] - a[1], p[2] - a[2]] as const;
      const u = r[0] * e[0] + r[1] * e[1] + r[2] * e[2];
      const v = upright ? p[1] : Math.hypot(r[0] - e[0] * u, r[1] - e[1] * u, r[2] - e[2] * u);
      return this.corner(p, u, v);
    });
  }

  triangle(points: readonly [At, At, At], toward: At, paint: Paint): void {
    const [a, b, c] = this.weather(paint, this.corners(points));
    this.out.triangle(a!, b!, c!, this.direction(toward), this.face(paint));
  }

  /** A flat or nearly flat four-cornered face, corners in order around it, facing `toward`. */
  quad(points: readonly [At, At, At, At], toward: At, paint: Paint): void {
    const [a, b, c, d] = this.weather(paint, this.corners(points));
    this.out.quad(a!, b!, c!, d!, this.direction(toward), this.face(paint));
  }

  /** Outward-facing walls around an outline. "ground" starts them below the terrain. */
  walls(poly: readonly P2[], y0: number | "ground", y1: number, paint: Paint, hidden?: readonly [P2, P2]): void {
    const ring = ccw(poly);
    const low = y0 === "ground" ? this.footing(ring) : y0;
    const face = this.face(paint);
    let run = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const wall = edgeWall(a, b);
      // Short pieces let a base course follow the slope.
      const pieces = Math.max(1, Math.ceil(wall.length / (paint.mottle ? 2.6 : paint.weather ? 3 : WALL_STEP)));
      const from = this.out.count;
      const at = (k: number, y: number): Corner => {
        const [s, d] = onWall(wall, (wall.length * k) / pieces);
        return this.corner([s, y, d], run + (wall.length * k) / pieces, y);
      };
      const toward = this.direction([wall.out[0], 0, wall.out[1]]);
      for (let k = 0; k < pieces; k++) {
        const [p, q, r, t] = this.weather(paint, [at(k, low), at(k + 1, low), at(k + 1, y1), at(k, y1)]);
        this.out.quad(p!, q!, r!, t!, toward, face);
      }
      // PERF-503: the face of a slab against a wall may be hidden; `cullFlush` decides when the landmark is done.
      this.solidFaces.push([from, this.out.count]);
      if (this.markAll || (hidden && sameEdge(hidden, a, b))) this.flush.push([from, this.out.count]);
      run += wall.length;
    });
  }

  /** Marks a plaza or forecourt, so the unmapped ground round it is drawn as paving, not lawn. Adds no geometry. */
  paved(poly: readonly P2[]): void {
    this.pavedRings.push(poly.flatMap((p) => this.toWorld(p)));
  }

  cap(poly: readonly P2[], y: number, paint: Paint, up: 1 | -1 = 1): void {
    const face = this.face(paint);
    const at = (i: number): Corner => this.corner([poly[i]![0], y, poly[i]![1]], poly[i]![0], poly[i]![1]);
    // PERF-503: an underside that rests on or sinks into the terrain is never seen.
    if (up < 0 && this.buried(poly, y)) return;
    const from = this.out.count;
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(poly.map(([s, d]) => new THREE.Vector2(s, d)), [])) {
      this.out.triangle(at(a!), at(b!), at(c!), [0, up, 0], face);
    }
    this.solidFaces.push([from, this.out.count]);
    if (this.markAll) this.flush.push([from, this.out.count]);
  }

  /** Walls with a lid and, for pieces that hang in the air, an underside. `hidden` is a wall edge not to draw. */
  prism(poly: readonly P2[], y0: number | "ground", y1: number, paint: Paint, top: Paint | null = paint, bottom: Paint | null = null,
    hidden?: readonly [P2, P2]): void {
    // PERF-503: every face of a closed prism is a candidate for `cullFlush` (hidden by a solid it touches).
    const outer = this.markAll;
    this.markAll = true;
    // A prism with a lid (or a snow ledge in its place) and a floor or the ground is a solid: faces inside it are hidden.
    if ((top || this.snowTop) && (bottom || y0 === "ground")) {
      const low = y0 === "ground" ? this.footing(poly) : y0;
      this.volumes.push({ ring: poly.flatMap((p) => this.toWorld(p)), y0: this.datum + low, y1: this.datum + y1 });
    }
    this.walls(poly, y0, y1, paint, hidden);
    if (top) this.cap(poly, y1, top);
    if (bottom && y0 !== "ground") this.cap(poly, y0, bottom, -1);
    this.markAll = outer;
  }

  box(s0: number, s1: number, d0: number, d1: number, y0: number | "ground", y1: number, paint: Paint, top: Paint | null = paint): void {
    this.prism(rect(s0, s1, d0, d1), y0, y1, paint, top, typeof y0 === "number" ? paint : null);
  }

  /** Makes an outline block movement, without drawing anything. */
  solid(poly: readonly P2[], y0: number | "ground", y1: number): void {
    const ring = Float32Array.from(poly.flatMap((p) => this.toWorld(p)));
    const low = y0 === "ground" ? this.footing(poly) : y0;
    this.solids.push({ rings: [ring], base: this.datum + low, top: this.datum + y1, landable: true });
  }

  /** A surface the player can stand on, such as a tread. It has no walls of its own. */
  floor(poly: readonly P2[], top: number): void {
    this.solid(poly, "ground", top);
    this.solids.at(-1)!.floor = true;
  }

  /** The highest ground along an outline's corners. */
  highestGround(poly: readonly P2[]): number {
    return Math.max(...poly.map((p) => this.ground(p)));
  }

  /** A solid building volume: walls from the ground, a flat lid, and matching collision. */
  mass(poly: readonly P2[], top: number, paint: Paint, lid: Paint): void {
    this.prism(poly, "ground", top, paint, lid);
    this.solid(poly, "ground", top);
  }

  /** A flat panel on a wall. */
  panel(wall: Wall, u0: number, u1: number, y0: number, y1: number, out: number, paint: Paint): void {
    const at = (u: number, y: number): At => {
      const [s, d] = onWall(wall, u, out);
      return [s, y, d];
    };
    this.quad([at(u0, y0), at(u1, y0), at(u1, y1), at(u0, y1)], [wall.out[0], 0, wall.out[1]], paint);
  }

  /** A block standing `depth` proud of a wall: a sill, pilaster, band or cornice. */
  slab(wall: Wall, u0: number, u1: number, y0: number, y1: number, depth: number, paint: Paint, back = 0): void {
    const poly = [onWall(wall, u0, back), onWall(wall, u1, back), onWall(wall, u1, depth), onWall(wall, u0, depth)];
    const snowy = Boolean(paint.weather) && paint.kind !== KIND.bare && depth - back >= 0.2;
    // PERF-503: the face against the wall (back at or inside it) and a top that a snow ledge covers
    // 3 cm above it are never seen.
    const hidden: readonly [P2, P2] | undefined = back <= 0 && depth > back ? [poly[0]!, poly[1]!] : undefined;
    this.snowTop = snowy;
    this.prism(ccw(poly), y0, y1, paint, snowy ? null : paint, paint, hidden);
    this.snowTop = false;
    if (snowy) this.ledge(wall, u0, u1, y1, depth, back);
  }

  /**
   * PERF-503: a window sill or hood as a front face and a top, 4 triangles. Its ends are 20 to 28 cm deep and its
   * underside is never seen, so the full slab (8 to 10 triangles) bought nothing at 15 m or more.
   */
  sill(wall: Wall, u0: number, u1: number, y0: number, y1: number, depth: number, paint: Paint): void {
    const at = (u: number, y: number, out: number): At => {
      const [s, d] = onWall(wall, u, out);
      return [s, y, d];
    };
    this.quad([at(u0, y0, depth), at(u1, y0, depth), at(u1, y1, depth), at(u0, y1, depth)], [wall.out[0], 0, wall.out[1]], paint);
    this.quad([at(u0, y1, 0), at(u1, y1, 0), at(u1, y1, depth), at(u0, y1, depth)], [0, 1, 0], paint);
  }

  /** A strip of snow lying on top of a cornice, string course or sill. */
  ledge(wall: Wall, u0: number, u1: number, y: number, depth: number, back = 0): void {
    const at = (u: number, out: number): At => {
      const [s, d] = onWall(wall, u, out);
      return [s, y + 0.03, d];
    };
    this.quad([at(u0, back), at(u1, back), at(u1, depth), at(u0, depth)], [0, 1, 0], SNOW_LEDGE);
  }

  /** One window or door filling a rectangle, with its own seeded light. */
  window(wall: Wall, u: number, y0: number, y1: number, width: number, spec: WindowSpec = {}): void {
    const surround = spec.surround === undefined ? "#c9c6be" : spec.surround;
    const half = width / 2;
    if (surround) {
      const stone: Paint = { surface: "smooth", color: surround, kind: KIND.bare };
      this.panel(wall, u - half - 0.14, u + half + 0.14, y0 - 0.06, y1 + 0.18, 0.07, stone);
      this.sill(wall, u - half - 0.2, u + half + 0.2, y0 - 0.18, y0, 0.24, { surface: "smooth", color: surround });
      if (spec.hood) {
        this.sill(wall, u - half - 0.35, u + half + 0.35, y1 + 0.38, y1 + 0.58, 0.28, { surface: "smooth", color: surround });
      }
      if (spec.hood === "pediment") this.pediment(wall, u - half - 0.35, u + half + 0.35, y1 + 0.58, 0.4, 0.22, stone, stone, 0.1);
    }
    const roll = unit(this.seed, `window ${this.windows++}`);
    const share = spec.lit ?? 0.5;
    const strength = roll < share ? 0.6 + 0.5 * ((roll / share) % 0.37) * 2.7 : 0.03;
    const paint: Paint = { surface: "smooth", kind: KIND.pane, lit: strength, ...(spec.frame ? { color: spec.frame } : {}) };
    const face: Face = { ...this.face(paint), opening: openingLayer(spec.opening ?? "pane") };
    const at = (side: number, y: number, tu: number, tv: number): Corner => {
      const [s, d] = onWall(wall, u + side * half, 0.14);
      return this.corner([s, y, d], tu, tv);
    };
    // Texture u runs left to right as seen from outside.
    const sign = wall.along[0] * wall.out[1] - wall.along[1] * wall.out[0] > 0 ? 1 : -1;
    this.out.quad(at(-sign, y0, 0, 0), at(sign, y0, 1, 0), at(sign, y1, 1, 1), at(-sign, y1, 0, 1),
      this.direction([wall.out[0], 0, wall.out[1]]), face);
  }

  /** A semicircle above `spring`, such as a fanlight or the head of an arch. */
  halfDisc(wall: Wall, u: number, spring: number, radius: number, out: number, paint: Paint,
    steps = Math.min(8, Math.max(4, Math.ceil(Math.PI / (2 * Math.acos(Math.max(0, 1 - ARC_ERROR / radius))))))): void {
    const at = (a: number, r: number): At => {
      const [s, d] = onWall(wall, u + Math.cos(a) * r, out);
      return [s, spring + Math.sin(a) * r, d];
    };
    for (let i = 0; i < steps; i++) {
      this.triangle([at(0, 0), at((i / steps) * Math.PI, radius), at(((i + 1) / steps) * Math.PI, radius)],
        [wall.out[0], 0, wall.out[1]], paint);
    }
  }

  /** A full disc, such as a rosette or a clock face. */
  disc(wall: Wall, u: number, y: number, radius: number, out: number, paint: Paint, steps = 10): void {
    const at = (a: number, r: number): At => {
      const [s, d] = onWall(wall, u + Math.cos(a) * r, out);
      return [s, y + Math.sin(a) * r, d];
    };
    for (let i = 0; i < steps; i++) {
      this.triangle([at(0, 0), at((i / steps) * Math.PI * 2, radius), at(((i + 1) / steps) * Math.PI * 2, radius)],
        [wall.out[0], 0, wall.out[1]], paint);
    }
  }

  /** A triangular gable front: a set-back tympanum framed by raking and level cornices. */
  pediment(wall: Wall, u0: number, u1: number, y: number, rise: number, out: number, tympanum: Paint, trim: Paint, thick = 0.3): void {
    const mid = (u0 + u1) / 2;
    const at = (u: number, height: number, o: number): At => {
      const [s, d] = onWall(wall, u, o);
      return [s, height, d];
    };
    const facing: At = [wall.out[0], 0, wall.out[1]];
    this.triangle([at(u0, y, out), at(u1, y, out), at(mid, y + rise, out)], facing, tympanum);
    const lip = out + thick;
    for (const [a, b] of [[u0, mid], [u1, mid]] as const) {
      const ya = y;
      const yb = y + rise;
      this.quad([at(a, ya, lip), at(b, yb, lip), at(b, yb + thick, lip), at(a, ya + thick, lip)], facing, trim);
      this.quad([at(a, ya + thick, 0), at(b, yb + thick, 0), at(b, yb + thick, lip), at(a, ya + thick, lip)], [0, 1, 0], trim);
      this.quad([at(a, ya, out), at(b, yb, out), at(b, yb, lip), at(a, ya, lip)], [0, -1, 0], trim);
    }
  }

  /** A fluted column with a base, cushion capital and square abacus. */
  column(s: number, d: number, radius: number, y0: number, y1: number, color: string, sides = 12, glow = 0,
    fluting = 0.62): void {
    const stone: Paint = { surface: "smooth", color, kind: glow ? KIND.lit : KIND.bare, lit: glow };
    const flute: Paint = { ...stone, color: `#${new THREE.Color(color).multiplyScalar(fluting).getHexString()}` };
    const w = radius * 1.3;
    this.box(s - w, s + w, d - w, d + w, y0, y0 + 0.18, stone);
    const shaft0 = y0 + 0.18;
    const shaft1 = y1 - 0.36;
    const low = ngon(s, d, radius, sides);
    const high = ngon(s, d, radius * 0.84, sides);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const angle = ((i + 1) / sides) * Math.PI * 2;
      this.quad([[low[i]![0], shaft0, low[i]![1]], [low[j]![0], shaft0, low[j]![1]],
        [high[j]![0], shaft1, high[j]![1]], [high[i]![0], shaft1, high[i]![1]]],
      [Math.cos(angle), 0, Math.sin(angle)], i % 2 ? flute : stone);
    }
    this.prism(ngon(s, d, radius * 1.12, sides), shaft1, y1 - 0.18, stone, stone, stone);
    this.box(s - w, s + w, d - w, d + w, y1 - 0.18, y1, stone);
  }

  /** A hip roof over a rectangle; the ridge runs along its longer side. */
  hipRoof(s0: number, s1: number, d0: number, d1: number, y: number, rise: number, paint: Paint): void {
    const alongS = s1 - s0 >= d1 - d0;
    const half = (alongS ? d1 - d0 : s1 - s0) / 2;
    const ms = (s0 + s1) / 2;
    const md = (d0 + d1) / 2;
    const r0: At = alongS ? [s0 + half, y + rise, md] : [ms, y + rise, d0 + half];
    const r1: At = alongS ? [s1 - half, y + rise, md] : [ms, y + rise, d1 - half];
    const a: At = [s0, y, d0];
    const b: At = [s1, y, d0];
    const c: At = [s1, y, d1];
    const e: At = [s0, y, d1];
    if (alongS) {
      this.quad([a, b, r1, r0], [0, 1, -1], paint);
      this.quad([e, c, r1, r0], [0, 1, 1], paint);
      this.triangle([b, c, r1], [1, 1, 0], paint);
      this.triangle([a, e, r0], [-1, 1, 0], paint);
    } else {
      this.quad([a, e, r1, r0], [-1, 1, 0], paint);
      this.quad([b, c, r1, r0], [1, 1, 0], paint);
      this.triangle([a, b, r0], [0, 1, -1], paint);
      this.triangle([e, c, r1], [0, 1, 1], paint);
    }
  }

  /** A gable roof whose ridge runs along d, so its gable ends face +d and -d. */
  gableRoof(s0: number, s1: number, d0: number, d1: number, y: number, rise: number, roof: Paint, gable: Paint | null): void {
    const ms = (s0 + s1) / 2;
    const top = y + rise;
    for (const [s, side] of [[s0, -1], [s1, 1]] as const) {
      this.quad([[s, y, d0], [s, y, d1], [ms, top, d1], [ms, top, d0]], [side, 1, 0], roof);
    }
    if (!gable) return;
    for (const [d, side] of [[d0, -1], [d1, 1]] as const) {
      this.triangle([[s0, y, d], [s1, y, d], [ms, top, d]], [0, 0, side], gable);
    }
  }

  /** A ribbed hemispherical dome, `height` tall. */
  dome(s: number, d: number, radius: number, y: number, height: number, paint: Paint, sides = 16, rings = 5): void {
    const dark: Paint = { ...paint, color: `#${new THREE.Color(paint.color ?? "#ffffff").multiplyScalar(0.7).getHexString()}` };
    for (let k = 0; k < rings; k++) {
      const a0 = (k / rings) * (Math.PI / 2);
      const a1 = ((k + 1) / rings) * (Math.PI / 2);
      const low = ngon(s, d, radius * Math.cos(a0), sides);
      const high = ngon(s, d, radius * Math.cos(a1), sides);
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const angle = ((i + 1) / sides) * Math.PI * 2;
        const points: [At, At, At, At] = [
          [low[i]![0], y + Math.sin(a0) * height, low[i]![1]], [low[j]![0], y + Math.sin(a0) * height, low[j]![1]],
          [high[j]![0], y + Math.sin(a1) * height, high[j]![1]], [high[i]![0], y + Math.sin(a1) * height, high[i]![1]]];
        const toward: At = [Math.cos(angle) * Math.cos(a0), Math.sin(a1) + 0.05, Math.sin(angle) * Math.cos(a0)];
        if (k === rings - 1) this.triangle([points[0], points[1], points[2]], toward, i % 2 ? dark : paint);
        else this.quad(points, toward, i % 2 ? dark : paint);
      }
    }
  }

  /** A flight of steps rising toward -d from `front` to `back`, which the player can walk up. */
  stairs(s0: number, s1: number, back: number, front: number, y0: number, y1: number, steps: number, paint: Paint): void {
    const depth = (front - back) / steps;
    const rise = (y1 - y0) / steps;
    for (let i = 0; i < steps; i++) {
      const d1 = front - i * depth;
      this.box(s0, s1, d1 - depth, d1, "ground", y0 + rise * (i + 1), paint);
      this.panel(frontWall(d1), s0, s1, y0 + rise * (i + 1) - 0.05, y0 + rise * (i + 1), 0.01,
        { surface: "smooth", color: "#c4cbdc", kind: KIND.bare });
      this.floor(rect(s0, s1, d1 - depth, d1), y0 + rise * (i + 1));
    }
  }
}

/** Positions along a wall, centred on `centre`, one every `spacing`, that fit inside it. */
export function bays(from: number, to: number, spacing: number): number[] {
  const count = Math.floor((to - from) / spacing);
  const start = (from + to) / 2 - ((count - 1) * spacing) / 2;
  return Array.from({ length: Math.max(0, count) }, (_, i) => start + i * spacing);
}
