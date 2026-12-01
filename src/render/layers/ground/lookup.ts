/** Spatial lookups used to cut curbs, snowbanks and paint where other things are in the way. */
import { closestOnSegment, pointInRingsBounded } from "../../../core/geometry2d.ts";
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

export class BuildingIndex {
  private readonly cells = new Map<number, Building[]>();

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
      insert(this.cells, minX, minZ, maxX, maxZ, building);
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
    return at(this.cells, x, z).some((b) => pointInRingsBounded(x, z, b.rings));
  }
}
