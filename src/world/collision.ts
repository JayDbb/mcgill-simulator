import { closestOnSegment, pointInRings } from "../core/geometry2d.ts";
import { barrierPieces, isMasonry, pieceRing } from "./barriers.ts";
import { sampleTerrain, terrainGradient } from "./terrain.ts";
import { waterShapes, type WaterFeature } from "./water.ts";
import type { Building, RayHit, SweepHit, Vec3, WaterBody, WayKind, WorldCollision, WorldData, TerrainGrid } from "./types.ts";

/** A vertical prism that blocks movement: walls from `base` to `top` and a flat lid. */
export interface Solid {
  rings: Float32Array[];
  base: number;
  top: number;
  /** A tread or landing: its lid can be stood on and it has no walls. */
  floor?: boolean;
  /** Its lid holds whoever comes down on it, so a low wall cannot be sunk into from above. */
  landable?: boolean;
  /** A mapped wall, fence or railing: blocks the player but is not a building, so `solidAt` ignores it. */
  barrier?: boolean;
  /** Rays and the camera pass through it: thin open barriers, so the view does not jump around them. */
  passRays?: boolean;
  /** Mapped water: blocks like a barrier, but a capsule inside it is pushed out through the nearest edge. */
  water?: { surfaceHeight: number; stream: boolean };
}

/**
 * The top of one drawn stair tread: level along the walk from a to b, `halfWidth` to each side.
 * Offsets are measured as (x - ax) * tz - (z - az) * tx, where (tx, tz) is the unit direction
 * from a to b; the height runs straight from `right` (-halfWidth) to `left` (+halfWidth).
 * It has no walls and does not stop rays, which still meet the terrain just below.
 */
export interface Tread {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfWidth: number;
  left: number;
  right: number;
}

/** How far the feet may have passed a landable lid within one step and still be caught. */
const LID_CATCH = 0.2;
/** A capsule rests on a landable lid when it overlaps it, so this equals the player's radius. */
const LID_OVERHANG = 0.35;

/** How far above the feet a floor is picked up. Must equal the controller's step height. */
export const FLOOR_REACH = 0.45;

/** Hand-built shapes that take the place of some buildings' prisms, or add to them. */
export interface SolidOverrides {
  replaced: ReadonlySet<string>;
  solids: readonly Solid[];
  /** Drawn stair treads, which are walked on like floors. */
  treads?: readonly Tread[];
}

interface Edge {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  solid: Solid;
}

/**
 * Steepest ground that can be walked up, as rise per metre (45 degrees). It leaves natural
 * slopes alone (99% of the campus grid is gentler) and stops walking up retaining walls and
 * cliffs. Mapped ways are exempt: the bare-earth model draws some real stairs and ramps
 * steeper than any limit that would still stop a cliff.
 */
export const MAX_WALKABLE_SLOPE = 1;
/** Metres either side of a mapped way's centreline that are always walkable. */
export const WAY_CORRIDOR: Readonly<Record<WayKind, number>> = { road: 4, path: 2, steps: 2 };

interface WaySegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  reach: number;
}

const CELL = 16;
const SKIN = 1e-3;
const key = (cx: number, cz: number): number => (cx + 4096) * 8192 + (cz + 4096);

/**
 * Terrain along a wall edge is straight between the places where the edge crosses a grid
 * line or a cell diagonal, so sampling those and the ends finds its true low and high.
 */
function edgeParameters(grid: TerrainGrid, ax: number, az: number, bx: number, bz: number): number[] {
  const u = (x: number): number => (x - grid.minX) / grid.cellSize;
  const v = (z: number): number => (z - grid.minZ) / grid.cellSize;
  const parameters = [0, 1];
  // Grid lines are integer u or v; diagonals are integer u + v.
  for (const [from, to] of [[u(ax), u(bx)], [v(az), v(bz)], [u(ax) + v(az), u(bx) + v(bz)]] as const) {
    if (from === to) continue;
    for (let line = Math.ceil(Math.min(from, to)); line <= Math.floor(Math.max(from, to)); line++) {
      parameters.push((line - from) / (to - from));
    }
  }
  return parameters;
}

/** Vertical extent used by both collision and rendering, so they cannot disagree. */
export function buildingExtent(data: WorldData, building: Building): { base: number; top: number } {
  let low = Infinity;
  let high = -Infinity;
  for (const ring of building.rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [ax, az, bx, bz] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!];
      for (const t of edgeParameters(data.terrain, ax, az, bx, bz)) {
        const h = sampleTerrain(data.terrain, ax + (bx - ax) * t, az + (bz - az) * t);
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    }
  }
  return { base: low - 0.5, top: high + building.height };
}

/** How far above the water surface the blocking prism rises: over a basin's rim, under a jump's apex. */
const WATER_CLEARANCE = 0.2;

/** Metres either side of a mapped way's centreline that cross a stream. */
const BRIDGE_REACH = 1.2;

/** Rounding room at tread edges; wider would pick up the next tread before the drawn one. */
const EDGE = 1e-6;

/** The tread's height at a point over it, or null beside it. */
export function treadHeight(tread: Tread, x: number, z: number): number | null {
  const dx = tread.bx - tread.ax;
  const dz = tread.bz - tread.az;
  const length = Math.hypot(dx, dz);
  if (length === 0) return null;
  const along = ((x - tread.ax) * dx + (z - tread.az) * dz) / length;
  if (along < -EDGE || along > length + EDGE) return null;
  const offset = ((x - tread.ax) * dz - (z - tread.az) * dx) / length;
  if (Math.abs(offset) > tread.halfWidth + EDGE) return null;
  return tread.right + ((tread.left - tread.right) * (offset + tread.halfWidth)) / (2 * tread.halfWidth);
}

/** Whether a circle reaches into a footprint. */
function overlaps(x: number, z: number, radius: number, rings: readonly Float32Array[]): boolean {
  if (pointInRings(x, z, rings)) return true;
  return rings.some((ring) => {
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length;
      const c = closestOnSegment(x, z, ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!);
      if (Math.hypot(x - c.x, z - c.z) < radius) return true;
    }
    return false;
  });
}

/**
 * Prism collision over building footprints with a uniform-grid edge index.
 * Floors given by landmarks and drawn stair treads can be stood on, building and landmark lids
 * hold whoever comes down on them, and overhead pieces are ceilings. Mapped walls, fences and
 * railings are thin prisms from `barrierPieces`. Not modelled yet: water.
 */
export class FootprintCollision implements WorldCollision {
  private readonly edges = new Map<number, Edge[]>();
  /** Sides of floors: they never block the capsule, but rays stop at them. */
  private readonly floorEdges = new Map<number, Edge[]>();
  private readonly solidCells = new Map<number, Solid[]>();
  private readonly wayCells = new Map<number, WaySegment[]>();
  private readonly treadCells = new Map<number, Tread[]>();
  private readonly data: WorldData;

  /** `options.barriers: false` leaves out mapped walls and fences, as in the gray-box view, which draws none. */
  constructor(data: WorldData, overrides?: SolidOverrides, options: { barriers?: boolean; water?: boolean | readonly WaterFeature[] } = {}) {
    this.data = data;
    for (const way of data.ways) {
      const reach = WAY_CORRIDOR[way.kind];
      const p = way.points;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const s: WaySegment = { ax: p[i]!, az: p[i + 1]!, bx: p[i + 2]!, bz: p[i + 3]!, reach };
        this.insert(this.wayCells, s, Math.min(s.ax, s.bx) - reach, Math.min(s.az, s.bz) - reach, Math.max(s.ax, s.bx) + reach, Math.max(s.az, s.bz) + reach);
      }
    }
    for (const tread of overrides?.treads ?? []) {
      const reach = tread.halfWidth;
      this.insert(this.treadCells, tread, Math.min(tread.ax, tread.bx) - reach, Math.min(tread.az, tread.bz) - reach,
        Math.max(tread.ax, tread.bx) + reach, Math.max(tread.az, tread.bz) + reach);
    }
    const prisms = data.buildings
      .filter((building) => building.solid && !overrides?.replaced.has(building.id))
      .map((building): Solid => ({ rings: building.rings, ...buildingExtent(data, building), landable: true }));
    // The same pieces the barriers layer draws.
    const barriers = options.barriers === false ? [] : barrierPieces(data).map((piece): Solid => ({
      rings: [pieceRing(piece)], base: piece.base, top: piece.top, barrier: true,
      ...(isMasonry(piece.kind) ? { landable: true } : { passRays: true }),
    }));
    // The same shapes the water layer draws. The prism rises a little over the surface, so a jump clears a stream.
    const wet = options.water === false ? [] : waterShapes(data.terrain, options.water === true ? undefined : options.water)
      .map((shape): Solid => ({
        rings: [shape.ring], base: shape.floor - 2, top: shape.top + WATER_CLEARANCE, barrier: true, passRays: true,
        water: { surfaceHeight: shape.top, stream: shape.stream },
      }));
    for (const solid of [...prisms, ...(overrides?.solids ?? []), ...barriers, ...wet]) {
      const box = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
      for (const ring of solid.rings) {
        const n = ring.length / 2;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const edge: Edge = { ax: ring[i * 2]!, az: ring[i * 2 + 1]!, bx: ring[j * 2]!, bz: ring[j * 2 + 1]!, solid };
          this.insert(solid.floor ? this.floorEdges : this.edges, edge, Math.min(edge.ax, edge.bx), Math.min(edge.az, edge.bz), Math.max(edge.ax, edge.bx), Math.max(edge.az, edge.bz));
          box.minX = Math.min(box.minX, edge.ax);
          box.minZ = Math.min(box.minZ, edge.az);
          box.maxX = Math.max(box.maxX, edge.ax);
          box.maxZ = Math.max(box.maxZ, edge.az);
        }
      }
      this.insert(this.solidCells, solid, box.minX, box.minZ, box.maxX, box.maxZ);
    }
  }

  private insert<T>(map: Map<number, T[]>, item: T, minX: number, minZ: number, maxX: number, maxZ: number): void {
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const k = key(cx, cz);
        const list = map.get(k);
        if (list) list.push(item);
        else map.set(k, [item]);
      }
    }
  }

  private query<T>(map: Map<number, T[]>, x: number, z: number, reach: number): Set<T> {
    const found = new Set<T>();
    for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
      for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
        for (const item of map.get(key(cx, cz)) ?? []) found.add(item);
      }
    }
    return found;
  }

  terrainHeight(x: number, z: number): number {
    return sampleTerrain(this.data.terrain, x, z);
  }

  steepUphill(x: number, z: number): { x: number; z: number } | null {
    const gradient = terrainGradient(this.data.terrain, x, z);
    const slope = Math.hypot(gradient.x, gradient.z);
    if (slope <= MAX_WALKABLE_SLOPE) return null;
    for (const s of this.query(this.wayCells, x, z, 0)) {
      const c = closestOnSegment(x, z, s.ax, s.az, s.bx, s.bz);
      if (Math.hypot(x - c.x, z - c.z) <= s.reach) return null;
    }
    return { x: gradient.x / slope, z: gradient.z / slope };
  }

  /**
   * The ground, a floor or stair tread within reach of `fromY`, or a landable lid at about `fromY` or below.
   * Without `fromY`, the highest floor.
   */
  surfaceHeight(x: number, z: number, fromY?: number): number {
    let height = this.terrainHeight(x, z);
    for (const tread of this.treadCells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const top = treadHeight(tread, x, z);
      if (top !== null && top > height && (fromY === undefined || top <= fromY + FLOOR_REACH)) height = top;
    }
    for (const solid of this.query(this.solidCells, x, z, LID_OVERHANG)) {
      if (solid.top <= height) continue;
      if (solid.floor) {
        if (fromY !== undefined && solid.top > fromY + FLOOR_REACH) continue;
        if (pointInRings(x, z, solid.rings)) height = solid.top;
      } else if (solid.landable && fromY !== undefined && solid.top <= fromY + LID_CATCH) {
        if (overlaps(x, z, LID_OVERHANG, solid.rings)) height = solid.top;
      }
    }
    return height;
  }

  /** The lowest underside over the point that starts above `minY` and below `maxY`. */
  ceiling(x: number, z: number, minY: number, maxY: number): number | null {
    let lowest: number | null = null;
    for (const solid of this.query(this.solidCells, x, z, 0)) {
      if (solid.base <= minY || solid.base >= (lowest ?? maxY)) continue;
      // A tread within reach is stepped onto, not bumped into.
      if (solid.floor && solid.top <= minY + FLOOR_REACH) continue;
      if (pointInRings(x, z, solid.rings)) lowest = solid.base;
    }
    return lowest;
  }

  /** The water over the point, if it is inside a mapped basin or stream. */
  waterAt(x: number, z: number): WaterBody | null {
    return this.waterBody(x, z)?.water ?? null;
  }

  /** A stream under a mapped way is crossed by a bridge or ford: its centreline stays walkable. */
  private bridged(solid: Solid, x: number, z: number): boolean {
    if (!solid.water?.stream) return false;
    for (const s of this.query(this.wayCells, x, z, 0)) {
      const c = closestOnSegment(x, z, s.ax, s.az, s.bx, s.bz);
      if (Math.hypot(x - c.x, z - c.z) <= BRIDGE_REACH) return true;
    }
    return false;
  }

  private waterBody(x: number, z: number, except?: Solid): Solid | null {
    for (const solid of this.query(this.solidCells, x, z, 0)) {
      if (solid.water && solid !== except && pointInRings(x, z, solid.rings) && !this.bridged(solid, x, z)) return solid;
    }
    return null;
  }

  /** The solid whose footprint contains the point at this height, if any. */
  solidAt(x: number, y: number, z: number): boolean {
    for (const solid of this.query(this.solidCells, x, z, 0)) {
      if (!solid.barrier && y >= solid.base && y <= solid.top && pointInRings(x, z, solid.rings)) return true;
    }
    return false;
  }

  /**
   * Pushes a circle out of every wall it overlaps. `side` is a position known to be
   * outside, which decides the push direction if the centre crossed a wall.
   */
  private depenetrate(
    x: number, z: number, feet: number, radius: number, height: number, side: { x: number; z: number },
    ignore?: ReadonlySet<Solid>,
  ): { x: number; z: number; nx: number; nz: number; hit: boolean; resolved: boolean } {
    let hit = false;
    let nx = 0;
    let nz = 0;
    for (let iteration = 0; iteration < 8; iteration++) {
      let deepest = 0;
      let push: { x: number; z: number; nx: number; nz: number } | null = null;
      for (const edge of this.query(this.edges, x, z, radius)) {
        if (feet >= edge.solid.top || feet + height <= edge.solid.base || ignore?.has(edge.solid)) continue;
        const c = closestOnSegment(x, z, edge.ax, edge.az, edge.bx, edge.bz);
        const dx = x - c.x;
        const dz = z - c.z;
        const distance = Math.hypot(dx, dz);
        let depth = radius - distance;
        if (edge.solid.water && this.bridged(edge.solid, c.x, c.z)) continue;
        const inWater = edge.solid.water && this.waterBody(x, z) !== null;
        // Joints between a stream's pieces are not shores.
        if (edge.solid.water && (inWater || depth > 0) && this.waterBody(c.x, c.z, edge.solid)) continue;
        // Inside water, out through the nearest shore: the far side of the edge is dry.
        if (inWater) depth = 1e4 - distance;
        if (depth <= deepest + 1e-6) continue;
        let ux = dx / distance;
        let uz = dz / distance;
        if (inWater) [ux, uz] = [-ux, -uz];
        if (distance < 1e-6) {
          const length = Math.hypot(side.x - c.x, side.z - c.z) || 1;
          ux = (side.x - c.x) / length;
          uz = (side.z - c.z) / length;
        }
        deepest = depth;
        push = { x: c.x + ux * (radius + SKIN), z: c.z + uz * (radius + SKIN), nx: ux, nz: uz };
      }
      if (!push) return { x, z, nx, nz, hit, resolved: true };
      ({ x, z, nx, nz } = push);
      hit = true;
    }
    return { x, z, nx, nz, hit, resolved: false };
  }

  /** Returns the first contact along the motion, or an empty list when the path is clear. */
  sweepCapsule(from: Vec3, to: Vec3, radius: number, height: number): SweepHit[] {
    const hits = this.sweep(from, to, radius, height);
    const [first] = hits;
    // Starting inside a thin barrier that backs onto a building leaves no way out by pushing, so the barrier
    // the capsule already overlaps lets it walk out; it is solid again from the first step that clears it.
    if (first && first.t * Math.hypot(to.x - from.x, to.z - from.z) <= radius * 0.5 + 1e-9 &&
      first.position.x === from.x && first.position.z === from.z) {
      const inside = this.barriersAround(from, radius, height);
      if (inside.size) return this.sweep(from, to, radius, height, inside);
    }
    return hits;
  }

  /** Mapped barriers that the capsule at `at` overlaps. */
  private barriersAround(at: Vec3, radius: number, height: number): Set<Solid> {
    const found = new Set<Solid>();
    for (const edge of this.query(this.edges, at.x, at.z, radius)) {
      const { solid } = edge;
      if (!solid.barrier || solid.water || at.y >= solid.top || at.y + height <= solid.base) continue;
      const c = closestOnSegment(at.x, at.z, edge.ax, edge.az, edge.bx, edge.bz);
      if (Math.hypot(at.x - c.x, at.z - c.z) < radius - SKIN || pointInRings(at.x, at.z, solid.rings)) found.add(solid);
    }
    return found;
  }

  private sweep(from: Vec3, to: Vec3, radius: number, height: number, ignore?: ReadonlySet<Solid>): SweepHit[] {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    // Steps shorter than the radius cannot jump across a wall.
    const steps = Math.max(1, Math.ceil(length / (radius * 0.5)));
    let previous = { x: from.x, z: from.z };
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      const y = from.y + (to.y - from.y) * t;
      const result = this.depenetrate(x, z, y, radius, height, previous, ignore);
      if (result.hit) {
        // In a wedge that cannot be resolved, stay at the last free position.
        const position = result.resolved ? { x: result.x, y, z: result.z } : { x: previous.x, y, z: previous.z };
        return [{ t, position, normal: { x: result.nx, y: 0, z: result.nz } }];
      }
      previous = { x, z };
    }
    return [];
  }

  /** Nearest hit against walls, roofs and terrain. */
  raycast(origin: Vec3, direction: Vec3, maxDistance: number): RayHit | null {
    // An unbounded or undefined reach would march the height field for ever.
    if (!Number.isFinite(maxDistance)) return null;
    let best = Infinity;
    const midX = origin.x + (direction.x * maxDistance) / 2;
    const midZ = origin.z + (direction.z * maxDistance) / 2;
    const reach = maxDistance / 2 + 1;

    const sides = [...this.query(this.edges, midX, midZ, reach), ...this.query(this.floorEdges, midX, midZ, reach)];
    for (const edge of sides) {
      const ex = edge.bx - edge.ax;
      const ez = edge.bz - edge.az;
      const denom = direction.x * ez - direction.z * ex;
      if (Math.abs(denom) < 1e-9) continue;
      const t = ((edge.ax - origin.x) * ez - (edge.az - origin.z) * ex) / denom;
      const s = ((edge.ax - origin.x) * direction.z - (edge.az - origin.z) * direction.x) / denom;
      if (t < 0 || t > maxDistance || s < 0 || s > 1) continue;
      const y = origin.y + direction.y * t;
      if (!edge.solid.passRays && y >= edge.solid.base && y <= edge.solid.top) best = Math.min(best, t);
    }

    if (direction.y !== 0) {
      for (const solid of this.query(this.solidCells, midX, midZ, reach)) {
        if (solid.passRays) continue;
        // Lids from above; from below, the underside of a piece that hangs in the air.
        const t = ((direction.y < 0 ? solid.top : solid.base) - origin.y) / direction.y;
        if (t >= 0 && t <= maxDistance && t < best &&
          pointInRings(origin.x + direction.x * t, origin.z + direction.z * t, solid.rings)) best = t;
      }
    }

    // March the height field, then bisect the crossing.
    const above = (t: number): boolean =>
      origin.y + direction.y * t >= this.terrainHeight(origin.x + direction.x * t, origin.z + direction.z * t);
    let previous = 0;
    for (let t = 0.5; previous < Math.min(maxDistance, best); t += 0.5) {
      const current = Math.min(t, maxDistance);
      if (above(previous) && !above(current)) {
        let low = previous;
        let high = current;
        for (let i = 0; i < 12; i++) {
          const mid = (low + high) / 2;
          if (above(mid)) low = mid;
          else high = mid;
        }
        best = Math.min(best, low);
        break;
      }
      previous = current;
    }

    if (best > maxDistance) return null;
    return {
      distance: best,
      point: { x: origin.x + direction.x * best, y: origin.y + direction.y * best, z: origin.z + direction.z * best },
    };
  }
}
