import { PLAYER } from "../src/player/controller.ts";
import type { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";

/** Shortest walking distance in metres over a 1 m grid, by the same moves the slope test uses. */
export function distances(c: FootprintCollision, world: WorldData, sx: number, sz: number) {
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const cols = Math.floor(maxX - minX) + 1;
  const rows = Math.floor(maxZ - minZ) + 1;
  const d = new Float32Array(cols * rows).fill(-1);
  const index = (x: number, z: number): number => Math.round(z - minZ) * cols + Math.round(x - minX);
  const queue: [number, number][] = [[Math.round(sx), Math.round(sz)]];
  d[index(queue[0]![0], queue[0]![1])] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, z] = queue[head]!;
    const here = d[index(x, z)]!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < minX || nz < minZ || nx > maxX || nz > maxZ || d[index(nx, nz)]! >= 0) continue;
      const from = { x, y: c.terrainHeight(x, z), z };
      const to = { x: nx, y: c.terrainHeight(nx, nz), z: nz };
      if (c.sweepCapsule(from, to, PLAYER.radius, PLAYER.height).length) continue;
      const up = c.steepUphill(nx, nz);
      if (up && dx * up.x + dz * up.z > 0 && to.y > from.y) continue;
      d[index(nx, nz)] = here + Math.hypot(dx, dz);
      queue.push([nx, nz]);
    }
  }
  return (x: number, z: number): number => d[index(x, z)]!;
}
