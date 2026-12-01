/**
 * Adds solid trunks and posts to a WorldCollision without changing it. Each is an upright
 * cylinder. Raycasts ignore them on purpose, so the camera does not jump around thin posts.
 */
import type { RayHit, SweepHit, Vec3, WaterBody, WorldCollision } from "./types.ts";

export interface Post {
  x: number;
  z: number;
  radius: number;
  base: number;
  top: number;
}

const CELL = 8;
const SKIN = 1e-3;
const key = (cx: number, cz: number): number => (cx + 4096) * 8192 + (cz + 4096);

export class PropCollision<Base extends WorldCollision = WorldCollision> implements WorldCollision {
  private readonly cells = new Map<number, Post[]>();
  private widest = 0;
  readonly base: Base;

  constructor(base: Base) {
    this.base = base;
  }

  /** Replaces the solid posts. The props layer calls this once its data has loaded. */
  setPosts(posts: readonly Post[]): void {
    this.cells.clear();
    this.widest = 0;
    for (const post of posts) {
      const k = key(Math.floor(post.x / CELL), Math.floor(post.z / CELL));
      const list = this.cells.get(k);
      if (list) list.push(post);
      else this.cells.set(k, [post]);
      this.widest = Math.max(this.widest, post.radius);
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
    const reach = radius + this.widest;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    let best: { t: number; post: Post } | null = null;
    for (const post of this.near(
      Math.min(from.x, to.x) - reach, Math.min(from.z, to.z) - reach, Math.max(from.x, to.x) + reach, Math.max(from.z, to.z) + reach,
    )) {
      const contact = radius + post.radius;
      const ox = from.x - post.x;
      const oz = from.z - post.z;
      const c = ox * ox + oz * oz - contact * contact;
      let t = 0;
      if (c >= 0) {
        // Starting clear: solve for the first time the centres are `contact` apart.
        const a = dx * dx + dz * dz;
        const b = ox * dx + oz * dz;
        const discriminant = b * b - a * c;
        if (b >= 0 || a === 0 || discriminant <= 0) continue;
        t = (-b - Math.sqrt(discriminant)) / a;
        if (t > 1) continue;
      }
      const y = from.y + (to.y - from.y) * t;
      if (y >= post.top || y + height <= post.base) continue;
      if (!best || t < best.t) best = { t, post };
    }
    if (!best) return null;
    const { t, post } = best;
    const x = from.x + dx * t;
    const z = from.z + dz * t;
    let ux = x - post.x;
    let uz = z - post.z;
    // At the very centre, back out the way it came.
    if (Math.hypot(ux, uz) < 1e-6) [ux, uz] = dx || dz ? [-dx, -dz] : [1, 0];
    const length = Math.hypot(ux, uz);
    [ux, uz] = [ux / length, uz / length];
    const out = radius + post.radius + SKIN;
    return {
      t,
      position: { x: post.x + ux * out, y: from.y + (to.y - from.y) * t, z: post.z + uz * out },
      normal: { x: ux, y: 0, z: uz },
    };
  }

  sweepCapsule(from: Vec3, to: Vec3, radius: number, height: number): SweepHit[] {
    const walls = this.base.sweepCapsule(from, to, radius, height);
    const post = this.sweepPosts(from, to, radius, height);
    const wall = walls[0];
    if (!post || (wall && wall.t < post.t)) {
      // A wall contact must not leave the capsule inside a post.
      if (wall && this.sweepPosts(wall.position, wall.position, radius, height)) {
        return [{ ...wall, position: { x: from.x, y: wall.position.y, z: from.z } }];
      }
      return walls;
    }
    // Likewise, being pushed off a post must not put it into a wall.
    if (this.base.sweepCapsule(post.position, post.position, radius, height).length) {
      return [{ ...post, position: { x: from.x, y: post.position.y, z: from.z } }];
    }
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
