import { pointInRings } from "../core/geometry2d.ts";
import type { WorldData } from "../world/types.ts";

/** First named building or area under a map click, else null. */
export function placeNameAt(world: WorldData, x: number, z: number): string | null {
  for (const building of world.buildings) {
    if (!building.name) continue;
    if (pointInRings(x, z, building.rings)) return building.name;
  }
  for (const area of world.areas) {
    if (!area.name) continue;
    if (pointInRings(x, z, area.rings)) return area.name;
  }
  return null;
}
