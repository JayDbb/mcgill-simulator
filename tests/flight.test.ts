/** FEAT-223: free flight dynamics on a flat world: lift, drag, the altitude cap, ground clearance, the edge. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer } from "../src/player/controller.ts";
import {
  createFlight, edgePressure, FLIGHT, flightIntent, safeLanding, stepFlight, touchdown,
  type FlightIntent, type FlightState,
} from "../src/player/flight.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { box, flatWorld } from "./helpers.ts";

const small = flatWorld();
/** A wide, flat world, so the edge zone stays out of the way except in its own test. */
const world = { ...small, bounds: { minX: -1000, minZ: -1000, maxX: 1000, maxZ: 1000 } };
const open = new FootprintCollision(small);

/** A craft in cruise at the given centre height and speed. */
function craft(patch: Partial<FlightState> = {}): FlightState {
  const start = createFlight(open, { x: 0, y: 30, z: 0 }, 0);
  return { ...start, phase: "cruise", speed: FLIGHT.cruiseSpeed, altitude: 30, position: { x: 0, y: 30, z: 0 }, ...patch };
}

function fly(state: FlightState, intent: FlightIntent, seconds: number, collision = open, bounds = world.bounds): FlightState {
  let now = state;
  for (let i = 0; i < Math.round(seconds / FIXED_DT); i++) now = stepFlight(now, intent, collision, bounds, FIXED_DT);
  return now;
}

describe("FEAT-223 lift and drag", () => {
  it("holds its height in level cruise above the lift speed", () => {
    const end = fly(craft(), flightIntent(), 5);
    expect(Math.abs(end.position.y - 30)).toBeLessThan(0.5);
    expect(end.speed).toBeGreaterThan(FLIGHT.liftSpeed);
  });

  it("sinks, and drops its nose, below the lift speed, faster the slower it is", () => {
    const slow = fly(craft({ speed: FLIGHT.floorSpeed }), flightIntent({ forward: -1 }), 2);
    const slower = fly(craft({ speed: FLIGHT.floorSpeed }), flightIntent({ forward: -1 }), 0.5);
    expect(slow.position.y).toBeLessThan(25);
    expect(slow.pitch).toBeLessThan(0);
    expect(slower.position.y).toBeGreaterThan(slow.position.y);
    const fast = fly(craft({ speed: 14 }), flightIntent(), 1);
    expect(30 - slow.position.y).toBeGreaterThan(30 - fast.position.y);
  });

  it("brakes to the brake speed and eases back to cruise with no throttle", () => {
    const braked = fly(craft({ speed: 30 }), flightIntent({ forward: -1 }), 8);
    expect(braked.speed).toBeLessThan(FLIGHT.brakeSpeed + 3);
    const eased = fly(craft({ speed: 38 }), flightIntent(), 12);
    expect(eased.speed).toBeLessThan(FLIGHT.cruiseSpeed + 1);
  });

  it("never exceeds the top speed, in a sprint or a long dive", () => {
    let state = craft({ position: { x: 0, y: 380, z: 0 } });
    let top = 0;
    for (let i = 0; i < 20 * 60; i++) {
      state = stepFlight(state, flightIntent({ sprint: true, descend: true, forward: 1, look: -1 }), open, world.bounds, FIXED_DT);
      top = Math.max(top, state.speed);
      if (state.position.y < 60) state = { ...state, position: { ...state.position, y: 380 } };
      state = { ...state, position: { ...state.position, x: 0, z: 0 } };
    }
    expect(top).toBeLessThanOrEqual(FLIGHT.maxSpeed + 1e-9);
    expect(top).toBeGreaterThan(FLIGHT.maxSpeed - 3);
  });

  it("turns toward the camera's direction while a move key is held, banking into the turn", () => {
    const turned = fly(craft(), flightIntent({ forward: 1, cameraYaw: Math.PI / 2 }), 0.6);
    expect(turned.heading).toBeGreaterThan(0.5);
    expect(turned.bank).toBeGreaterThan(0.2);
    const held = fly(craft(), flightIntent({ cameraYaw: Math.PI / 2 }), 1);
    expect(held.heading).toBe(0);
  });

  it("follows the camera's pitch and the climb and descend keys", () => {
    const up = fly(craft(), flightIntent({ forward: 1, look: 0.8 }), 2);
    expect(up.position.y).toBeGreaterThan(40);
    const climbing = fly(craft(), flightIntent({ climb: true }), 2);
    const diving = fly(craft(), flightIntent({ descend: true }), 2);
    expect(climbing.position.y).toBeGreaterThan(36);
    expect(diving.position.y).toBeLessThan(24);
  });
});

describe("FEAT-223 altitude cap", () => {
  it("never rises above the ceiling over the terrain, however long the climb", () => {
    const hill = flatWorld([], (x) => Math.max(0, x) * 0.4);
    const collision = new FootprintCollision(hill);
    let state = createFlight(collision, { x: -50, y: 0, z: 0 }, Math.PI / 2);
    state = { ...state, phase: "cruise", speed: 30 };
    let top = 0;
    for (let i = 0; i < 60 * 40; i++) {
      state = stepFlight(state, flightIntent({ forward: 1, climb: true, sprint: true, look: 1, cameraYaw: 0 }), collision, hill.bounds, FIXED_DT);
      expect(state.position.y).toBeLessThanOrEqual(collision.terrainHeight(state.position.x, state.position.z) + FLIGHT.ceiling + 1e-6);
      top = Math.max(top, state.altitude);
    }
    expect(top).toBeGreaterThan(FLIGHT.ceiling - FLIGHT.ceilingSoft - 20);
  });
});

describe("FEAT-223 ground clearance and solids", () => {
  it("stays above the ground and never lands while fast", () => {
    let state = craft({ position: { x: 0, y: 10, z: 0 } });
    for (let i = 0; i < 600; i++) {
      state = stepFlight(state, flightIntent({ descend: true, forward: 1, look: -1, sprint: true }), open, world.bounds, FIXED_DT);
      expect(state.position.y - FLIGHT.halfHeight).toBeGreaterThanOrEqual(open.terrainHeight(state.position.x, state.position.z) - 1e-9);
      expect(state.landed).toBe(false);
      state = { ...state, position: { ...state.position, x: 0, z: 0 } };
    }
  });

  it("lands when low and slow, and not while climbing", () => {
    const low = craft({ position: { x: 0, y: 0.5, z: 0 }, speed: FLIGHT.floorSpeed, pitch: -0.2 });
    const end = fly(low, flightIntent({ forward: -1 }), 1);
    expect(end.landed).toBe(true);
    const climbing = craft({ position: { x: 0, y: 0.5, z: 0 }, speed: FLIGHT.floorSpeed });
    expect(fly(climbing, flightIntent({ forward: -1, climb: true }), 0.2).landed).toBe(false);
    const walker = touchdown(end, open, createPlayer(open, 0, 0));
    expect(walker?.mode).toBe("ground");
    expect(walker?.position.y).toBeCloseTo(0, 5);
  });

  it("starts from the ground with a run-up and lifts off", () => {
    let state = createFlight(open, { x: 0, y: 0, z: 0 }, 0);
    let landed = false;
    for (let i = 0; i < 6 * 60; i++) {
      state = stepFlight(state, flightIntent(), open, world.bounds, FIXED_DT);
      landed ||= state.landed;
    }
    expect(landed).toBe(false);
    expect(state.altitude).toBeGreaterThan(FLIGHT.takeoffAltitude);
    expect(state.phase).toBe("cruise");
    expect(state.position.z).toBeLessThan(-20);
  });

  it("lands on a roof when low and slow, and flies over one when high", () => {
    const tower = flatWorld([box("tower", -5, -20, 5, -10, 12)]);
    const collision = new FootprintCollision(tower);
    const crossed = fly(craft({ position: { x: 0, y: 20, z: 0 } }), flightIntent(), 3, collision, tower.bounds);
    expect(crossed.position.z).toBeLessThan(-30);
    expect(crossed.position.y).toBeGreaterThan(12);
    // Slow, a little above the roof: it settles on the lid and lands there.
    const slow = craft({ position: { x: 0, y: 12.6, z: -15 }, speed: FLIGHT.floorSpeed, pitch: -0.3 });
    const end = fly(slow, flightIntent({ forward: -1 }), 1, collision, tower.bounds);
    expect(end.landed).toBe(true);
    expect(end.position.y - FLIGHT.halfHeight).toBeCloseTo(12, 1);
    expect(touchdown(end, collision, createPlayer(collision, 40, 40))?.position.y).toBeCloseTo(12, 1);
  });

  it("slides or bounces off a wall instead of entering it", () => {
    const wall = flatWorld([box("wall", -30, -60, 30, -50, 60)]);
    const collision = new FootprintCollision(wall);
    let state = craft({ position: { x: 5, y: 10, z: 0 }, speed: 30 });
    for (let i = 0; i < 6 * 60; i++) {
      state = stepFlight(state, flightIntent({ forward: 1, sprint: true, cameraYaw: 0 }), collision, wall.bounds, FIXED_DT);
      expect(collision.solidAt(state.position.x, state.position.y + 0.02, state.position.z)).toBe(false);
    }
    expect(state.position.z).toBeGreaterThan(-50 + FLIGHT.radius - 0.1);
  });
});

describe("FEAT-223 edge of the map", () => {
  it("pushes back inside the soft zone and never crosses the bounds", () => {
    // Straight at the east edge at full speed.
    const bounds = small.bounds;
    let state: FlightState = { ...craft({ speed: 40 }), heading: Math.PI / 2 };
    let deepest = 0;
    let past = 0;
    for (let i = 0; i < 40 * 60; i++) {
      state = stepFlight(state, flightIntent({ sprint: true }), open, bounds, FIXED_DT);
      deepest = Math.max(deepest, state.edge);
      past = Math.max(past, state.position.x);
    }
    expect(past).toBeLessThanOrEqual(bounds.maxX - 1 + 1e-9);
    expect(deepest).toBeGreaterThan(0.2);
    // It turned around rather than sitting at the wall.
    expect(Math.sin(state.heading)).toBeLessThan(0.9);
  });

  it("reports pressure only inside the soft zone", () => {
    expect(edgePressure({ x: 0, y: 0, z: 0 }, small.bounds).depth).toBe(0);
    const near = edgePressure({ x: small.bounds.maxX - 10, y: 0, z: 0 }, small.bounds);
    expect(near.depth).toBeGreaterThan(0.8);
    expect(near.x).toBe(-1);
  });
});

describe("FEAT-223 safe landing", () => {
  it("finds the nearest walkable point from over a building", () => {
    const tower = flatWorld([box("tower", -20, -20, 20, 20, 30)]);
    const collision = new FootprintCollision(tower);
    const base = createPlayer(collision, 60, 60);
    const spot = safeLanding(collision, tower.bounds, base, { x: 0, y: 40, z: 0 }, 0);
    expect(spot.mode).toBe("ground");
    expect(collision.solidAt(spot.position.x, spot.position.y + 0.5, spot.position.z)).toBe(false);
    expect(Math.hypot(spot.position.x, spot.position.z)).toBeGreaterThan(20);
    expect(Math.hypot(spot.position.x, spot.position.z)).toBeLessThan(60);
  });

  it("stays on the ground when it is already free", () => {
    const spot = safeLanding(open, world.bounds, createPlayer(open, 0, 0), { x: 3, y: 50, z: 3 }, 0);
    expect(open.waterAt(spot.position.x, spot.position.z)).toBeNull();
    expect(spot.position.y).toBe(0);
    expect(spot.position.x).toBe(3);
  });
});
