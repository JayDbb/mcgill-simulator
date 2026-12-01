/** Where a prop may stand, measured against buildings and mapped ways. */
import { closestOnSegment, pointInRings } from "../../../src/core/geometry2d.ts";
import type { Building, Way } from "../../../src/world/types.ts";

/** Half of the drawn widths in src/ui/mapDraw.ts. Neither is a surveyed width. */
export const ROAD_HALF_WIDTH = 3;
export const PATH_HALF_WIDTH = 1;

export interface Clearance {
  /** Least distance from a road centreline. */
  road: number;
  /** Least distance from a path or stair centreline. */
  path: number;
  /** Least distance from a solid footprint's walls. Inside is never allowed. */
  wall: number;
}

/** Artistic placement: fully off the drawn road and path, with a little room. */
export const HAND: Clearance = { road: ROAD_HALF_WIDTH + 0.4, path: PATH_HALF_WIDTH + 0.4, wall: 0.6 };
/** Construction details also stay well away from walking lines. */
export const HAND_WORKS: Clearance = { road: ROAD_HALF_WIDTH + 0.4, path: PATH_HALF_WIDTH + 2, wall: 0.6 };

export interface Site {
  insideBuilding(x: number, z: number): boolean;
  wallDistance(x: number, z: number): number;
  /** Nearest way of the given family: its distance and the closest point on it. */
  nearest(x: number, z: number, family: "road" | "path" | "any"): { distance: number; x: number; z: number };
  allows(x: number, z: number, clearance: Clearance): boolean;
}

export function createSite(buildings: readonly Building[], ways: readonly Way[]): Site {
  const solid = buildings.filter((b) => b.solid).map((b) => {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const ring of b.rings) {
      for (let i = 0; i < ring.length; i += 2) {
        minX = Math.min(minX, ring[i]!);
        maxX = Math.max(maxX, ring[i]!);
        minZ = Math.min(minZ, ring[i + 1]!);
        maxZ = Math.max(maxZ, ring[i + 1]!);
      }
    }
    return { rings: b.rings, minX, minZ, maxX, maxZ };
  });

  const insideBuilding = (x: number, z: number): boolean =>
    solid.some((b) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && pointInRings(x, z, b.rings));

  const wallDistance = (x: number, z: number): number => {
    let best = Infinity;
    for (const b of solid) {
      if (x < b.minX - best || x > b.maxX + best || z < b.minZ - best || z > b.maxZ + best) continue;
      for (const ring of b.rings) {
        const n = ring.length / 2;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
          best = Math.min(best, Math.hypot(x - c.x, z - c.z));
        }
      }
    }
    return best;
  };

  const nearest: Site["nearest"] = (x, z, family) => {
    const best = { distance: Infinity, x, z };
    for (const way of ways) {
      if (family !== "any" && (way.kind === "road") !== (family === "road")) continue;
      const p = way.points;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const c = closestOnSegment(x, z, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!);
        const distance = Math.hypot(x - c.x, z - c.z);
        if (distance < best.distance) Object.assign(best, { distance, x: c.x, z: c.z });
      }
    }
    return best;
  };

  return {
    insideBuilding,
    wallDistance,
    nearest,
    allows: (x, z, clearance) =>
      !insideBuilding(x, z) && wallDistance(x, z) >= clearance.wall &&
      nearest(x, z, "road").distance >= clearance.road && nearest(x, z, "path").distance >= clearance.path,
  };
}
