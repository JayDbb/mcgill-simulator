/** Curbs along city streets and snowbanks along cleared edges. Both are cosmetic and have no collision. */
import { sampleTerrain } from "../../../world/terrain.ts";
import type { TerrainGrid } from "../../../world/types.ts";
import type { BuildingIndex, RibbonIndex } from "./lookup.ts";
import { planarUv, rgb, type Color, type MeshBuilder, type Point } from "./mesh.ts";
import { beside, midway, spans, type Station } from "./walk.ts";
import type { Ribbon } from "./ways.ts";

export const CURB = { width: 0.22, height: 0.13 } as const;
const SINK = 0.06;

export interface EdgeContext {
  grid: TerrainGrid;
  ribbons: RibbonIndex;
  buildings: BuildingIndex;
  /** Hand-built landmarks alone: their own steps take the place of mapped ones. */
  landmarks: BuildingIndex;
}

/** True where nothing walkable or solid is in the way at all these offsets from the centre line. */
function clear(context: EdgeContext, a: Station, b: Station, side: number, offsets: number[]): boolean {
  return [a, midway(a, b), b].every((station) => offsets.every((offset) => {
    const [x, z] = beside(station, side * offset);
    return !context.ribbons.covered(x, z, 0.03, () => true) && !context.buildings.inside(x, z);
  }));
}

/** True when any of the strip between two offsets lies on a landmark, searched every quarter metre. */
function onLandmark(context: EdgeContext, a: Station, b: Station, from: number, to: number): boolean {
  const along = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25);
  const across = Math.ceil(Math.abs(to - from) / 0.2);
  for (let i = 0; i <= along; i++) {
    const t = i / Math.max(1, along);
    const station = { ...a, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    for (let k = 0; k <= across; k++) {
      if (context.landmarks.inside(...beside(station, from + ((to - from) * k) / across))) return true;
    }
  }
  return false;
}

const ground = (grid: TerrainGrid, p: Station, offset: number, height: number): Point => {
  const [x, z] = beside(p, offset);
  return [x, sampleTerrain(grid, x, z) + height, z];
};

const GRANITE = rgb("#9c9aa4");
const GRANITE_FACE = rgb("#5f5e6b");

/** Raised kerbstones. Junctions, driveways and crossings stay open because their ribbons cover the edge. */
export function curbs(mesh: MeshBuilder, context: EdgeContext, road: Ribbon): void {
  if (!road.curbed) return;
  const uv = planarUv(1);
  const g = context.grid;
  for (const [a, b] of spans(road.points, 1.5)) {
    for (const side of [-1, 1]) {
      const inner = road.halfWidth;
      const outer = inner + CURB.width;
      if (!clear(context, a, b, side, [inner + 0.04, outer])) continue;
      const lowA = ground(g, a, side * inner, -SINK), lowB = ground(g, b, side * inner, -SINK);
      const topA = ground(g, a, side * inner, CURB.height), topB = ground(g, b, side * inner, CURB.height);
      const backA = ground(g, a, side * outer, CURB.height), backB = ground(g, b, side * outer, CURB.height);
      mesh.quad(lowA, lowB, topB, topA, [-side * a.tz, 0, side * a.tx], uv, GRANITE_FACE);
      mesh.quad(topA, topB, backB, backA, [0, 1, 0], uv, GRANITE);
    }
  }
}

/** A repeatable pseudo-random number in [0, 1) for a place, so neighbouring spans share heights. */
export function hash2(x: number, z: number): number {
  const v = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(z * 4) * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const BANK_FOOT = rgb("#8e9bb8");
const BANK_CREST = rgb("#eef3fc");
const BANK_BACK = rgb("#cdd8ec");

export const BANK = { path: { width: 0.55, height: 0.22 }, road: { width: 0.85, height: 0.32 } } as const;

/**
 * The Y-intersection (FEAT-102.7): where the avenue from the gates splits below the Arts
 * Building, at the node shared by OSM way/13502754, way/1296208356 and way/1296208357.
 * That this fork is the place people call the Y is an inference from McGill's own wording,
 * "where the main road splits"; its round cleared paving and its size are our guesses. No
 * artwork there is reproduced.
 */
export const Y_PLAZA = { x: -75.5, z: -99, radius: 8.5, way: "way/13502754" } as const;

/** A low ridge of ploughed snow just outside a cleared surface. */
export function snowbank(meshAt: (x: number, z: number) => MeshBuilder, context: EdgeContext, ribbon: Ribbon): void {
  if (ribbon.role === "steps" || ribbon.role === "crossing") return;
  const size = ribbon.role === "road" ? BANK.road : BANK.path;
  const start = ribbon.halfWidth + (ribbon.curbed ? CURB.width : 0);
  const uv = planarUv(2);
  for (const [a, b] of spans(ribbon.points, 2)) {
    for (const side of [-1, 1]) {
      if (!clear(context, a, b, side, [start + 0.05, start + size.width * 0.4, start + size.width])) continue;
      if (onLandmark(context, a, b, side * start, side * (start + size.width))) continue;
      if ([a, b].some((p) => {
        const [x, z] = beside(p, side * (start + size.width / 2));
        return Math.hypot(x - Y_PLAZA.x, z - Y_PLAZA.z) < Y_PLAZA.radius + 0.5;
      })) continue;
      const g = context.grid;
      const section = (p: Station): [Point, Point, Point] => {
        const [cx, cz] = beside(p, side * (start + size.width * 0.4));
        const noise = hash2(cx, cz);
        return [
          ground(g, p, side * (start + 0.02), -0.01),
          ground(g, p, side * (start + size.width * (0.3 + noise * 0.25)), size.height * (0.5 + noise * 0.5)),
          ground(g, p, side * (start + size.width), -SINK),
        ];
      };
      const first = section(a);
      const second = section(b);
      const mesh = meshAt(a.x, a.z);
      const slope = (i: 0 | 1, toward: Point, from: Color, to: Color): void => {
        mesh.face(first[i], second[i], second[i + 1]!, toward, uv, [from, from, to]);
        mesh.face(first[i], second[i + 1]!, first[i + 1]!, toward, uv, [from, to, to]);
      };
      slope(0, [-side * a.tz, 1, side * a.tx], BANK_FOOT, BANK_CREST);
      slope(1, [side * a.tz, 1, -side * a.tx], BANK_CREST, BANK_BACK);
    }
  }
}
