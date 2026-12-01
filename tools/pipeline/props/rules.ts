/** Where a prop may stand, measured against buildings and mapped ways. */
import { closestOnSegment, pointInRings } from "../../../src/core/geometry2d.ts";
import { ribbonOf } from "../../../src/render/layers/ground/ways.ts";
import type { Footprint } from "../../../src/render/props/shapes.ts";
import type { Building, Way } from "../../../src/world/types.ts";

export interface Clearance {
  /** Least distance from the edge of a drawn road. */
  road: number;
  /** Least distance from the edge of a drawn sidewalk, path, crossing or stair. */
  path: number;
  /** Least distance from a solid footprint's walls. Inside is never allowed. */
  wall: number;
}

/** Artistic placement: fully off the drawn road and path, with a little room. */
export const HAND: Clearance = { road: 0.4, path: 0.4, wall: 0.6 };
/** Construction details also stay well away from walking lines. */
export const HAND_WORKS: Clearance = { road: 0.4, path: 2, wall: 0.6 };

/** Spacing of the points checked along a long footprint. */
const SAMPLE = 0.2;

export interface Site {
  insideBuilding(x: number, z: number): boolean;
  wallDistance(x: number, z: number): number;
  /** Nearest way of the given family: its distance and the closest point on it. */
  nearest(x: number, z: number, family: "road" | "path" | "any"): { distance: number; x: number; z: number };
  /** Gap from the point to the nearest drawn ribbon edge of the family; negative is inside one. */
  edgeDistance(x: number, z: number, family: "road" | "path"): number;
  /** True when no part of the footprint lies on a drawn road, path or stair. */
  offRibbons(shape: Footprint): boolean;
  /** True when no part of the footprint is in a building or closer than `gap` to its walls. */
  offWalls(shape: Footprint, gap: number): boolean;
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

  // The widths the ground layer draws, from the same function.
  const ribbons = ways.map((way) => ribbonOf(way));
  const edgeDistance: Site["edgeDistance"] = (x, z, family) => {
    let best = Infinity;
    for (const ribbon of ribbons) {
      if ((ribbon.role === "road") !== (family === "road")) continue;
      const p = ribbon.points;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const c = closestOnSegment(x, z, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!);
        best = Math.min(best, Math.hypot(x - c.x, z - c.z) - ribbon.halfWidth);
      }
    }
    return best;
  };
  const along = (shape: Footprint, ok: (x: number, z: number) => boolean): boolean => {
    const steps = Math.ceil(Math.hypot(shape.x2 - shape.x, shape.z2 - shape.z) / SAMPLE);
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0;
      if (!ok(shape.x + (shape.x2 - shape.x) * t, shape.z + (shape.z2 - shape.z) * t)) return false;
    }
    return true;
  };

  return {
    edgeDistance,
    offRibbons: (shape) => along(shape, (x, z) =>
      edgeDistance(x, z, "road") >= shape.radius && edgeDistance(x, z, "path") >= shape.radius),
    offWalls: (shape, gap) => along(shape, (x, z) => !insideBuilding(x, z) && wallDistance(x, z) >= shape.radius + gap),
    insideBuilding,
    wallDistance,
    nearest,
    allows: (x, z, clearance) =>
      !insideBuilding(x, z) && wallDistance(x, z) >= clearance.wall &&
      edgeDistance(x, z, "road") >= clearance.road && edgeDistance(x, z, "path") >= clearance.path,
  };
}
