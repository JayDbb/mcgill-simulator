/** ART-107.7: solid trunks and posts, driven through the real player controller. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision, type Post } from "../src/world/propCollision.ts";
import { box, flatWorld } from "./helpers.ts";

const bounds = { minX: -50, minZ: -50, maxX: 50, maxZ: 50 };
const north: MoveIntent = { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: 0 };
const post = (x: number, z: number, radius = 0.3, top = 3): Post => ({ x, z, radius, base: -1, top });

function walk(collision: PropCollision, state: PlayerState, intent: MoveIntent, posts: Post[], steps = 90) {
  let closest = Infinity;
  for (let i = 0; i < steps; i++) {
    state = stepPlayer(state, intent, collision, bounds, FIXED_DT);
    for (const p of posts) closest = Math.min(closest, Math.hypot(state.position.x - p.x, state.position.z - p.z) - p.radius);
  }
  return { state, closest };
}

function setup(posts: Post[], buildings = [] as ReturnType<typeof box>[]): PropCollision {
  const collision = new PropCollision(new FootprintCollision(flatWorld(buildings)));
  collision.setPosts(posts);
  return collision;
}

describe("ART-107 prop collision", () => {
  it("stops a head-on sprint at a trunk, even when jumping", () => {
    for (const jump of [false, true]) {
      const posts = [post(0, -3)];
      const collision = setup(posts);
      const { state, closest } = walk(collision, createPlayer(collision, 0, 0), { ...north, jump }, posts);
      expect(closest).toBeGreaterThanOrEqual(PLAYER.radius - 1e-6);
      expect(state.position.z).toBeGreaterThan(-3);
    }
  });

  it("slides around a post hit off centre", () => {
    const posts = [post(0.3, -3, 0.15)];
    const collision = setup(posts);
    const { state, closest } = walk(collision, createPlayer(collision, 0, 0), north, posts);
    expect(closest).toBeGreaterThanOrEqual(PLAYER.radius - 1e-6);
    expect(state.position.z).toBeLessThan(-6);
  });

  it("does not let a bollard be climbed", () => {
    const posts = [post(0, -3, 0.12, 1.2)];
    const collision = setup(posts);
    const { closest } = walk(collision, createPlayer(collision, 0, 0), north, posts);
    expect(closest).toBeGreaterThanOrEqual(PLAYER.radius - 1e-6);
  });

  it("never pushes the player into a wall beside a post", () => {
    // The gap between the wall at x = 1 and the post is narrower than the player.
    const posts = [post(0.4, -3)];
    const collision = setup(posts, [box("wall", 1, -10, 5, 10)]);
    for (const x of [0.4, 0.5, 0.6]) {
      let state = createPlayer(collision, x, 0);
      for (let i = 0; i < 90; i++) {
        state = stepPlayer(state, north, collision, bounds, FIXED_DT);
        expect(state.position.x).toBeLessThanOrEqual(1 - PLAYER.radius + 1e-3);
        expect(Math.hypot(state.position.x - 0.4, state.position.z + 3)).toBeGreaterThanOrEqual(0.3 + PLAYER.radius - 1e-3);
      }
    }
  });

  it("changes nothing without posts and leaves raycasts to the base", () => {
    const base = new FootprintCollision(flatWorld([box("wall", -5, -10, 5, -8)]));
    const collision = new PropCollision(base);
    const from = { x: 0, y: 0, z: 0 };
    const to = { x: 0, y: 0, z: -12 };
    expect(collision.sweepCapsule(from, to, 0.35, 1.75)).toEqual(base.sweepCapsule(from, to, 0.35, 1.75));
    collision.setPosts([post(0, -3)]);
    expect(collision.raycast({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, 20)!.distance).toBeCloseTo(8);
    expect(collision.solidAt(0, 1, -9)).toBe(true);
    expect(collision.solidAt(0, 1, -3)).toBe(false);
  });
});
