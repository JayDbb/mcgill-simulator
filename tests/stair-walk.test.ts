/** FEAT-102.7: the player walks on the stair treads that are drawn, not through them. */
import { beforeAll, describe, expect, it } from "vitest";
import { MAJOR_STAIRS } from "../src/render/landmarks/stairs.ts";
import { buildDetails } from "../src/render/layers/ground/build.ts";
import { MeshBuilder } from "../src/render/layers/ground/mesh.ts";
import { drawnTops } from "./drawn-tops.ts";
import { stairs, treadsOf } from "../src/render/layers/ground/stairs.ts";
import { ribbonOf } from "../src/render/layers/ground/ways.ts";
import { createPlayer, PLAYER, stepPlayer, type PlayerState } from "../src/player/controller.ts";
import { FootprintCollision, FLOOR_REACH, MAX_WALKABLE_SLOPE } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { flatWorld, loadRealWorld } from "./helpers.ts";
import { clearRuns, gameCampus, solidProbe } from "./robustness.ts";

/** Walks toward each point in turn; `each` sees every step. Returns whether the last was reached. */
function walk(
  points: readonly (readonly [number, number])[], sprint: boolean, collision: FootprintCollision,
  world: WorldData, each: (player: PlayerState) => void,
): boolean {
  let player = createPlayer(collision, points[0]![0], points[0]![1]);
  let next = 1;
  for (let i = 0; i < 3000 && next < points.length; i++) {
    const dx = points[next]![0] - player.position.x;
    const dz = points[next]![1] - player.position.z;
    if (Math.hypot(dx, dz) < 0.3) {
      next++;
      continue;
    }
    player = stepPlayer(player, { forward: 1, right: 0, sprint, jump: false, cameraYaw: Math.atan2(dx, -dz) },
      collision, world.bounds, 1 / 60);
    each(player);
  }
  return next === points.length;
}

describe("walking on drawn treads", () => {
  // A flight across a slope that also falls to one side, so the treads are tilted across.
  const world = flatWorld([], (x, z) => x * 0.4 + z * 0.1);
  const ribbon = ribbonOf({ id: "way/1", kind: "steps", points: Float32Array.of(-10, 1, 10, 1) }, {});
  const mesh = new MeshBuilder();
  stairs(mesh, world.terrain, ribbon);
  const treads = treadsOf(world.terrain, ribbon);
  const collision = new FootprintCollision(world, { replaced: new Set(), solids: [], treads });
  const drawn = drawnTops(mesh);

  it("keeps the feet on top of the mesh both ways", () => {
    for (const points of [[[-9.5, 1.4], [9.5, 1.4]], [[9.5, 0.2], [-9.5, 0.2]]] as const) {
      for (const sprint of [false, true]) {
        let checked = 0;
        expect(walk(points, sprint, collision, world, ({ position, mode }) => {
          const top = drawn(position.x, position.z);
          if (top === -Infinity) return;
          checked++;
          expect(mode).toBe("ground");
          expect(position.y).toBeCloseTo(top, 3);
        })).toBe(true);
        expect(checked).toBeGreaterThan(100);
      }
    }
  });

  it("is the bare ground beside the flight and picks up no tread out of reach", () => {
    const [x, z] = [0.1, 1];
    const ground = collision.terrainHeight(x, z);
    expect(collision.surfaceHeight(x, z, ground)).toBeGreaterThan(ground);
    expect(collision.surfaceHeight(x, z, ground - FLOOR_REACH - 0.5)).toBe(ground);
    expect(collision.surfaceHeight(x, z + ribbon.halfWidth + 0.05)).toBe(collision.terrainHeight(x, z + ribbon.halfWidth + 0.05));
  });

  it("lets the player leave by either side", () => {
    for (const side of [-1, 1]) {
      let player = createPlayer(collision, 0, 1);
      for (let i = 0; i < 90; i++) {
        player = stepPlayer(player, { forward: 1, right: 0, sprint: false, jump: false, cameraYaw: side > 0 ? Math.PI : 0 },
          collision, world.bounds, 1 / 60);
      }
      expect((player.position.z - 1) * side).toBeGreaterThan(ribbon.halfWidth + 1);
      expect(player.position.y).toBeCloseTo(collision.terrainHeight(player.position.x, player.position.z), 6);
    }
  });

  it("leaves the 45 degree limit to the terrain", () => {
    const cliff = flatWorld([], (x) => Math.max(0, x) * (MAX_WALKABLE_SLOPE + 0.5));
    const flight = treadsOf(cliff.terrain, ribbonOf({ id: "way/2", kind: "steps", points: Float32Array.of(-8, 0, 8, 0) }, {}));
    // The ways list is empty, so only treads are there to make an exception; they must not.
    const blocked = new FootprintCollision(cliff, { replaced: new Set(), solids: [], treads: flight });
    expect(blocked.steepUphill(4, 0)).not.toBeNull();
    let player = createPlayer(blocked, -3, 0, Math.PI / 2);
    for (let i = 0; i < 300; i++) {
      player = stepPlayer(player, { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: Math.PI / 2 },
        blocked, cliff.bounds, 1 / 60);
    }
    expect(player.position.x).toBeLessThan(5.1);
  });
});

describe("the campus stairs", () => {
  let world: WorldData;
  let drawnWorld: WorldData;
  let collision: FootprintCollision;
  let drawn: (x: number, z: number) => number;
  beforeAll(async () => {
    world = await loadRealWorld();
    const campus = gameCampus(world);
    drawnWorld = campus.drawn;
    collision = new FootprintCollision(world, campus.overrides);
    const details = buildDetails(world);
    // The collision list and the drawn mesh cover the same treads.
    expect(campus.overrides.treads!.length).toBe(details.counts.treads);
    drawn = drawnTops(details.stairs);
  }, 120_000);

  it("walks every mapped flight on the treads, not inside them", () => {
    const probe = solidProbe(drawnWorld);
    const major = new Set<string>(MAJOR_STAIRS);
    const unfinished: string[] = [];
    const sunkMajor: string[] = [];
    let onTreads = 0;
    let sunk = 0;
    let airborne = 0;
    let steps = 0;
    for (const way of drawnWorld.ways) {
      if (way.kind !== "steps") continue;
      for (const run of clearRuns(way, drawnWorld, probe)) {
        for (const points of [run, [...run].reverse()]) {
          for (const sprint of [false, true]) {
            const done = walk(points, sprint, collision, drawnWorld, ({ position, mode }) => {
              steps++;
              if (mode === "air") {
                airborne++;
                return;
              }
              const top = drawn(position.x, position.z);
              if (top === -Infinity) return;
              onTreads++;
              if (top - position.y <= 0.02) return;
              sunk++;
              if (major.has(way.id)) sunkMajor.push(`${way.id} ${(top - position.y).toFixed(2)} m`);
            });
            if (!done) unfinished.push(way.id);
          }
        }
      }
    }
    console.log(`stairs: ${onTreads} grounded steps over treads, ${sunk} below the drawn top, ${airborne} of ${steps} airborne`);
    expect(unfinished).toEqual([]);
    expect(sunkMajor).toEqual([]);
    expect(onTreads).toBeGreaterThan(20_000);
    // A few treads start more than a step above the ground before them (see docs/architecture.md).
    expect(sunk / onTreads).toBeLessThan(0.001);
    // Steep treads drop more than the ground snap on the way down, which is a short fall.
    expect(airborne / steps).toBeLessThan(0.01);
    expect(PLAYER.groundSnap).toBeLessThan(FLOOR_REACH);
  }, 120_000);
});
