import { createPlayer, teleportPlayer, type PlayerState } from "../../player/controller.ts";
import type { WorldCollision, WorldData } from "../../world/types.ts";

type Bounds = WorldData["bounds"];

const MAX_SNAP = 40;

/** Offsets by distance: every metre near the point, then every 3 m out to MAX_SNAP. */
const OFFSETS: ReadonlyArray<readonly [number, number]> = (() => {
  const list: Array<[number, number]> = [];
  for (let dx = -MAX_SNAP; dx <= MAX_SNAP; dx++) {
    for (let dz = -MAX_SNAP; dz <= MAX_SNAP; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > MAX_SNAP) continue;
      if (d > 8 && (dx % 3 !== 0 || dz % 3 !== 0)) continue;
      list.push([dx, dz]);
    }
  }
  return list.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
})();

/**
 * The nearest free walkable point to (x, z), within 40 m, or null when there is none (or the input is not finite).
 * A point is free when the map teleport accepts it (inside the world, not in a building, not on steep ground, with
 * room) and it is not in water. The caller falls back to the normal spawn on null.
 */
export function snapToWalkable(
  collision: WorldCollision,
  bounds: Bounds,
  base: PlayerState,
  x: number,
  z: number,
): { x: number; z: number } | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const cx = Math.min(bounds.maxX - 1, Math.max(bounds.minX + 1, x));
  const cz = Math.min(bounds.maxZ - 1, Math.max(bounds.minZ + 1, z));
  for (const [dx, dz] of OFFSETS) {
    const px = cx + dx;
    const pz = cz + dz;
    try {
      if (collision.waterAt(px, pz)) continue;
      if (teleportPlayer(base, px, pz, collision, bounds) !== base) return { x: px, z: pz };
    } catch {
      // A broken query is not a safe place to stand.
    }
  }
  return null;
}

/** The start for a parsed link: snapped, or null so the normal spawn is used. Uses the spawn as the base state. */
export function shareStartPoint(
  collision: WorldCollision,
  bounds: Bounds,
  spawn: { x: number; z: number; facing: number },
  x: number,
  z: number,
): { x: number; z: number } | null {
  return snapToWalkable(collision, bounds, createPlayer(collision, spawn.x, spawn.z, spawn.facing), x, z);
}
