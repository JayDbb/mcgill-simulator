/** FEAT-102.7: solid walls and fences leave the spawn, the checkpoints, the stairs and every mapped way reachable. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { solidPosts } from "../src/render/props/scene.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import { SLED_SPOTS } from "../src/activities/spots.ts";
import { toLocal } from "../src/core/coords.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { DASH_CHECKPOINTS } from "../src/player/dash.ts";
import { RACK_STATIONS, rackPosts } from "../src/player/bikeRacks.ts";
import { createPlayer, PLAYER, stepPlayer, teleportPlayer } from "../src/player/controller.ts";
import { GATE_ARCS } from "../src/render/landmarks/gates.ts";
import { MAJOR_STAIRS } from "../src/render/landmarks/stairs.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { buildPlaces } from "../src/ui/wayfinding/places.ts";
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
    // Barriers off on purpose: the baseline that each detour is measured against.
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

  /** The nearest cell within 3 m of a place that the player could reach with no barriers, or null. */
  const cellNear = (reach: (x: number, z: number) => number, x: number, z: number): [number, number] | null => {
    let best: [number, number] | null = null;
    let bestDistance = Infinity;
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        const cx = Math.round(x) + dx;
        const cz = Math.round(z) + dz;
        const d = Math.hypot(cx - x, cz - z);
        if (d <= 3 && d < bestDistance && reach(cx, cz) >= 0) [best, bestDistance] = [[cx, cz], d];
      }
    }
    return best;
  };

  it("keeps every Campus Dash checkpoint reachable on foot from the spawn, the Lower Field and each other", () => {
    const points = DASH_CHECKPOINTS.map((c) => ({ id: c.id, ...toLocal({ lat: c.lat, lon: c.lon }) }));
    const starts = [{ id: "spawn", ...PLAY_SPAWN }, { id: "lower field", x: 0, z: 0 }, ...points];
    for (const start of starts) {
      const after = distances(walled, world, start.x, start.z);
      const before = distances(open, world, start.x, start.z);
      for (const point of points) {
        if (point.id === start.id) continue;
        const cell = cellNear(before, point.x, point.z);
        expect(cell, `${point.id} is reachable with no barriers`).not.toBeNull();
        const [x, z] = cell!;
        expect(after(x, z), `${point.id} from ${start.id}`).toBeGreaterThanOrEqual(0);
        // The one long detour is the Lower Field fence (docs/architecture.md): well under this.
        expect(after(x, z) - before(x, z), `${point.id} from ${start.id}: detour`).toBeLessThan(150);
      }
    }
  }, 240_000);

  it("keeps the Roddick Gates drive, the major stairs, the sled starts and the bike racks reachable from the spawn", () => {
    const after = distances(walled, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const before = distances(open, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const places: [string, number, number][] = [
      ["Roddick Gates drive", 48.5, -7],
      ["Roddick Gates colonnade", GATE_ARCS[0]![3]![0], GATE_ARCS[0]![3]![1]],
      ...SLED_SPOTS.map((spot): [string, number, number] => [`sled start ${spot.id}`, spot.x, spot.z]),
      ...RACK_STATIONS.map((rack): [string, number, number] => [`bike rack ${rack.id}`, rack.x, rack.z]),
    ];
    for (const way of world.ways) {
      if (!(MAJOR_STAIRS as readonly string[]).includes(way.id)) continue;
      const p = way.points;
      places.push([`${way.id} foot`, p[0]!, p[1]!], [`${way.id} head`, p[p.length - 2]!, p[p.length - 1]!]);
    }
    expect(places.length).toBeGreaterThan(10);
    const longer: string[] = [];
    for (const [name, x, z] of places) {
      const cell = cellNear(before, x, z);
      expect(cell, `${name} is reachable with no barriers`).not.toBeNull();
      const [cx, cz] = cell!;
      expect(after(cx, cz), name).toBeGreaterThanOrEqual(0);
      if (after(cx, cz) - before(cx, cz) > 50) longer.push(`${name} +${(after(cx, cz) - before(cx, cz)).toFixed(0)} m`);
      expect(after(cx, cz) - before(cx, cz), `${name}: detour`).toBeLessThan(150);
    }
    // Those over 50 m all go round the end of the Lower Field fence; see docs/architecture.md.
    expect(longer.length).toBeLessThan(places.length / 2);
  }, 120_000);

  it("keeps every named building and area where the wayfinding can point reachable, within the fence detour", () => {
    const after = distances(walled, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const before = distances(open, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const lost: string[] = [];
    for (const place of buildPlaces(world)) {
      let reachedBefore = Infinity;
      let reachedAfter = Infinity;
      // Any cell within 3 m of an outline point: the walk ends at the footprint, not inside it.
      for (const ring of place.rings) {
        for (let i = 0; i < ring.length; i += 2) {
          for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]] as const) {
            const x = Math.round(ring[i]! + dx);
            const z = Math.round(ring[i + 1]! + dz);
            if (x < world.bounds.minX || x > world.bounds.maxX || z < world.bounds.minZ || z > world.bounds.maxZ) continue;
            if (before(x, z) >= 0) reachedBefore = Math.min(reachedBefore, before(x, z));
            if (after(x, z) >= 0) reachedAfter = Math.min(reachedAfter, after(x, z));
          }
        }
      }
      if (reachedBefore < Infinity && (reachedAfter === Infinity || reachedAfter - reachedBefore > 150)) lost.push(place.name);
    }
    expect(lost).toEqual([]);
  }, 120_000);

  it("lets the standard smoke route, holding forward from the Lower Field fence's west end, reach the Arts Building", () => {
    const arts = toLocal({ lat: 45.505233, lon: -73.577635 });
    // tools/smoke.ts places the player here: from the spawn itself the fence stops a straight walk. The game's trees
    // and posts are solid too, as the browser has them: one stands at (19.9, 19.9), so (20, 20) cannot be placed.
    const start = { x: 16, z: 16 };
    const withProps = new PropCollision(walled);
    withProps.setPosts(solidPosts(JSON.parse(readFileSync("public/data/props.json", "utf8")), withProps));
    withProps.addFixedPosts(rackPosts(withProps));
    const first = createPlayer(withProps, 0, 0);
    expect(teleportPlayer(first, 20, 20, withProps, world.bounds), "20,20 is under a tree").toBe(first);
    const yaw = Math.atan2(arts.x - start.x, -(arts.z - start.z));
    let state = teleportPlayer(first, start.x, start.z, withProps, world.bounds);
    expect(state, "can be placed").not.toBe(first);
    for (let i = 0; i < 60 * 80; i++) {
      state = stepPlayer(state, { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: yaw }, withProps, world.bounds, FIXED_DT);
    }
    expect(Math.hypot(state.position.x, state.position.z), "walked").toBeGreaterThan(150);
    expect(Math.hypot(arts.x - state.position.x, arts.z - state.position.z), "from the Arts Building").toBeLessThan(60);

    // The mapped fence in front of the Arts Building stops that walk short of the wall, so tools/smoke.ts walks the
    // last stretch from (-150, -150), which is inside the fence and ends against the building.
    const inside = teleportPlayer(first, -150, -150, withProps, world.bounds);
    expect(inside, "can be placed inside the fence").not.toBe(first);
    const insideYaw = Math.atan2(arts.x + 150, -(arts.z + 150));
    let wall = inside;
    for (let i = 0; i < 60 * 40; i++) {
      wall = stepPlayer(wall, { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: insideYaw }, withProps, world.bounds, FIXED_DT);
    }
    expect(Math.hypot(arts.x - wall.position.x, arts.z - wall.position.z), "pressed against the Arts Building").toBeLessThan(20);
  }, 60_000);

  it("places a player on the open step beside the James review camera, though not at its inside-the-wall ground", () => {
    // tools/smoke.ts stands at (-127, -227): the review camera's ground, (-128, -227), is inside mapped retaining walls.
    const player = createPlayer(walled, 0, 0);
    expect(teleportPlayer(player, -127, -227, walled, world.bounds)).not.toBe(player);
    expect(teleportPlayer(player, -128, -227, open, world.bounds)).not.toBe(player);
    expect(teleportPlayer(player, -128, -227, walled, world.bounds)).toBe(player);
    // The Leacock survey spot (-215.8, -31.5) lies on a retaining wall; smoke stands 1 m east of it.
    expect(teleportPlayer(player, -214.8, -31.5, walled, world.bounds)).not.toBe(player);
    expect(teleportPlayer(player, -215.8, -31.5, open, world.bounds)).not.toBe(player);
    expect(teleportPlayer(player, -215.8, -31.5, walled, world.bounds)).toBe(player);
  });

  it("starts the player in the open, with room to walk in some direction", () => {
    const feet = { x: PLAY_SPAWN.x, y: walled.terrainHeight(PLAY_SPAWN.x, PLAY_SPAWN.z), z: PLAY_SPAWN.z };
    expect(walled.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height)).toEqual([]);
  });
});
