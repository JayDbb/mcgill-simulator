/**
 * Adds solid props to a WorldCollision without changing it. Each is an upright cylinder, or, when
 * it has a second end, a wall with rounded ends. Raycasts ignore them on purpose, so the camera
 * does not jump around thin posts.
 *
 * No-trap rules: a capsule that already overlaps a prop may always move away from it, and no
 * sweep returns a position pushed into another prop or a wall. Where there is no such position it
 * returns the start, so a caller asking whether a spot is free must treat any hit as an overlap.
 */
import { closestOnSegment } from "../core/geometry2d.ts";
import type { RayHit, SweepHit, Vec3, WaterBody, WorldCollision } from "./types.ts";

export interface Post {
  x: number;
  z: number;
  /** The other end, for long props. */
  x2?: number;
  z2?: number;
  radius: number;
  base: number;
  top: number;
}

const CELL = 8;
const SKIN = 1e-3;
const key = (cx: number, cz: number): number => (cx + 4096) * 8192 + (cz + 4096);

/** When a start outside the circle first reaches it, as a fraction of the motion, or null. */
function circleEntry(ox: number, oz: number, dx: number, dz: number, radius: number): number | null {
  const a = dx * dx + dz * dz;
  const b = ox * dx + oz * dz;
  const discriminant = b * b - a * (ox * ox + oz * oz - radius * radius);
  if (b >= 0 || a === 0 || discriminant <= 0) return null;
  return (-b - Math.sqrt(discriminant)) / a;
}

/** First contact of a moving point with a post grown to `contact`, or null if it stays out. */
function entry(post: Post, from: Vec3, dx: number, dz: number, contact: number): number | null {
  const { x2 = post.x, z2 = post.z } = post;
  const near = closestOnSegment(from.x, from.z, post.x, post.z, x2, z2);
  const awayX = from.x - near.x;
  const awayZ = from.z - near.z;
  if (awayX * awayX + awayZ * awayZ < contact * contact) {
    // Already overlapping: motion that does not go deeper is free.
    return (dx || dz) && awayX * dx + awayZ * dz >= 0 && (awayX || awayZ) ? null : 0;
  }
  const times = [
    circleEntry(from.x - post.x, from.z - post.z, dx, dz, contact),
    circleEntry(from.x - x2, from.z - z2, dx, dz, contact),
  ];
  const length = Math.hypot(x2 - post.x, z2 - post.z);
  if (length > 0) {
    // The two straight sides.
    const [ux, uz] = [(x2 - post.x) / length, (z2 - post.z) / length];
    const offset = (from.z - post.z) * ux - (from.x - post.x) * uz;
    const speed = dz * ux - dx * uz;
    if (offset * speed < 0) {
      const t = (Math.sign(offset) * contact - offset) / speed;
      const along = (from.x + dx * t - post.x) * ux + (from.z + dz * t - post.z) * uz;
      if (t >= 0 && along >= 0 && along <= length) times.push(t);
    }
  }
  const first = Math.min(...times.map((t) => t ?? Infinity));
  return first <= 1 ? first : null;
}

export class PropCollision<Base extends WorldCollision = WorldCollision> implements WorldCollision {
  /** Posts that stay when the loaded ones are replaced, such as the bike racks. */
  private fixed: readonly Post[] = [];
  private loaded: readonly Post[] = [];
  private temporary: readonly Post[] = [];
  private readonly cells = new Map<number, Post[]>();
  private reach = 0;
  readonly base: Base;

  constructor(base: Base) {
    this.base = base;
  }

  /** Replaces the solid posts. The props layer calls this once its data has loaded. */
  setPosts(posts: readonly Post[]): void {
    this.loaded = posts;
    this.index();
  }

  /** Temporary solid posts, such as a snow fight arena's mounds while its match is live. Empty list removes them. */
  setTemporaryPosts(posts: readonly Post[]): void {
    this.temporary = posts;
    this.index();
  }

  /** Adds posts that `setPosts` does not replace. */
  addFixedPosts(posts: readonly Post[]): void {
    this.fixed = [...this.fixed, ...posts];
    this.index();
  }

  private index(): void {
    this.cells.clear();
    this.reach = 0;
    for (const post of [...this.fixed, ...this.loaded, ...this.temporary]) {
      const { x2 = post.x, z2 = post.z } = post;
      // Filed under its middle; `reach` covers how far any post extends from there.
      const k = key(Math.floor((post.x + x2) / 2 / CELL), Math.floor((post.z + z2) / 2 / CELL));
      const list = this.cells.get(k);
      if (list) list.push(post);
      else this.cells.set(k, [post]);
      this.reach = Math.max(this.reach, post.radius + Math.hypot(x2 - post.x, z2 - post.z) / 2);
    }
  }

  private near(minX: number, minZ: number, maxX: number, maxZ: number): Post[] {
    const found: Post[] = [];
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) found.push(...(this.cells.get(key(cx, cz)) ?? []));
    }
    return found;
  }

  /** The first contact of a moving upright capsule with any post, or null. */
  private sweepPosts(from: Vec3, to: Vec3, radius: number, height: number): SweepHit | null {
    const reach = radius + this.reach;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    let best: { t: number; post: Post } | null = null;
    for (const post of this.near(
      Math.min(from.x, to.x) - reach, Math.min(from.z, to.z) - reach, Math.max(from.x, to.x) + reach, Math.max(from.z, to.z) + reach,
    )) {
      const t = entry(post, from, dx, dz, radius + post.radius);
      if (t === null) continue;
      const y = from.y + (to.y - from.y) * t;
      if (y >= post.top || y + height <= post.base) continue;
      if (!best || t < best.t) best = { t, post };
    }
    if (!best) return null;
    const { t, post } = best;
    const x = from.x + dx * t;
    const z = from.z + dz * t;
    const { x2 = post.x, z2 = post.z } = post;
    const centre = closestOnSegment(x, z, post.x, post.z, x2, z2);
    let ux = x - centre.x;
    let uz = z - centre.z;
    if (Math.hypot(ux, uz) < 1e-6) {
      // On the centre line: leave square to a long post, or back the way it came.
      [ux, uz] = x2 !== post.x || z2 !== post.z ? [post.z - z2, x2 - post.x] : dx || dz ? [-dx, -dz] : [1, 0];
    }
    const length = Math.hypot(ux, uz);
    [ux, uz] = [ux / length, uz / length];
    const out = radius + post.radius + SKIN;
    return {
      t,
      position: { x: centre.x + ux * out, y: from.y + (to.y - from.y) * t, z: centre.z + uz * out },
      normal: { x: ux, y: 0, z: uz },
    };
  }

  sweepCapsule(from: Vec3, to: Vec3, radius: number, height: number): SweepHit[] {
    const walls = this.base.sweepCapsule(from, to, radius, height);
    const post = this.sweepPosts(from, to, radius, height);
    const wall = walls[0];
    const stay = (hit: SweepHit): SweepHit[] => [{ ...hit, position: { x: from.x, y: hit.position.y, z: from.z } }];
    if (!post || (wall && wall.t < post.t)) {
      // A wall contact must not leave the capsule inside a post.
      if (wall && this.sweepPosts(wall.position, wall.position, radius, height)) return stay(wall);
      return walls;
    }
    // Likewise, being pushed off a post must not put it into a wall or another post.
    if (
      this.base.sweepCapsule(post.position, post.position, radius, height).length ||
      this.sweepPosts(post.position, post.position, radius, height)
    ) return stay(post);
    return [post];
  }

  /** Whether the point is inside a building; props do not count. */
  solidAt(this: PropCollision<WorldCollision & { solidAt(x: number, y: number, z: number): boolean }>, x: number, y: number, z: number): boolean {
    return this.base.solidAt(x, y, z);
  }

  terrainHeight(x: number, z: number): number {
    return this.base.terrainHeight(x, z);
  }

  surfaceHeight(x: number, z: number, fromY?: number): number {
    return this.base.surfaceHeight(x, z, fromY);
  }

  steepUphill(x: number, z: number): { x: number; z: number } | null {
    return this.base.steepUphill?.(x, z) ?? null;
  }

  ceiling(x: number, z: number, minY: number, maxY: number): number | null {
    return this.base.ceiling(x, z, minY, maxY);
  }

  raycast(origin: Vec3, direction: Vec3, maxDistance: number): RayHit | null {
    return this.base.raycast(origin, direction, maxDistance);
  }

  waterAt(x: number, z: number): WaterBody | null {
    return this.base.waterAt(x, z);
  }
}
