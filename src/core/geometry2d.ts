/** Rings are flat [x0, z0, x1, z1, ...] arrays without a repeated closing point. */
export type Ring = ArrayLike<number>;

/** Even-odd test across all rings, so holes and multiple outer rings both work. */
export function pointInRings(x: number, z: number, rings: readonly Ring[]): boolean {
  let inside = false;
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = ring[i * 2]!;
      const zi = ring[i * 2 + 1]!;
      const xj = ring[j * 2]!;
      const zj = ring[j * 2 + 1]!;
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
  }
  return inside;
}

const boundsOfRings = new WeakMap<readonly Ring[], readonly [number, number, number, number]>();

/**
 * `pointInRings` with the rings' bounding box remembered per rings array, so that the many points
 * outside a shape cost four comparisons. Only for rings that are not changed afterwards.
 */
export function pointInRingsBounded(x: number, z: number, rings: readonly Ring[]): boolean {
  let box = boundsOfRings.get(rings);
  if (!box) {
    let [minX, minZ, maxX, maxZ] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const ring of rings) {
      for (let i = 0; i + 1 < ring.length; i += 2) {
        minX = Math.min(minX, ring[i]!);
        maxX = Math.max(maxX, ring[i]!);
        minZ = Math.min(minZ, ring[i + 1]!);
        maxZ = Math.max(maxZ, ring[i + 1]!);
      }
    }
    box = [minX, minZ, maxX, maxZ];
    boundsOfRings.set(rings, box);
  }
  if (x < box[0] || x > box[2] || z < box[1] || z > box[3]) return false;
  return pointInRings(x, z, rings);
}

export function closestOnSegment(
  px: number, pz: number, ax: number, az: number, bx: number, bz: number,
): { x: number; z: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  return { x: ax + dx * t, z: az + dz * t };
}

const ON_BOUNDARY = 0.02;

function distanceToRing(x: number, z: number, ring: Ring): number {
  let best = Infinity;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
    best = Math.min(best, Math.hypot(x - c.x, z - c.z));
  }
  return best;
}

/** Whether a ring shares any stretch or point of its boundary with another. */
export function ringsTouch(a: Ring, b: Ring): boolean {
  const hits = (from: Ring, to: Ring): boolean => {
    for (let i = 0; i < from.length; i += 2) if (distanceToRing(from[i]!, from[i + 1]!, to) <= ON_BOUNDARY) return true;
    return false;
  };
  return hits(a, b) || hits(b, a);
}

/**
 * Whether `ring` lies within `container`. Rings may share walls, so points on the
 * boundary are ignored and the vertices and edge midpoints off it take a vote.
 */
export function ringWithin(ring: Ring, container: Ring): boolean {
  let votes = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const samples = [
      [ring[i * 2]!, ring[i * 2 + 1]!],
      [(ring[i * 2]! + ring[j * 2]!) / 2, (ring[i * 2 + 1]! + ring[j * 2 + 1]!) / 2],
    ] as const;
    for (const [x, z] of samples) {
      if (distanceToRing(x, z, container) > ON_BOUNDARY) votes += pointInRings(x, z, [container]) ? 1 : -1;
    }
  }
  return votes > 0;
}

/** Splits even-odd rings into outer rings, each with the holes directly inside it. */
export function groupRings<T extends Ring>(rings: readonly T[]): { outer: T; holes: T[] }[] {
  const containers = rings.map((ring) => rings.filter((other) => other !== ring && ringWithin(ring, other)));
  return rings.flatMap((outer, i) => {
    const depth = containers[i]!.length;
    if (depth % 2 === 1) return [];
    return [{ outer, holes: rings.filter((_, j) => containers[j]!.length === depth + 1 && containers[j]!.includes(outer)) }];
  });
}

/** True when any two non-adjacent edges of the ring properly cross. */
export function ringSelfIntersects(ring: Ring): boolean {
  const n = ring.length / 2;
  const orient = (a: number, b: number, c: number): number =>
    Math.sign(
      (ring[b * 2]! - ring[a * 2]!) * (ring[c * 2 + 1]! - ring[a * 2 + 1]!) -
        (ring[b * 2 + 1]! - ring[a * 2 + 1]!) * (ring[c * 2]! - ring[a * 2]!),
    );
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const [a, b, c, d] = [i, (i + 1) % n, j, (j + 1) % n];
      if (orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0) return true;
    }
  }
  return false;
}
