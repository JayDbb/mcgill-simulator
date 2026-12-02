/**
 * PERF-506: the world is built in rings around the spawn. Ring 0 (what a good first Play needs) is
 * built before Play is enabled; the other rings follow in time-sliced steps while the player already
 * walks. This file holds the rules that do not touch the browser: which ring an item belongs to, how
 * far the player may go while the rest is missing (the safe radius), and which features wait for the
 * whole world. All distances are Chebyshev (the larger of |dx| and |dz|), so that the built region is
 * a square that a rectangle `Bounds` can describe.
 */
import type { Bounds } from "./coords.ts";

export interface Point2 {
  x: number;
  z: number;
}

/**
 * Outer edge of rings 0 to 3, in metres from the spawn. Ring 4 is everything beyond. The first is the
 * "about 150 m" a first Play needs; the world is about 1.1 by 1.3 km, so the others are of similar size.
 */
export const RING_EDGES = [150, 300, 500, 750] as const;
export const RING_COUNT = RING_EDGES.length + 1;

/** The player stops this far inside the built region, so that the camera and a capsule's reach stay in it. */
export const SAFE_MARGIN = 12;

export const chebyshev = (x: number, z: number, centre: Point2): number =>
  Math.max(Math.abs(x - centre.x), Math.abs(z - centre.z));

/** The ring a distance belongs to. */
export function ringOfDistance(distance: number): number {
  for (let ring = 0; ring < RING_EDGES.length; ring++) if (distance <= RING_EDGES[ring]!) return ring;
  return RING_EDGES.length;
}

export interface Box {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/**
 * The square a ring ends at, as a box, and the square it begins at (the one before). The last ring ends at
 * the edge of `world`. Squares are cut to the world, so a box is never larger than the terrain it paints.
 */
export function ringBox(ring: number, centre: Point2, world: Box): { outer: Box; inner: Box | null } {
  const square = (half: number): Box => ({
    minX: Math.max(world.minX, centre.x - half), maxX: Math.min(world.maxX, centre.x + half),
    minZ: Math.max(world.minZ, centre.z - half), maxZ: Math.min(world.maxZ, centre.z + half),
  });
  return {
    outer: ring < RING_EDGES.length ? square(RING_EDGES[ring]!) : { ...world },
    inner: ring > 0 ? square(RING_EDGES[ring - 1]!) : null,
  };
}

/** True where a point lies in ring `ring`: inside its outer square and outside its inner one. */
export function inRing(ring: number, x: number, z: number, centre: Point2): boolean {
  return ringOfDistance(chebyshev(x, z, centre)) === ring;
}

/** The box round flat `[x, z, ...]` rings. */
export function boxOf(rings: readonly ArrayLike<number>[]): Box {
  const box = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  for (const ring of rings) {
    for (let i = 0; i + 1 < ring.length; i += 2) {
      box.minX = Math.min(box.minX, ring[i]!);
      box.maxX = Math.max(box.maxX, ring[i]!);
      box.minZ = Math.min(box.minZ, ring[i + 1]!);
      box.maxZ = Math.max(box.maxZ, ring[i + 1]!);
    }
  }
  return box;
}

export interface Extent {
  /** Distance of the middle of the item's box: it decides the ring. */
  rep: number;
  /** Distance of the nearest point of its box (0 if the centre is inside): how close an unbuilt item can be. */
  near: number;
}

/** Where an item lies, from the box round its geometry. An item with no points belongs to ring 0 and is never near. */
export function extentOf(box: { minX: number; minZ: number; maxX: number; maxZ: number }, centre: Point2): Extent {
  if (!Number.isFinite(box.minX)) return { rep: 0, near: Infinity };
  const dx = Math.max(box.minX - centre.x, 0, centre.x - box.maxX);
  const dz = Math.max(box.minZ - centre.z, 0, centre.z - box.maxZ);
  return { rep: chebyshev((box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2, centre), near: Math.max(dx, dz) };
}

/** `items` ring by ring, nearest first inside each ring, so that what a player meets first is made first. */
export function nearestFirst<T>(items: readonly T[], extent: (item: T) => Extent): T[][] {
  const rings: { item: T; rep: number }[][] = Array.from({ length: RING_COUNT }, () => []);
  for (const item of items) {
    const { rep } = extent(item);
    rings[ringOfDistance(rep)]!.push({ item, rep });
  }
  return rings.map((ring) => ring.sort((a, b) => a.rep - b.rep).map((entry) => entry.item));
}

/**
 * What is built, and how far from the spawn the player may go. Every kind of item reports the nearest
 * point of anything it has not built yet, ring by ring; the built radius is the least of those beyond
 * the finished rings, so a big building whose middle is in ring 2 but whose wall reaches 120 m from the
 * spawn holds the radius at 120 m until ring 2 is done. Nothing about collision is in here: collision is
 * built for the whole world first, and only what is drawn waits.
 */
export class WorldBuild {
  private built = -1;
  private readonly nearest: number[] = Array.from({ length: RING_COUNT }, () => Infinity);
  private readonly listeners: (() => void)[] = [];
  private waiting: (() => void)[] = [];

  readonly centre: Point2;

  constructor(centre: Point2) {
    this.centre = centre;
  }

  /** An item of ring `ring` that is not built yet, whose nearest point is `near` metres from the spawn. */
  expect(ring: number, near: number): void {
    this.nearest[ring] = Math.min(this.nearest[ring]!, near);
  }

  /** Rings 0 to `ring` are built, whatever they hold. */
  markBuilt(ring: number): void {
    if (ring <= this.built) return;
    this.built = ring;
    for (const listener of this.listeners) listener();
    if (this.isDone()) {
      const waiting = this.waiting;
      this.waiting = [];
      for (const resolve of waiting) resolve();
    }
  }

  isDone(): boolean {
    return this.built >= RING_COUNT - 1;
  }

  /** The highest ring built, or -1. */
  builtRing(): number {
    return this.built;
  }

  /** Everything within this many metres of the spawn is built (Infinity once the world is). */
  builtRadius(): number {
    if (this.isDone()) return Infinity;
    // The grids a ring clips to (the ground mask) are exact squares, so the radius never passes the edge of the ring.
    let radius = this.built < 0 ? 0 : RING_EDGES[this.built]!;
    for (let ring = this.built + 1; ring < RING_COUNT; ring++) radius = Math.min(radius, this.nearest[ring]!);
    return Math.max(0, radius);
  }

  /** How far from the spawn a player may stand now. */
  safeRadius(): number {
    const radius = this.builtRadius();
    return Number.isFinite(radius) ? Math.max(0, radius - SAFE_MARGIN) : Infinity;
  }

  /** Updates `bounds` in place, so that everything holding it sees the new limit; the world's own once done. */
  applyTo(bounds: Bounds, world: Bounds): void {
    const radius = this.safeRadius();
    bounds.minX = Math.max(world.minX, this.centre.x - radius);
    bounds.maxX = Math.min(world.maxX, this.centre.x + radius);
    bounds.minZ = Math.max(world.minZ, this.centre.z - radius);
    bounds.maxZ = Math.min(world.maxZ, this.centre.z + radius);
  }

  /** True when `position` is near the edge of what is built, so that building should hurry outward. */
  needsHurry(position: Point2, lead = 100): boolean {
    const radius = this.builtRadius();
    return Number.isFinite(radius) && chebyshev(position.x, position.z, this.centre) > radius - lead;
  }

  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }

  /** Resolves when the whole world is built (at once if it is). */
  whenDone(): Promise<void> {
    if (this.isDone()) return Promise.resolve();
    return new Promise((resolve) => this.waiting.push(resolve));
  }
}

/**
 * Features that need every part of the world: a shared place can be anywhere, a clue and a photo show far
 * views, a flight shows them from the air, and the dash runs to checkpoints all over the campus.
 */
export const NEEDS_FULL_WORLD: ReadonlySet<string> = new Set(["share", "whereis", "photo", "flight", "dash"]);

/** Whether a feature may start now: all of them once the world is built, the others always. */
export function featureAllowed(feature: string, worldDone: boolean): boolean {
  return worldDone || !NEEDS_FULL_WORLD.has(feature);
}
