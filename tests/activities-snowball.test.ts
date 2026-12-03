/** Snowballs: packing, flight and bursting on ground, walls and props. */
import { describe, expect, it } from "vitest";
import {
  aimPitch, createSnowballs, SNOWBALL, startPacking, stepSnowballs, throwSnowball, type SnowballState,
} from "../src/activities/snowball.ts";
import { EXPLORE_PITCH } from "../src/camera/orbit.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { WorldCollision } from "../src/world/types.ts";
import { box, flatWorld } from "./helpers.ts";

const world = flatWorld();
const EAST = Math.PI / 2;
/** The camera pitch at rest: a throw at it leaves level. */
const LEVEL = SNOWBALL.restPitch;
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
    expect(throwSnowball(early, feet, EAST, 0, open)).toBe(early);
    expect(packed(open).hand).toBe("ready");
  });

  it("flies the way the camera looks and lands with a puff that fades", () => {
    // Level aim: the ball flies on and drops into the ground far away.
    const thrown = throwSnowball(packed(open), feet, EAST, LEVEL, open);
    expect(thrown.hand).toBe("empty");
    expect(thrown.balls).toHaveLength(1);
    const at = burst(thrown, open);
    expect(at.x).toBeGreaterThan(40);
    expect(Math.abs(at.z)).toBeLessThan(2);
    expect(at.y).toBeCloseTo(0, 1);
    const after = steps(thrown, 5, open);
    expect(after.balls).toHaveLength(0);
    expect(after.puffs).toHaveLength(0);
  });

  it("splats with a puff on a person in its path, and passes where nobody stands", () => {
    const thrown = throwSnowball(packed(open), feet, EAST, LEVEL, open);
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

  it("leaves level at the rest camera and tilts only a little with the camera", () => {
    const reach = (pitch: number): number => burst(throwSnowball(packed(open), feet, EAST, pitch, open), open).x;
    expect(aimPitch(LEVEL)).toBe(0);
    // Looking down shortens the throw, looking up lengthens it, both by a bounded tilt.
    expect(reach(LEVEL + 1.0)).toBeLessThan(reach(LEVEL));
    expect(reach(LEVEL + 1.0)).toBe(reach(LEVEL + 0.5));
    expect(aimPitch(LEVEL + 5)).toBe(SNOWBALL.aimRange);
    expect(aimPitch(LEVEL - 5)).toBe(-SNOWBALL.aimRange);
    expect(aimPitch(Number.NaN)).toBe(0);
  });

  it("uses the camera's own rest pitch as level", () => {
    expect(SNOWBALL.restPitch).toBe(EXPLORE_PITCH);
  });

  it("bursts on a wall instead of passing through", () => {
    const walled = new FootprintCollision(flatWorld([box("wall", 6, -10, 6.2, 10)]));
    const at = burst(throwSnowball(packed(walled), feet, EAST, LEVEL, walled), walled);
    expect(at.x).toBeLessThanOrEqual(6.01);
    expect(at.x).toBeGreaterThan(5.5);
    expect(at.y).toBeGreaterThan(0.3);
  });

  it("does not start beyond a wall the thrower is touching", () => {
    const walled = new FootprintCollision(flatWorld([box("wall", 0.15, -10, 0.2, 10)]));
    const state = throwSnowball(packed(walled), feet, EAST, LEVEL, walled);
    expect(state.balls).toHaveLength(0);
    expect(state.puffs[0]!.position.x).toBeLessThanOrEqual(0.16);
  });

  it("bursts on a prop", () => {
    const props = new PropCollision(new FootprintCollision(world));
    // The throwing hand is 0.3 m south of the walker when facing east.
    props.setPosts([{ x: 5, z: 0.3, radius: 0.3, base: 0, top: 5 }]);
    const at = burst(throwSnowball(packed(props), feet, EAST, LEVEL, props), props);
    expect(at.x).toBeLessThan(4.8);
    expect(at.x).toBeGreaterThan(4.3);
  });

  describe("bullet-like flight", () => {
    const big = flatWorld();
    const wide = { ...big.bounds, minX: -200, maxX: 200, minZ: -200, maxZ: 200 };
    const fly = (collision: WorldCollision, dt: number, seconds: number, bodies: Parameters<typeof stepSnowballs>[4] = [], pitch: number = LEVEL, power = 1) => {
      let s = throwSnowball({ ...packed(collision), hand: "ready" }, { x: 0, y: 10, z: 0 }, EAST, pitch, collision, power);
      const trail: { t: number; x: number; y: number; z: number }[] = [];
      for (let t = 0; t < seconds && (s.balls.length || !t); t += dt) {
        s = stepSnowballs(s, collision, wide, dt, bodies);
        const b = s.balls[0];
        if (b) trail.push({ t: t + dt, ...b.position });
      }
      return { s, trail };
    };
    const high = new FootprintCollision(flatWorld());

    it("drops under 0.5 m over 20 m at full power and keeps the aim direction", () => {
      const { trail } = fly(high, 1 / 600, 1);
      const at20 = trail.find((p) => p.x >= 20)!;
      const start = 10 + SNOWBALL.handHeight;
      expect(start - at20.y).toBeLessThan(0.5);
      expect(start - at20.y).toBeGreaterThan(0);
      expect(Math.abs(at20.z)).toBeLessThan(0.4);
      expect(SNOWBALL.speed).toBeGreaterThanOrEqual(28);
    });

    it("reaches 50 m within 1.5 s", () => {
      const { trail } = fly(high, 1 / 600, 1.5);
      expect(trail.find((p) => p.x >= 50)).toBeDefined();
    });

    it("a click is slower but still fairly flat", () => {
      const { trail } = fly(high, 1 / 600, 1.5, [], 0, 0);
      const at20 = trail.find((p) => p.x >= 20)!;
      expect(10 + SNOWBALL.handHeight - at20.y).toBeLessThan(0.5);
      expect(at20.t).toBeGreaterThan(fly(high, 1 / 600, 1).trail.find((p) => p.x >= 20)!.t);
    });

    it("converges on the crosshair line at about 15 m", () => {
      const { trail } = fly(high, 1 / 600, 1, [], LEVEL + 0.02);
      const p = trail.find((q) => q.x >= 15.3)!;
      const eyeLine = 10 + SNOWBALL.handHeight - Math.sin(0.02) * 15.3;
      expect(Math.abs(p.y - eyeLine)).toBeLessThan(0.25);
      expect(Math.abs(p.z)).toBeLessThan(0.15);
    });

    it("despawns after 80 m or 3 s", () => {
      const { s, trail } = fly(high, 1 / 60, 5);
      expect(s.balls).toHaveLength(0);
      expect(trail[trail.length - 1]!.x).toBeLessThan(82);
      expect(trail[trail.length - 1]!.x).toBeGreaterThan(70);
    });

    for (const dt of [1 / 60, 1 / 30]) {
      it(`does not tunnel through a 0.3 m wall at ${Math.round(1 / dt)} Hz`, () => {
        const walled = new FootprintCollision(flatWorld([box("wall", 20, -10, 20.3, 10, 30)]));
        const { s } = fly(walled, dt, 2);
        expect(s.balls).toHaveLength(0);
        expect(s.puffs[0]!.position.x).toBeLessThan(20.35);
      });

      it(`does not pass through a walker at ${Math.round(1 / dt)} Hz`, () => {
        const walker = { x: 20, y: 10, z: 0, radius: 0.3, height: 1.8 };
        const { s } = fly(high, dt, 2, [walker], LEVEL);
        expect(s.balls).toHaveLength(0);
        expect(s.puffs[0]!.position.x).toBeLessThan(20.5);
      });
    }
  });
});
