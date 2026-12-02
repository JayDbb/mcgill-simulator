/** Spatial lookups used to cut curbs, snowbanks and paint where other things are in the way. */
import { closestOnSegment, pointInRings } from "../../../core/geometry2d.ts";
import type { Building } from "../../../world/types.ts";
import type { Ribbon } from "./ways.ts";

const CELL = 8;
const key = (c: number, r: number): number => c * 100_000 + r;

function insert<T>(cells: Map<number, T[]>, minX: number, minZ: number, maxX: number, maxZ: number, item: T): void {
  for (let c = Math.floor(minX / CELL); c <= Math.floor(maxX / CELL); c++) {
    for (let r = Math.floor(minZ / CELL); r <= Math.floor(maxZ / CELL); r++) {
      const list = cells.get(key(c, r));
      if (list) list.push(item);
      else cells.set(key(c, r), [item]);
    }
  }
}
const at = <T>(cells: Map<number, T[]>, x: number, z: number): T[] =>
  cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];

interface Segment {
  ribbon: Ribbon;
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

export class RibbonIndex {
  private readonly cells = new Map<number, Segment[]>();

  constructor(ribbons: readonly Ribbon[]) {
    for (const ribbon of ribbons) {
      const p = ribbon.points;
      const h = ribbon.halfWidth;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const [ax, az, bx, bz] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
        insert(this.cells, Math.min(ax, bx) - h, Math.min(az, bz) - h, Math.max(ax, bx) + h, Math.max(az, bz) + h,
          { ribbon, ax, az, bx, bz });
      }
    }
  }

  /**
   * True if (x, z) is more than `inset` metres inside a ribbon that passes `accept`. `accept` also
   * gets that segment's direction.
   */
  covered(x: number, z: number, inset: number, accept: (ribbon: Ribbon, dx: number, dz: number) => boolean): boolean {
    return at(this.cells, x, z).some((s) => {
      if (!accept(s.ribbon, s.bx - s.ax, s.bz - s.az)) return false;
      const c = closestOnSegment(x, z, s.ax, s.az, s.bx, s.bz);
      return Math.hypot(x - c.x, z - c.z) < s.ribbon.halfWidth - inset;
    });
  }
}

/** A solid's rings with their bounding box, made once (PERF-505: `inside` is asked millions of times while loading). */
interface Footprint {
  rings: Building["rings"];
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** Side of the fine cells, in metres, in which `inside` has one answer when no wall passes through. */
const FINE = 1;
const fineKey = (c: number, r: number): number => c * 1_000_000 + r;

export class BuildingIndex {
  private readonly cells = new Map<number, Footprint[]>();
  /** Fine cells that a wall of any footprint passes through, or is within a cell of. */
  private readonly walled = new Set<number>();
  /** The one answer of `inside` in each fine cell that no wall touches, made when first asked. */
  private readonly settled = new Map<number, boolean>();

  constructor(buildings: readonly Building[]) {
    for (const building of buildings) {
      if (!building.solid) continue;
      let [minX, minZ, maxX, maxZ] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const ring of building.rings) {
        for (let i = 0; i < ring.length; i += 2) {
          minX = Math.min(minX, ring[i]!);
          maxX = Math.max(maxX, ring[i]!);
          minZ = Math.min(minZ, ring[i + 1]!);
          maxZ = Math.max(maxZ, ring[i + 1]!);
        }
      }
      insert(this.cells, minX, minZ, maxX, maxZ, { rings: building.rings, minX, minZ, maxX, maxZ });
      for (const ring of building.rings) this.markWalls(ring);
    }
  }

  /** Marks the fine cells along every wall of a ring (and their neighbours), the closing wall included. */
  private markWalls(ring: Building["rings"][number]): void {
    const n = ring.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = ring[j * 2]!, az = ring[j * 2 + 1]!, bx = ring[i * 2]!, bz = ring[i * 2 + 1]!;
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (FINE / 2)));
      // Samples are half a cell apart, so most land in the cell of the one before: that one is already marked.
      let lastC = NaN, lastR = NaN;
      for (let s = 0; s <= steps; s++) {
        const c = Math.floor((ax + ((bx - ax) * s) / steps) / FINE), r = Math.floor((az + ((bz - az) * s) / steps) / FINE);
        if (c === lastC && r === lastR) continue;
        lastC = c;
        lastR = r;
        for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) this.walled.add(fineKey(c + dc, r + dr));
      }
    }
  }

  /** False only if no building's cell meets this box. */
  near(minX: number, minZ: number, maxX: number, maxZ: number): boolean {
    for (let c = Math.floor(minX / CELL); c <= Math.floor(maxX / CELL); c++) {
      for (let r = Math.floor(minZ / CELL); r <= Math.floor(maxZ / CELL); r++) {
        if (this.cells.has(key(c, r))) return true;
      }
    }
    return false;
  }

  inside(x: number, z: number): boolean {
    // Far from every wall the answer is the same over the whole fine cell (PERF-505).
    const c = Math.floor(x / FINE), r = Math.floor(z / FINE);
    const k = fineKey(c, r);
    if (!this.walled.has(k)) {
      let answer = this.settled.get(k);
      if (answer === undefined) this.settled.set(k, (answer = this.insideSlow((c + 0.5) * FINE, (r + 0.5) * FINE)));
      return answer;
    }
    return this.insideSlow(x, z);
  }

  private insideSlow(x: number, z: number): boolean {
    const list = at(this.cells, x, z);
    for (let i = 0; i < list.length; i++) {
      const b = list[i]!;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && pointInRings(x, z, b.rings)) return true;
    }
    return false;
  }
}
