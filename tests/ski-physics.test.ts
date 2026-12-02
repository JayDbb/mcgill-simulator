/** Ski physics: slope to speed, steering and edge grip, poles and stamina, collision and falls, stopping. */
import { describe, expect, it } from "vitest";
import { createSki, NO_INTENT, POLES, rhythmQuality, SKI, stepSki, type SkiIntent, type SkiState } from "../src/activities/ski.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { WorldData } from "../src/world/types.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

/** Heading +x. */
const EAST = Math.PI / 2;
const go: SkiIntent = { ...NO_INTENT, start: true };
const hill = (grade: number) => (x: number): number => -x * grade;

function run(
  world: WorldData, from: SkiState, seconds: number, intent: (t: number) => SkiIntent,
  collision = new FootprintCollision(world), each: (s: SkiState) => void = () => {}, snow = 1,
): SkiState {
  let ski = from;
  for (let i = 0; i < seconds / FIXED_DT; i++) {
    ski = stepSki(ski, intent(i * FIXED_DT), collision, world.bounds, FIXED_DT, snow);
    each(ski);
  }
  return ski;
}

const start = (world: WorldData, x = -80, z = 0, yaw = EAST, mode: "downhill" | "crossCountry" = "downhill"): SkiState =>
  createSki(new FootprintCollision(world), x, z, yaw, mode);

describe("downhill speed", () => {
  it("holds still on a slope until pushed off", () => {
    const world = flatWorld([], hill(0.2));
    const still = run(world, start(world), 3, () => NO_INTENT);
    expect(still.distance).toBe(0);
    expect(run(world, still, 3, (t) => (t < 0.2 ? go : NO_INTENT)).distance).toBeGreaterThan(5);
  });

  it("goes faster on a steeper slope, never past the limit", () => {
    const speedOn = (grade: number): number => run(flatWorld([], hill(grade)), start(flatWorld([], hill(grade))), 6, () => go).speed;
    expect(speedOn(0.2)).toBeGreaterThan(speedOn(0.08) + 3);
    expect(speedOn(0.9)).toBeLessThanOrEqual(SKI.maxSpeed);
  });

  it("is faster in a tuck and on deeper snow friction is lower", () => {
    const world = flatWorld([], hill(0.15));
    const upright = run(world, start(world), 10, () => go).speed;
    const tucked = run(world, start(world), 10, () => ({ ...go, tuck: true })).speed;
    expect(tucked).toBeGreaterThan(upright);
    const bare = run(world, start(world), 10, () => go, undefined, undefined, 0).speed;
    expect(bare).toBeLessThan(upright);
  });

  it("stops on a gentle flat by itself and does not creep", () => {
    const world = flatWorld([], (x) => (x < -40 ? -(x + 40) * 0.2 : 0));
    const ski = run(world, start(world), 60, () => go);
    expect(ski.speed).toBe(0);
    expect(ski.held).toBe(true);
    expect(ski.position.x).toBeGreaterThan(-40);
    expect(run(world, ski, 3, () => NO_INTENT).position).toEqual(ski.position);
  });
});

describe("braking and stopping", () => {
  it("brakes to a safe stop on the slope and stays there", () => {
    const world = flatWorld([], hill(0.2));
    const fast = run(world, start(world), 4, () => go);
    expect(fast.speed).toBeGreaterThan(5);
    const stopped = run(world, fast, 5, () => ({ ...NO_INTENT, brake: true }));
    expect(stopped.speed).toBe(0);
    expect(stopped.held).toBe(true);
    expect(run(world, stopped, 3, () => NO_INTENT).position).toEqual(stopped.position);
  });
});

describe("steering and edge grip", () => {
  it("steers right with a positive input", () => {
    const world = flatWorld([], hill(0.2));
    const ski = run(world, start(world), 2, () => ({ ...go, steer: 0.5 }));
    expect(ski.yaw).toBeGreaterThan(EAST + 0.3);
    expect(ski.position.z).toBeGreaterThan(0.5);
  });

  it("turns hard at the price of speed", () => {
    const world = flatWorld([], hill(0.2));
    const straight = run(world, start(world), 6, () => go);
    const weaving = run(world, start(world), 6, (t) => ({ ...go, steer: Math.sin(t * 2.5) }));
    expect(weaving.speed).toBeLessThan(straight.speed - 1);
  });

  it("grips the edges: across a slope the skis do not slide down it sideways", () => {
    const world = flatWorld([], (_x, z) => z * 0.2);
    // Heading +x across a slope that falls toward -z.
    const ski = run(world, start(world, 0, 0, EAST), 4, () => ({ ...go, hold: true, pole: true }));
    expect(ski.position.x).toBeGreaterThan(3);
    // Sliding freely it would be 15 m down the slope by now.
    expect(Math.abs(ski.position.z)).toBeLessThan(2);
  });

  it("can turn on the spot to face away from a wall", () => {
    const world = flatWorld([], hill(0.2));
    const ski = run(world, start(world), 2, () => ({ ...NO_INTENT, steer: 1 }));
    expect(ski.yaw).toBeGreaterThan(EAST + 2);
    expect(ski.distance).toBe(0);
  });
});

describe("collision", () => {
  it("never enters a wall however it is driven, and falls on a fast head-on hit", () => {
    const world = flatWorld([box("wall", 0, -20, 4, 20)], hill(0.25));
    const collision = new FootprintCollision(world);
    for (const steer of [0, 0.15, -0.3, 1]) {
      run(world, start(world, -40, 0), 15, (t) => ({ ...go, steer: t < 1 ? 0 : steer * Math.sin(t * 3) }), collision,
        (s) => expect(collision.solidAt(s.position.x, s.position.y + 0.5, s.position.z)).toBe(false));
    }
    let falls = 0;
    const ski = run(world, start(world, -40, 0), 8, () => go, collision, (s) => {
      if (s.bump === "fall") falls++;
    });
    expect(falls).toBe(1);
    expect(ski.falls).toBe(1);
    expect(ski.position.x).toBeLessThan(0);
  });

  it("gets up after a fall, facing away, and can ski off: never trapped", () => {
    const world = flatWorld([box("wall", 0, -20, 4, 20)], hill(0.25));
    const collision = new FootprintCollision(world);
    let ski = start(world, -40, 0);
    for (let i = 0; i < 900 && ski.fallen === 0; i++) ski = stepSki(ski, go, collision, world.bounds, FIXED_DT);
    expect(ski.fallen).toBeGreaterThan(0);
    const wall = ski.position.x;
    // Pushing while down changes nothing.
    ski = run(world, ski, 1, () => go, collision);
    expect(ski.fallen).toBeGreaterThan(0);
    expect(ski.position.x).toBe(wall);
    ski = run(world, ski, SKI.fallSeconds + SKI.riseSeconds, () => NO_INTENT, collision);
    expect(ski.fallen).toBe(0);
    // Facing away from the wall (-x), pushing off moves away from it.
    expect(Math.sin(ski.yaw)).toBeLessThan(-0.9);
    const away = run(world, ski, 3, () => ({ ...NO_INTENT, start: true, pole: true }), collision);
    expect(away.position.x).toBeLessThan(wall);
  });

  it("stops softly against a wall at a crawl, with no fall", () => {
    const world = flatWorld([box("wall", 0, -20, 4, 20)], hill(0.02));
    const collision = new FootprintCollision(world);
    let slow: SkiState = { ...start(world, -3, 0), held: false, vx: 1.5, speed: 1.5 };
    slow = run(world, slow, 6, () => NO_INTENT, collision);
    expect(slow.falls).toBe(0);
    expect(slow.position.x).toBeLessThan(0);
  });

  it("stops against a prop", () => {
    const world = flatWorld([], hill(0.2));
    const collision = new PropCollision(new FootprintCollision(world));
    collision.setPosts([{ x: -60, z: 0, radius: 0.4, base: -100, top: 100 }]);
    let ski = createSki(collision, -80, 0, EAST);
    for (let i = 0; i < 900; i++) {
      ski = stepSki(ski, go, collision, world.bounds, FIXED_DT);
      expect(Math.hypot(ski.position.x + 60, ski.position.z)).toBeGreaterThan(0.8);
    }
    expect(ski.falls).toBeGreaterThan(0);
  });

  it("cannot leave the world", () => {
    const world = flatWorld([], hill(0.2));
    let falls = 0;
    const ski = run(world, start(world, 60, 0), 20, () => go, undefined, (s) => {
      expect(s.position.x).toBeLessThanOrEqual(world.bounds.maxX - SKI.margin);
      if (s.bump === "fall") falls++;
    });
    expect(falls).toBeGreaterThan(0);
    expect(ski.position.x).toBeGreaterThan(90);
  });

  it("does not ski into mapped water", () => {
    const world = flatWorld([], hill(0.2));
    const collision = new FootprintCollision(world, undefined, {
      water: [{ id: "pond", kind: "fountain", points: [-20, -30, 0, -30, 0, 30, -20, 30] }],
    });
    let ski = createSki(collision, -60, 0, EAST);
    for (let i = 0; i < 900; i++) {
      ski = stepSki(ski, go, collision, world.bounds, FIXED_DT);
      expect(collision.waterAt(ski.position.x, ski.position.z)).toBeNull();
    }
  });
});

describe("cross-country poles", () => {
  const flat = flatWorld();
  const taps = (gap: number) => (t: number): SkiIntent => ({ ...NO_INTENT, pole: Math.abs(t / gap - Math.round(t / gap)) < FIXED_DT / gap / 2 });

  it("rewards a steady rhythm over mashing, and glides on after each push", () => {
    expect(rhythmQuality(0.1)).toBeLessThan(rhythmQuality(0.45));
    expect(rhythmQuality(0.45)).toBeLessThan(rhythmQuality(0.9));
    expect(rhythmQuality(5)).toBeGreaterThan(0.8);
    const steady = run(flat, start(flat, 0, 0, EAST, "crossCountry"), 12, taps(0.85));
    const mashed = run(flat, start(flat, 0, 0, EAST, "crossCountry"), 12, taps(0.15));
    expect(steady.distance).toBeGreaterThan(mashed.distance * 1.3);
    expect(steady.speed).toBeGreaterThan(2);
    expect(steady.pushes).toBeGreaterThan(8);
  });

  it("alternates arms and also pushes by itself while the key is held", () => {
    const held = run(flat, start(flat, 0, 0, EAST, "crossCountry"), 12, () => ({ ...NO_INTENT, hold: true }));
    expect(held.pushes).toBeGreaterThanOrEqual(10);
    expect(held.distance).toBeGreaterThan(15);
    const sides: number[] = [];
    run(flat, start(flat, 0, 0, EAST, "crossCountry"), 6, taps(0.85), undefined, (s) => {
      if (s.poleClock === 0) sides.push(s.poleSide);
    });
    expect(sides.length).toBeGreaterThan(4);
    sides.forEach((side, i) => i && expect(side).toBe(-sides[i - 1]!));
  });

  it("tires without punishing: pushes keep working at an empty reserve", () => {
    const tired = { ...start(flat, 0, 0, EAST, "crossCountry"), stamina: 0, held: false };
    const rested = start(flat, 0, 0, EAST, "crossCountry");
    const a = run(flat, { ...tired }, 6, taps(0.85));
    const b = run(flat, rested, 6, taps(0.85));
    expect(a.distance).toBeGreaterThan(b.distance * POLES.tired * 0.6);
    expect(a.distance).toBeGreaterThan(5);
    // The reserve comes back by gliding.
    const rest = run(flat, { ...a, speed: 0 }, 10, () => NO_INTENT);
    expect(rest.stamina).toBeGreaterThan(a.stamina + 0.3);
  });

  it("pushes add nothing beyond a top glide speed", () => {
    const fast = run(flat, start(flat, 0, 0, EAST, "crossCountry"), 60, taps(0.85));
    expect(fast.topSpeed).toBeLessThan(POLES.easeTo + 1);
  });
});

describe("on the real campus", () => {
  it("never gets into a building or off the map, steered at random", async () => {
    const campus = await loadRealWorld();
    const collision = new FootprintCollision(campus, buildLandmarks(campus));
    let seed = 777;
    const random = (): number => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const { SKI_SPOTS } = await import("../src/activities/skiSpots.ts");
    let travelled = 0;
    for (const spot of SKI_SPOTS) {
      for (let attempt = 0; attempt < 8; attempt++) {
        let ski = createSki(collision, spot.x, spot.z, spot.yaw + (random() - 0.5) * 6, spot.kind);
        let steer = 0;
        for (let i = 0; i < 40 / FIXED_DT; i++) {
          if (i % 45 === 0) steer = (random() - 0.5) * 2;
          ski = stepSki(ski, { ...go, steer, tuck: attempt % 2 === 0, hold: true, pole: i % 50 === 0 }, collision, campus.bounds, FIXED_DT);
          const { x, y, z } = ski.position;
          expect(collision.solidAt(x, y + 0.6, z), `${spot.id} #${attempt} at ${x},${z}`).toBe(false);
          expect(collision.waterAt(x, z), `${spot.id} water`).toBeNull();
          expect(x > campus.bounds.minX && x < campus.bounds.maxX && z > campus.bounds.minZ && z < campus.bounds.maxZ).toBe(true);
        }
        travelled += ski.distance;
      }
    }
    expect(travelled).toBeGreaterThan(500);
  }, 120_000);
});
