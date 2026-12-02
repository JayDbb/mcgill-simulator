import { pointInRings } from "../core/geometry2d.ts";
import type { WorldData } from "../world/types.ts";

export interface AreaHit {
  id: string;
  name: string;
  kind: "green" | "pitch";
}

/** Named areas under a feet position, largest-name-first for stable banners. */
export function areasAt(world: WorldData, x: number, z: number): AreaHit[] {
  const hits: AreaHit[] = [];
  for (const area of world.areas) {
    if (!area.name) continue;
    if (!pointInRings(x, z, area.rings)) continue;
    hits.push({ id: area.id, name: area.name, kind: area.kind });
  }
  hits.sort((a, b) => b.name.length - a.name.length || a.name.localeCompare(b.name));
  return hits;
}

/** Place under the minimap plus a short discovery toast (SPEC §7.2 / ART-119.3). */
export class AreaBanner {
  private readonly element: HTMLElement;
  private readonly place: HTMLElement | null;
  private readonly world: WorldData;
  private currentId: string | null = null;
  private hideAt = 0;

  constructor(element: HTMLElement, world: WorldData, place: HTMLElement | null = null) {
    this.element = element;
    this.place = place;
    this.world = world;
    this.element.hidden = true;
    if (this.place) this.place.hidden = true;
  }

  update(x: number, z: number, nowMs: number): void {
    const [hit] = areasAt(this.world, x, z);
    if (this.place) {
      if (hit) {
        this.place.hidden = false;
        this.place.textContent = hit.name;
      } else {
        this.place.hidden = true;
        this.place.textContent = "";
      }
    }
    if (hit && hit.id !== this.currentId) {
      this.currentId = hit.id;
      this.element.hidden = false;
      this.element.textContent = hit.name;
      this.hideAt = nowMs + 3500;
      return;
    }
    if (!hit) this.currentId = null;
    if (!this.element.hidden && nowMs >= this.hideAt) this.element.hidden = true;
  }
}
