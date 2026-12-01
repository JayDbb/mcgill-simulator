/** FEAT-102.7: solid walls and fences leave the spawn, the checkpoints, the stairs and every mapped way reachable. */
import { beforeAll, describe, expect, it } from "vitest";
import { toLocal } from "../src/core/coords.ts";
import { DASH_CHECKPOINTS } from "../src/player/dash.ts";
import { PLAYER } from "../src/player/controller.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCampus } from "./robustness.ts";

/** Shortest walking distance in metres over a 1 m grid, by the same moves the slope test uses. */
function distances(c: FootprintCollision, world: WorldData, sx: number, sz: number) {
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

describe("routes with solid barriers", () => {
  let world: WorldData;
  let walled: FootprintCollision;
  let open: FootprintCollision;
  beforeAll(async () => {
    world = await loadRealWorld();
    const { overrides } = gameCampus(world);
    walled = new FootprintCollision(world, overrides);
    open = new FootprintCollision(world, overrides, { barriers: false });
  });

  it("lets the player out of the spawn, and on to every Campus Dash checkpoint without a long detour", () => {
    const before = distances(open, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const after = distances(walled, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    for (const point of DASH_CHECKPOINTS) {
      const { x, z } = toLocal({ lat: point.lat, lon: point.lon });
      expect(after(x, z), `${point.id} reachable`).toBeGreaterThanOrEqual(0);
      expect(after(x, z), `${point.id} detour`).toBeLessThan(before(x, z) * 1.5 + 30);
    }
  }, 120_000);

  it("keeps every cell the player could reach before reachable, except pockets the barriers shut off", () => {
    const before = distances(open, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const after = distances(walled, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const { minX, minZ, maxX, maxZ } = world.bounds;
    let reachable = 0;
    let lost = 0;
    for (let x = minX; x <= maxX; x += 1) {
      for (let z = minZ; z <= maxZ; z += 1) {
        if (before(x, z) < 0) continue;
        reachable++;
        if (after(x, z) < 0) lost++;
      }
    }
    // Fenced-off yards and the like; a large loss would mean a wall across a main route.
    expect(lost / reachable).toBeLessThan(0.02);
  }, 120_000);

  it("starts the player in the open, with room to walk in some direction", () => {
    const feet = { x: PLAY_SPAWN.x, y: walled.terrainHeight(PLAY_SPAWN.x, PLAY_SPAWN.z), z: PLAY_SPAWN.z };
    expect(walled.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height)).toEqual([]);
  });
});
