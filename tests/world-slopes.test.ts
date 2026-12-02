/** TEST-504.4 and FEAT-103.8: the uphill limit, and that it neither closes walkways nor makes traps. */
import { beforeAll, describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, teleportPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { FootprintCollision, MAX_WALKABLE_SLOPE } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { flatWorld, loadRealWorld } from "./helpers.ts";
import { gameCampus, clearRuns, follow, solidProbe, type SolidProbe } from "./robustness.ts";

const go = (cameraYaw: number, extra: Partial<MoveIntent> = {}): MoveIntent =>
  ({ forward: 1, right: 0, sprint: false, jump: false, cameraYaw, ...extra });
const EAST = Math.PI / 2;

function run(world: WorldData, state: PlayerState, intent: (i: number) => MoveIntent, steps: number, abilities = {}): PlayerState {
  const collision = new FootprintCollision(world);
  for (let i = 0; i < steps; i++) state = stepPlayer(state, intent(i), collision, world.bounds, FIXED_DT, abilities);
  return state;
}

/** Flat ground, then a face of the given gradient rising eastward from x = 10. */
const face = (gradient: number): WorldData => flatWorld([], (x) => Math.max(0, Math.min(20, x - 10)) * gradient);
const at = (world: WorldData, x: number, z = 0): PlayerState => createPlayer(new FootprintCollision(world), x, z);

describe("uphill limit on a synthetic face", () => {
  it("lets a slope just under the limit be walked up", () => {
    const world = face(MAX_WALKABLE_SLOPE - 0.05);
    expect(run(world, at(world, 5), () => go(EAST), 600).position.x).toBeGreaterThan(25);
  });

  it("stops walking and sprinting up a steeper face", () => {
    const world = face(2);
    for (const sprint of [false, true]) {
      const end = run(world, at(world, 5), () => go(EAST, { sprint }), 600);
      expect(end.position.x).toBeLessThanOrEqual(10);
      expect(end.mode).toBe("ground");
    }
  });

  it("cannot be ratcheted up by jumping or double jumping", () => {
    const world = face(2);
    for (const every of [1, 12, 25, 40]) {
      const end = run(world, at(world, 5), (i) => go(EAST, { sprint: true, jump: i % every === 0 }), 1200, { doubleJump: true });
      expect(end.position.y, `jump every ${every}`).toBeLessThan(2);
    }
  });

  it("slides along the face when pushing into it at an angle", () => {
    const world = face(2);
    const end = run(world, at(world, 9), () => go(EAST + 0.8), 300);
    expect(end.position.z).toBeGreaterThan(8);
    expect(end.position.x).toBeLessThanOrEqual(10);
  });

  it("does not let a player walk or jump down a face they could not walk back up", () => {
    const world = face(3);
    for (const jump of [false, true]) {
      const end = run(world, at(world, 32), (i) => go(-EAST, { sprint: true, jump: jump && i % 30 === 0 }), 600);
      expect(end.position.x).toBeGreaterThanOrEqual(30);
    }
  });

  it("lets a player who is already on a face get down but not up", () => {
    const world = face(3);
    const end = run(world, at(world, 14), () => go(-EAST), 600);
    expect(end.position.x).toBeLessThan(0);
    expect(end.position.y).toBeCloseTo(0, 3);
    expect(run(world, at(world, 14), () => go(EAST), 600).position.x).toBeCloseTo(14, 1);
  });

  it("keeps a mapped way walkable however steep the model draws it", () => {
    const world = face(2);
    world.ways = [{ id: "stairs", kind: "steps", points: Float32Array.of(0, 0, 40, 0) }];
    expect(run(world, at(world, 5), () => go(EAST), 900).position.x).toBeGreaterThan(30);
    expect(run(world, at(world, 5, 8), () => go(EAST), 900).position.x).toBeLessThanOrEqual(10);
  });
});

describe("uphill limit on the real pack", () => {
  let world: WorldData;
  let collision: FootprintCollision;
  let probe: SolidProbe;
  let barriers: ReadonlySet<string>;
  beforeAll(async () => {
    const pack = await loadRealWorld();
    // Landmarks stand in for their footprints, as in the game.
    const campus = gameCampus(pack);
    world = campus.drawn;
    collision = new FootprintCollision(pack, campus.overrides);
    probe = solidProbe(world);
    barriers = campus.barriers;
  });

  it("walks and sprints every mapped path, stair and road in both directions", () => {
    const failures: string[] = [];
    const walked = { road: 0, path: 0, steps: 0 };
    const ids = { road: new Set<string>(), path: new Set<string>(), steps: new Set<string>() };
    for (const way of world.ways) {
      for (const points of clearRuns(way, world, probe)) {
        walked[way.kind] += points.length * 0.5;
        ids[way.kind].add(way.id);
        for (const direction of [points, [...points].reverse()]) {
          for (const sprint of way.kind === "road" ? [true] : [false, true]) {
            const why = follow(direction, sprint, collision, world, probe);
            if (why) failures.push(`${way.kind} ${way.id}: ${why}`);
          }
        }
      }
    }
    console.log(`ways followed: ${Object.entries(walked).map(([kind, m]) => `${kind} ${ids[kind as keyof typeof ids].size} ways ~${m.toFixed(0)} m`).join(", ")}`);
    expect(failures.slice(0, 15), `${failures.length} failures`).toEqual([]);
    expect(ids.steps.size).toBeGreaterThan(30);
  }, 120_000);

  /**
   * One-metre flood fill over the campus. Without a limit every move is reversible, so any
   * cell that can be reached from the spawn but cannot get back is a trap the limit made.
   */
  it("makes no area that can be walked into from the spawn but not out of", () => {
    const { minX, minZ, maxX, maxZ } = world.bounds;
    const cols = Math.floor(maxX - minX) + 1;
    const rows = Math.floor(maxZ - minZ) + 1;
    const free = new Uint8Array(cols * rows);
    const height = new Float64Array(cols * rows);
    const up: ({ x: number; z: number } | null)[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const x = minX + c;
        const z = minZ + r;
        const feet = { x, y: (height[i] = collision.terrainHeight(x, z)), z };
        free[i] = collision.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height).length === 0 && !probe.inside(x, z) ? 1 : 0;
        up[i] = collision.steepUphill(x, z);
      }
    }
    const moves = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
    // The same rule as limitSlope, one grid move at a time.
    const allowed = (from: number, to: number, dc: number, dr: number): boolean => {
      const steep = up[to];
      if (!steep) return true;
      return !!up[from] && (dc * steep.x + dr * steep.z <= 1e-9 || height[to]! <= height[from]!);
    };
    const flood = (backwards: boolean, can = allowed): Uint8Array => {
      const seen = new Uint8Array(cols * rows);
      const start = Math.round(-minZ) * cols + Math.round(-minX);
      const queue = [start];
      seen[start] = 1;
      for (let head = 0; head < queue.length; head++) {
        const here = queue[head]!;
        for (const [dc, dr] of moves) {
          const c = (here % cols) + dc;
          const r = Math.floor(here / cols) + dr;
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const next = r * cols + c;
          if (seen[next] || !free[next]) continue;
          if (backwards ? !can(next, here, -dc, -dr) : !can(here, next, dc, dr)) continue;
          seen[next] = 1;
          queue.push(next);
        }
      }
      return seen;
    };
    const forward = flood(false);
    const back = flood(true);
    const traps: string[] = [];
    let reached = 0;
    for (let i = 0; i < forward.length; i++) {
      if (!forward[i]) continue;
      reached++;
      if (!back[i]) traps.push(`${(minX + (i % cols)).toFixed(0)},${(minZ + Math.floor(i / cols)).toFixed(0)}`);
    }
    console.log(`flood: ${reached} cells reachable from the spawn, ${traps.length} without a way back`);
    // Every spot on a mapped way that was connected to the spawn without the limit still is.
    const unlimited = flood(false, () => true);
    const cutOff: string[] = [];
    let onWays = 0;
    for (const way of world.ways) {
      for (const [x, z] of clearRuns(way, world, probe).flat()) {
        const i = Math.round(z - minZ) * cols + Math.round(x - minX);
        if (!unlimited[i]) continue;
        onWays++;
        if (!forward[i]) cutOff.push(`${way.id} ${x.toFixed(0)},${z.toFixed(0)}`);
      }
    }
    console.log(`flood: ${unlimited.reduce((a, b) => a + b, 0)} cells without the limit; ${cutOff.length} of ${onWays} mapped-way samples cut off`);
    expect(cutOff.slice(0, 15), `${cutOff.length} samples`).toEqual([]);
    expect(reached).toBeGreaterThan(500_000);
    expect(traps.slice(0, 15), `${traps.length} trap cells`).toEqual([]);
  }, 120_000);

  it("refuses to teleport into pockets and pits that have no way out on foot", () => {
    const spawn = createPlayer(collision, 0, 0);
    // A pit bottom, a plateau ringed by faces, and a yard closed in by footprints.
    for (const [x, z] of [[-38, 14], [-578, -556], [-266.38, 229.2]] as const) {
      expect(teleportPlayer(spawn, x, z, collision, world.bounds), `${x},${z}`).toBe(spawn);
    }
    expect(teleportPlayer(spawn, 5, 5, collision, world.bounds)).not.toBe(spawn);
  });

  it("refuses to teleport into any footprint, however tall the building", () => {
    const spawn = createPlayer(collision, 0, 0);
    const accepted = new Set<string>();
    const { bounds } = world;
    for (let x = bounds.minX + 1.5; x < bounds.maxX; x += 3) {
      for (let z = bounds.minZ + 1.5; z < bounds.maxZ; z += 3) {
        const building = probe.inside(x, z);
        // A kerb lower than a step is stood on, not entered; a thin fence or net lets a start inside it walk out.
        if (building && building.height > PLAYER.stepHeight && !barriers.has(building.id) &&
          teleportPlayer(spawn, x, z, collision, bounds) !== spawn) accepted.add(`${building.id} ${building.height} m`);
      }
    }
    expect([...accepted].slice(0, 10), `${accepted.size} buildings entered`).toEqual([]);
  }, 60_000);

  it("refuses to teleport onto any too-steep ground, so play never starts on a face", () => {
    const { minX, minZ, cellSize, cols, rows } = world.terrain;
    const spawn = createPlayer(collision, 0, 0);
    const accepted: string[] = [];
    let tried = 0;
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        for (const third of [1 / 3, 2 / 3]) {
          const x = minX + (c + third) * cellSize;
          const z = minZ + (r + third) * cellSize;
          if (!collision.steepUphill(x, z)) continue;
          tried++;
          if (teleportPlayer(spawn, x, z, collision, world.bounds) !== spawn) accepted.push(`${x.toFixed(1)},${z.toFixed(1)}`);
        }
      }
    }
    console.log(`steep triangles off mapped ways: ${tried}, teleports accepted: ${accepted.length}`);
    expect(accepted).toEqual([]);
    expect(tried).toBeGreaterThan(500);
  });
});
