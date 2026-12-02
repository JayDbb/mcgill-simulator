/**
 * FEAT-223: flight can never end inside a building or landmark solid, below the ground or outside the bounds,
 * over a grid of positions and headings and at every solid building, on the real campus with landmarks.
 * Like tests/world-fuzz.test.ts, with seeded random intents so a failure replays exactly.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer } from "../src/player/controller.ts";
import {
  createFlight, FLIGHT, flightIntent, safeLanding, stepFlight, touchdown, type FlightState,
} from "../src/player/flight.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { approaches, FULL, gameCampus, random, solidProbe, type SolidProbe } from "./robustness.ts";

const STEPS = FULL ? 900 : 360;
const EVERY = FULL ? 1 : 6;
const GRID = FULL ? 25 : 45;

let world: WorldData;
let collision: FootprintCollision;
let probe: SolidProbe;
beforeAll(async () => {
  const pack = await loadRealWorld();
  const campus = gameCampus(pack);
  world = campus.drawn;
  collision = new FootprintCollision(pack, campus.overrides);
  probe = solidProbe(world, campus.tops);
});

/** Why the body is somewhere illegal, or null. The probes are the centre, the ends and the sides of the body. */
function violation(state: FlightState): string | null {
  const { x, y, z } = state.position;
  if (![x, y, z, state.speed, state.pitch].every(Number.isFinite)) return "non-finite state";
  if (x < world.bounds.minX || x > world.bounds.maxX || z < world.bounds.minZ || z > world.bounds.maxZ) return "outside the bounds";
  const ground = collision.terrainHeight(x, z);
  if (y - FLIGHT.halfHeight < ground - 1e-6) return `${(ground - y + FLIGHT.halfHeight).toFixed(3)} m below terrain`;
  if (y > ground + FLIGHT.ceiling + 1e-6) return "above the altitude cap";
  for (const [dx, dy, dz] of [[0, 0, 0], [0, 0.3, 0], [0, -0.3, 0], [0.3, 0, 0], [-0.3, 0, 0], [0, 0, 0.3], [0, 0, -0.3]] as const) {
    if (collision.solidAt(x + dx, y + dy + 0.02, z + dz)) return `inside a solid at ${(x + dx).toFixed(2)}, ${(y + dy).toFixed(2)}, ${(z + dz).toFixed(2)}`;
  }
  return null;
}

function flyRandom(start: FlightState, yaw: number, next: () => number): string | null {
  let state = start;
  let intent = flightIntent();
  for (let i = 0; i < STEPS; i++) {
    if (i % 45 === 0) {
      intent = flightIntent({
        forward: next() < 0.8 ? 1 : next() < 0.5 ? 0 : -1,
        right: next() < 0.3 ? next() * 2 - 1 : 0,
        sprint: next() < 0.5,
        climb: next() < 0.15,
        descend: next() < 0.3,
        look: next() * 2 - 1.3,
        // Mostly at the way it was going: into the walls it faces.
        cameraYaw: next() < 0.7 ? yaw : yaw + (next() - 0.5) * Math.PI,
      });
    }
    const before = state;
    state = stepFlight(state, intent, collision, world.bounds, FIXED_DT);
    const bad = violation(state);
    if (bad) {
      const b = before.position;
      return `step ${i}: ${bad}; from ${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${b.z.toFixed(2)} speed ${before.speed.toFixed(1)} heading ${before.heading.toFixed(2)} pitch ${before.pitch.toFixed(2)} contact ${before.contact}; before ${violation(before)}`;
    }
    if (state.landed) {
      // Touching down hands over to the walker: it must be a spot the walker can stand on.
      const walker = touchdown(state, collision, createPlayer(collision, state.position.x, state.position.z));
      if (walker) {
        const [overlap] = collision.sweepCapsule(walker.position, walker.position, 0.35, 1.75);
        return overlap ? `step ${i}: landed inside a solid` : null;
      }
      state = { ...state, landed: false, phase: "cruise" };
    }
  }
  return null;
}

describe("FEAT-223 flight fuzz", () => {
  it("never ends inside a solid, below the terrain or outside the bounds, at every solid building", () => {
    const failures: string[] = [];
    let runs = 0;
    const solids = world.buildings.filter((b) => b.solid).filter((_, i) => i % EVERY === 0);
    solids.forEach((building, index) => {
      const next = random(index + 101);
      for (const start of approaches(world, collision, probe, building, 2, next)) {
        const low = next() * 25;
        const ground = collision.surfaceHeight(start.x, start.z);
        const state = {
          ...createFlight(collision, { x: start.x, y: ground + low, z: start.z }, start.yaw),
          phase: "cruise" as const,
          speed: 12 + next() * 28,
        };
        // A start inside an overhang of a landmark is not a place anyone takes off from.
        if (violation(state)) continue;
        runs++;
        const bad = flyRandom(state, start.yaw, next);
        if (bad) failures.push(`${building.id} (${start.x.toFixed(1)}, ${start.z.toFixed(1)}) yaw ${start.yaw.toFixed(2)}: ${bad}`);
      }
    });
    console.log(`flight fuzz: ${solids.length} buildings, ${runs} runs, ${runs * STEPS} steps, ${failures.length} failures`);
    expect(runs).toBeGreaterThan(solids.length / 2);
    expect(failures.slice(0, 15), `${failures.length} failures`).toEqual([]);
  }, 600_000);

  it("holds over a grid of positions and eight headings, low and high", () => {
    const failures: string[] = [];
    const { bounds } = world;
    let runs = 0;
    const next = random(77);
    for (let x = bounds.minX + GRID / 2; x < bounds.maxX; x += GRID) {
      for (let z = bounds.minZ + GRID / 2; z < bounds.maxZ; z += GRID) {
        const heading = Math.floor(next() * 8) * (Math.PI / 4);
        const state = {
          ...createFlight(collision, { x, y: collision.surfaceHeight(x, z) + 2 + next() * 40, z }, heading),
          phase: "cruise" as const,
          speed: 15 + next() * 25,
        };
        if (violation(state)) continue;
        runs++;
        const bad = flyRandom(state, heading, next);
        if (bad) failures.push(`(${x.toFixed(0)}, ${z.toFixed(0)}) heading ${heading.toFixed(2)}: ${bad}`);
      }
    }
    console.log(`flight grid: ${runs} runs, ${failures.length} failures`);
    expect(runs).toBeGreaterThan(100);
    expect(failures.slice(0, 15), `${failures.length} failures`).toEqual([]);
  }, 600_000);

  it("a safe landing from anywhere over the campus is a spot the walker can stand on", () => {
    const failures: string[] = [];
    const next = random(5);
    const { bounds } = world;
    let tried = 0;
    for (let i = 0; i < (FULL ? 400 : 60); i++) {
      const x = bounds.minX + next() * (bounds.maxX - bounds.minX);
      const z = bounds.minZ + next() * (bounds.maxZ - bounds.minZ);
      if (probe.wallDistance(x, z, 40) >= 40) continue;
      tried++;
      const base = createPlayer(collision, 0, 0);
      const spot = safeLanding(collision, bounds, base, { x, y: 100, z }, 0);
      if (spot === base) { failures.push(`no spot from ${x.toFixed(0)}, ${z.toFixed(0)}`); continue; }
      const [overlap] = collision.sweepCapsule(spot.position, spot.position, 0.35, 1.75);
      if (overlap || collision.waterAt(spot.position.x, spot.position.z)) failures.push(`bad spot from ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
    expect(tried).toBeGreaterThan(5);
    expect(failures).toEqual([]);
  }, 600_000);
});
