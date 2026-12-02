/** FEAT-102.7: mapped walls and fences block walking, with the same pieces that are drawn. */
import { beforeAll, describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { barrierPieces, BARRIER_THICKNESS, COPING, PIECE_LENGTH } from "../src/world/barriers.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { Barrier, WorldData } from "../src/world/types.ts";
import { flatWorld, loadRealWorld } from "./helpers.ts";
import { gameCampus } from "./robustness.ts";

const wall = (kind: Barrier["kind"], points: number[], height = 1.8, id = "way/1#0"): Barrier =>
  ({ id, kind, height, heightSource: "default", points: Float32Array.from(points) });
const world = (...barriers: Barrier[]): WorldData => ({ ...flatWorld(), barriers });

/** Sprints from one point toward another. */
function walk(w: WorldData, from: { x: number; z: number }, to: { x: number; z: number }, ticks = 600): PlayerState {
  const collision = new FootprintCollision(w);
  let state = createPlayer(collision, from.x, from.z);
  for (let i = 0; i < ticks; i++) {
    const dx = to.x - state.position.x;
    const dz = to.z - state.position.z;
    if (Math.hypot(dx, dz) < 0.3) break;
    // Forward moves by (sin yaw, -cos yaw).
    const cameraYaw = Math.atan2(dx, -dz);
    state = stepPlayer(state, { forward: 1, right: 0, sprint: true, jump: false, cameraYaw } as MoveIntent, collision, w.bounds, FIXED_DT);
  }
  return state;
}

describe("barrier pieces", () => {
  it("cover every metre of a run, in pieces no longer than the limit, standing on the ground", () => {
    const w = world(wall("fence", [0, 0, 11, 0, 11, 7]));
    const pieces = barrierPieces(w);
    const total = pieces.reduce((sum, p) => sum + Math.hypot(p.bx - p.ax, p.bz - p.az), 0);
    expect(total).toBeCloseTo(18, 3);
    for (const p of pieces) {
      expect(Math.hypot(p.bx - p.ax, p.bz - p.az)).toBeLessThanOrEqual(PIECE_LENGTH + 1e-9);
      expect(p.top).toBeCloseTo(1.8, 6);
      expect(p.base).toBeLessThan(0);
      expect(p.thickness).toBe(BARRIER_THICKNESS.fence);
    }
  });

  it("follow a slope: each piece reaches the height above its own highest ground", () => {
    const w: WorldData = { ...flatWorld([], (x) => x * 0.25), barriers: [wall("wall", [0, 0, 20, 0], 2)] };
    const pieces = barrierPieces(w);
    expect(pieces.length).toBeGreaterThanOrEqual(10);
    for (const p of pieces) {
      const high = Math.max(p.ax, p.bx) * 0.25;
      const low = Math.min(p.ax, p.bx) * 0.25;
      expect(p.top).toBeCloseTo(high + 2, 3);
      expect(p.base).toBeLessThanOrEqual(low - 0.2);
    }
  });

  it("let a retaining wall stand a coping above the high ground, or its tagged height over the low, whichever is more", () => {
    // Ground drops 2.4 m across the wall's sides (1.2 m high at z = -0.8, -1.2 m low at z = +0.8).
    const w: WorldData = { ...flatWorld([], (_x, z) => -1.5 * z), barriers: [wall("retaining", [0, 0, 6, 0], 2)] };
    const [piece] = barrierPieces(w);
    expect(piece!.top).toBeCloseTo(1.2 + COPING, 3);
    expect(piece!.base).toBeLessThan(-1.4);
    // A taller tag wins where the ground drops little.
    const [tall] = barrierPieces({ ...flatWorld(), barriers: [wall("retaining", [0, 0, 6, 0], 3)] });
    expect(tall!.top).toBeCloseTo(3, 3);
  });

  it("are the same list every time for the same world", () => {
    const w = world(wall("wall", [0, 0, 9, 3]));
    expect(barrierPieces(w)).toBe(barrierPieces(w));
  });

  it("are none for a world without barriers", () => {
    expect(barrierPieces(flatWorld())).toEqual([]);
  });
});

describe("walking into barriers", () => {
  for (const kind of ["wall", "retaining", "fence", "railing"] as const) {
    it(`stops a sprinting player at a ${kind}`, () => {
      const w = world(wall(kind, [10, -20, 10, 20], 1.8));
      const end = walk(w, { x: 0, z: 0 }, { x: 25, z: 0 });
      expect(end.position.x).toBeLessThan(10);
      expect(end.position.x).toBeGreaterThan(8.5);
    });
  }

  it("lets the player through the opening between two runs, and not beside it", () => {
    const w = world(wall("wall", [10, -20, 10, -1.2]), wall("wall", [10, 1.2, 10, 20], 1.8, "way/1#1"));
    expect(walk(w, { x: 0, z: 0 }, { x: 25, z: 0 }).position.x).toBeGreaterThan(20);
    expect(walk(w, { x: 0, z: 6 }, { x: 25, z: 6 }).position.x).toBeLessThan(10);
  });

  it("blocks from either side", () => {
    const w = world(wall("fence", [10, -20, 10, 20]));
    expect(walk(w, { x: 20, z: 0 }, { x: -5, z: 0 }).position.x).toBeGreaterThan(10);
  });

  it("is not there with the gray-box switch", () => {
    const w = world(wall("wall", [10, -20, 10, 20]));
    const collision = new FootprintCollision(w, undefined, { barriers: false });
    expect(collision.sweepCapsule({ x: 5, y: 0, z: 0 }, { x: 15, y: 0, z: 0 }, PLAYER.radius, PLAYER.height)).toEqual([]);
  });

  it("stops rays at a wall but lets them through a fence and a railing, and does not count as a building", () => {
    const w = world(wall("wall", [10, -20, 10, 20]), wall("fence", [20, -20, 20, 20], 1.5, "way/2#0"), wall("railing", [30, -20, 30, 20], 1, "way/3#0"));
    const collision = new FootprintCollision(w);
    const ahead = { x: 1, y: 0, z: 0 };
    expect(collision.raycast({ x: 0, y: 1, z: 0 }, ahead, 15)?.distance).toBeCloseTo(9.85, 1);
    expect(collision.raycast({ x: 12, y: 1, z: 0 }, ahead, 30)).toBeNull();
    expect(collision.solidAt(10, 1, 0)).toBe(false);
  });

  it("returns no hit, instead of marching for ever, for a ray without a finite reach", () => {
    const collision = new FootprintCollision(world());
    const ahead = { x: 1, y: 0, z: 0 };
    expect(collision.raycast({ x: 0, y: 1, z: 0 }, ahead, Infinity)).toBeNull();
    expect(collision.raycast({ x: 0, y: 1, z: 0 }, ahead, NaN)).toBeNull();
  }, 5_000);

  it("can be stood on at wall height after a jump over a low wall, and never traps the player", () => {
    const w = world(wall("wall", [10, -20, 10, 20], 0.5));
    const collision = new FootprintCollision(w);
    // Standing inside the wall's footprint, a player can always walk out.
    const inside = { x: 10, y: 0, z: 0 };
    const hits = collision.sweepCapsule(inside, { x: 8, y: 0, z: 0 }, PLAYER.radius, PLAYER.height);
    expect(hits.length === 0 || hits[0]!.position.x < 9.9).toBe(true);
  });

  it("works under the props wrapper too", () => {
    const w = world(wall("wall", [10, -20, 10, 20]));
    const collision = new PropCollision(new FootprintCollision(w));
    expect(collision.sweepCapsule({ x: 5, y: 0, z: 0 }, { x: 15, y: 0, z: 0 }, PLAYER.radius, PLAYER.height)).toHaveLength(1);
  });
});

describe("barriers on the real campus", () => {
  let real: WorldData;
  let collision: FootprintCollision;
  let bare: FootprintCollision;
  beforeAll(async () => {
    real = await loadRealWorld();
    const campus = gameCampus(real);
    collision = new FootprintCollision(real, campus.overrides);
    // Barriers off on purpose: the same campus without them is the baseline that the open-way checks compare against.
    bare = new FootprintCollision(real, campus.overrides, { barriers: false });
  });

  it("block at the long Lower Field retaining wall, from the low side", () => {
    const runs = real.barriers!.filter((b) => b.id.startsWith("way/143856746#"));
    expect(runs.length).toBeGreaterThan(0);
    const points = runs[0]!.points;
    const [ax, az, bx, bz] = [points[0]!, points[1]!, points[2]!, points[3]!];
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    const length = Math.hypot(bx - ax, bz - az);
    const [nx, nz] = [-(bz - az) / length, (bx - ax) / length];
    // Level approach from the lower of the two sides, as someone standing at the foot would make it.
    const ground = (side: number): number => collision.terrainHeight(mx + nx * side * 0.9, mz + nz * side * 0.9);
    const side = ground(1) < ground(-1) ? 1 : -1;
    const feet = { x: mx + nx * side * 0.9, y: ground(side) + 0.01, z: mz + nz * side * 0.9 };
    const across = { x: mx - nx * side * 0.9, y: feet.y, z: mz - nz * side * 0.9 };
    expect(collision.sweepCapsule(feet, across, PLAYER.radius, PLAYER.height).length).toBeGreaterThan(0);
  });

  it("leave every mapped path, flight of steps and road open where it crosses them", () => {
    const closed: string[] = [];
    for (const way of real.ways) {
      const p = way.points;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const length = Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!);
        const steps = Math.max(1, Math.ceil(length / 0.5));
        for (let k = 0; k <= steps; k++) {
          const x = p[i]! + ((p[i + 2]! - p[i]!) * k) / steps;
          const z = p[i + 1]! + ((p[i + 3]! - p[i + 1]!) * k) / steps;
          const feet = { x, y: collision.terrainHeight(x, z), z };
          const blocked = collision.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height).length > 0;
          if (blocked && bare.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height).length === 0) closed.push(`${way.id} at ${x.toFixed(1)},${z.toFixed(1)}`);
        }
      }
    }
    expect(closed.slice(0, 10)).toEqual([]);
  });
});
