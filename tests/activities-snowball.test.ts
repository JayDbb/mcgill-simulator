/** Snowballs: packing, flight and bursting on ground, walls and props. */
import { describe, expect, it } from "vitest";
import {
  createSnowballs, SNOWBALL, startPacking, stepSnowballs, throwSnowball, type SnowballState,
} from "../src/activities/snowball.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { WorldCollision } from "../src/world/types.ts";
import { box, flatWorld } from "./helpers.ts";

const world = flatWorld();
const EAST = Math.PI / 2;
const feet = { x: 0, y: 0, z: 0 };

function steps(state: SnowballState, seconds: number, collision: WorldCollision): SnowballState {
  for (let i = 0; i < seconds / FIXED_DT; i++) state = stepSnowballs(state, collision, world.bounds, FIXED_DT);
  return state;
}

const packed = (collision: WorldCollision): SnowballState =>
  steps(startPacking(createSnowballs()), SNOWBALL.packSeconds + 0.05, collision);

/** Steps until the ball bursts and returns where. */
function burst(state: SnowballState, collision: WorldCollision): { x: number; y: number; z: number } {
  for (let i = 0; i < 600; i++) {
    state = stepSnowballs(state, collision, world.bounds, FIXED_DT);
    if (state.puffs.length) return state.puffs[0]!.position;
  }
  throw new Error("the ball never burst");
}

describe("snowballs", () => {
  const open = new FootprintCollision(world);

  it("takes a moment to pack, and cannot be thrown before", () => {
    const early = steps(startPacking(createSnowballs()), SNOWBALL.packSeconds / 2, open);
    expect(early.hand).toBe("packing");
    expect(throwSnowball(early, feet, EAST, 0.25, open)).toBe(early);
    expect(packed(open).hand).toBe("ready");
  });

  it("flies the way the camera looks and lands with a puff that fades", () => {
    const thrown = throwSnowball(packed(open), feet, EAST, 0.25, open);
    expect(thrown.hand).toBe("empty");
    expect(thrown.balls).toHaveLength(1);
    const at = burst(thrown, open);
    expect(at.x).toBeGreaterThan(8);
    expect(Math.abs(at.z)).toBeLessThan(1);
    expect(at.y).toBeCloseTo(0, 1);
    const after = steps(thrown, 5, open);
    expect(after.balls).toHaveLength(0);
    expect(after.puffs).toHaveLength(0);
  });

  it("splats with a puff on a person in its path, and passes where nobody stands", () => {
    const thrown = throwSnowball(packed(open), feet, EAST, 0.25, open);
    const person = { x: 5, y: 0, z: 0, radius: 0.35, height: 6 }; // the ball is above head height this early in its arc
    let state = thrown;
    for (let i = 0; i < 600 && !state.puffs.length; i++) state = stepSnowballs(state, open, world.bounds, FIXED_DT, [person]);
    expect(state.puffs).toHaveLength(1);
    expect(state.balls).toHaveLength(0);
    expect(state.puffs[0]!.position.x).toBeLessThan(5.1);
    expect(state.puffs[0]!.position.x).toBeGreaterThan(4.2);
    const elsewhere = { ...person, z: 4 };
    expect(burst(thrown, open).x).toBeGreaterThan(8);
    let miss = thrown;
    for (let i = 0; i < 600 && !miss.puffs.length; i++) miss = stepSnowballs(miss, open, world.bounds, FIXED_DT, [elsewhere]);
    expect(miss.puffs[0]!.position.x).toBeGreaterThan(8);
  });

  it("lands nearer when the camera looks down", () => {
    const reach = (pitch: number): number => burst(throwSnowball(packed(open), feet, EAST, pitch, open), open).x;
    expect(reach(0.9)).toBeLessThan(reach(0.25) - 4);
  });

  it("bursts on a wall instead of passing through", () => {
    const walled = new FootprintCollision(flatWorld([box("wall", 6, -10, 6.2, 10)]));
    const at = burst(throwSnowball(packed(walled), feet, EAST, 0.25, walled), walled);
    expect(at.x).toBeLessThanOrEqual(6.01);
    expect(at.x).toBeGreaterThan(5.5);
    expect(at.y).toBeGreaterThan(0.3);
  });

  it("does not start beyond a wall the thrower is touching", () => {
    const walled = new FootprintCollision(flatWorld([box("wall", 0.15, -10, 0.2, 10)]));
    const state = throwSnowball(packed(walled), feet, EAST, 0.25, walled);
    expect(state.balls).toHaveLength(0);
    expect(state.puffs[0]!.position.x).toBeLessThanOrEqual(0.16);
  });

  it("bursts on a prop", () => {
    const props = new PropCollision(new FootprintCollision(world));
    // The throwing hand is 0.3 m south of the walker when facing east.
    props.setPosts([{ x: 5, z: 0.3, radius: 0.3, base: 0, top: 5 }]);
    const at = burst(throwSnowball(packed(props), feet, EAST, 0.25, props), props);
    expect(at.x).toBeLessThan(4.8);
    expect(at.x).toBeGreaterThan(4.3);
  });
});
