/** FEAT-214: mapped water is solid for walking, riding and sledding, from the shapes the layer draws. */
import { beforeAll, describe, expect, it } from "vitest";
import { closestOnSegment } from "../src/core/geometry2d.ts";
import { toLocal } from "../src/core/coords.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { DASH_CHECKPOINTS } from "../src/player/dash.ts";
import { RACK_STATIONS } from "../src/player/bikeRacks.ts";
import { createBike, stepBike } from "../src/player/bike.ts";
import { createPlayer, PLAYER, stepPlayer, teleportPlayer } from "../src/player/controller.ts";
import { SLED_SPOTS } from "../src/activities/spots.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { snapToWalkable } from "../src/ui/share/start.ts";
import { buildPlaces } from "../src/ui/wayfinding/places.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { WATER_FEATURES } from "../src/world/water.ts";
import type { WorldData } from "../src/world/types.ts";
import { distances } from "./reachability.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCampus } from "./robustness.ts";

const centroid = (points: number[]): [number, number] => {
  const n = points.length / 2;
  let x = 0;
  let z = 0;
  for (let i = 0; i < points.length; i += 2) [x, z] = [x + points[i]! / n, z + points[i + 1]! / n];
  return [x, z];
};

describe("solid mapped water", () => {
  let world: WorldData;
  let wet: FootprintCollision;
  let dry: FootprintCollision;
  const bares = WATER_FEATURES.find((f) => f.name === "Three Bares")!;
  const fountains = WATER_FEATURES.filter((f) => f.kind === "fountain");
  const stream = WATER_FEATURES.find((f) => f.kind === "stream" && f.points.length >= 4)!;
  beforeAll(async () => {
    world = await loadRealWorld();
    const { overrides } = gameCampus(world);
    wet = new FootprintCollision(world, overrides);
    dry = new FootprintCollision(world, overrides, { water: false });
  });

  const walk = (collision: FootprintCollision, x: number, z: number, yaw: number, seconds: number) => {
    let state = createPlayer(collision, x, z);
    const trail: { x: number; z: number }[] = [];
    for (let i = 0; i < seconds * 60; i++) {
      state = stepPlayer(state, { forward: 1, right: 0, sprint: false, jump: false, cameraYaw: yaw }, collision, world.bounds, FIXED_DT);
      trail.push({ x: state.position.x, z: state.position.z });
    }
    return trail;
  };

  it("reports water inside every mapped fountain and along the stream, and none just outside", () => {
    expect(fountains.length).toBeGreaterThanOrEqual(2);
    for (const f of fountains) {
      const [cx, cz] = centroid(f.points);
      expect(wet.waterAt(cx, cz), f.id).not.toBeNull();
      expect(dry.waterAt(cx, cz), "off switch").toBeNull();
    }
    for (let i = 0; i + 3 < stream.points.length; i += 2) {
      const [mx, mz] = [(stream.points[i]! + stream.points[i + 2]!) / 2, (stream.points[i + 1]! + stream.points[i + 3]!) / 2];
      // Where a mapped way crosses the stream it is a bridge or ford: dry on its centreline.
      const bridged = world.ways.some((w) => {
        for (let k = 0; k + 3 < w.points.length; k += 2) {
          const c = closestOnSegment(mx, mz, w.points[k]!, w.points[k + 1]!, w.points[k + 2]!, w.points[k + 3]!);
          if (Math.hypot(mx - c.x, mz - c.z) <= 1.2) return true;
        }
        return false;
      });
      if (bridged) expect(wet.waterAt(mx, mz), `stream segment ${i / 2} is bridged`).toBeNull();
      else expect(wet.waterAt(mx, mz), `stream segment ${i / 2}`).not.toBeNull();
    }
    expect(wet.waterAt(-90, -100)).toBeNull();
  });

  /** The walk runs for the time that covers this many metres at the walking pace. */
  const WALK_METRES = 25.6;

  it("stops a player walking into the Three Bares fountain at its edge", () => {
    const [cx, cz] = centroid(bares.points);
    const yaw = Math.PI / 2; // facing +x: from the west, through the middle
    const trail = walk(wet, cx - 14, cz, yaw, WALK_METRES / PLAYER.walkSpeed);
    expect(trail.some((p) => wet.waterAt(p.x, p.z)), "never in water").toBe(false);
    expect(trail.at(-1)!.x, "stopped on the west side").toBeLessThan(cx);
    // Same walk with no water: straight through.
    expect(walk(dry, cx - 14, cz, yaw, WALK_METRES / PLAYER.walkSpeed).at(-1)!.x).toBeGreaterThan(cx + 3);
  });

  it("does not let a player walk onto the stream", () => {
    // Walk at the middle of the stream's longest straight piece, from the side.
    const p = WATER_FEATURES.filter((f) => f.kind === "stream").flatMap((f) =>
      Array.from({ length: f.points.length / 2 - 1 }, (_, i) => f.points.slice(i * 2, i * 2 + 4)));
    const [ax, az, bx, bz] = p.sort((u, v) => Math.hypot(v[2]! - v[0]!, v[3]! - v[1]!) - Math.hypot(u[2]! - u[0]!, u[3]! - u[1]!))[0]!;
    const [mx, mz] = [(ax! + bx!) / 2, (az! + bz!) / 2];
    const length = Math.hypot(bx! - ax!, bz! - az!);
    const [nx, nz] = [-(bz! - az!) / length, (bx! - ax!) / length];
    const yaw = Math.atan2(-nx, nz);
    const start = [mx + nx * 3, mz + nz * 3] as const;
    expect(wet.waterAt(...start)).toBeNull();
    const trail = walk(wet, start[0], start[1], yaw, 6.4 / PLAYER.walkSpeed);
    expect(trail.some((q) => wet.waterAt(q.x, q.z)), "never in water").toBe(false);
    expect(walk(dry, start[0], start[1], yaw, 6.4 / PLAYER.walkSpeed).some((q) => wet.waterAt(q.x, q.z)), "without it the walk wades in").toBe(true);
  });

  it("pushes a player who is already in the water out to the nearest shore, never trapped", () => {
    const [cx, cz] = centroid(bares.points);
    for (const [dx, dz] of [[0, 0], [2, 1], [-3, 0.5], [0, -2]] as const) {
      let state = createPlayer(wet, cx + dx, cz + dz);
      expect(wet.waterAt(state.position.x, state.position.z)).not.toBeNull();
      for (let i = 0; i < 90; i++) {
        state = stepPlayer(state, { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 }, wet, world.bounds, FIXED_DT);
      }
      expect(wet.waterAt(state.position.x, state.position.z), `from ${dx},${dz}`).toBeNull();
      expect(Math.hypot(state.position.x - cx, state.position.z - cz)).toBeLessThan(10);
    }
  });

  it("moves a teleport into the water to the nearest dry point", () => {
    const [cx, cz] = centroid(bares.points);
    const base = createPlayer(wet, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const placed = teleportPlayer(base, cx, cz, wet, world.bounds);
    expect(placed).not.toBe(base);
    expect(wet.waterAt(placed.position.x, placed.position.z)).toBeNull();
    expect(Math.hypot(placed.position.x - cx, placed.position.z - cz)).toBeLessThan(12);
    const snapped = snapToWalkable(wet, world.bounds, base, cx, cz);
    expect(snapped).not.toBeNull();
    expect(wet.waterAt(snapped!.x, snapped!.z)).toBeNull();
  });

  it("stops a bike at the Three Bares, and lifts one that starts in the water out", () => {
    const [cx, cz] = centroid(bares.points);
    // Heading +x (yaw pi/2) from the west.
    let bike = createBike(wet, cx - 16, cz, Math.PI / 2);
    for (let i = 0; i < 60 * 10; i++) {
      bike = stepBike(bike, { drive: 1, steer: 0, hop: false, sprint: true }, wet, world.bounds, FIXED_DT);
      expect(bike.inWater, "wheels never in water").toBe(false);
    }
    expect(bike.position.x).toBeLessThan(cx);
    expect(bike.speed).toBeLessThan(1);

    let stuck = createBike(wet, cx, cz, 0);
    for (let i = 0; i < 120; i++) stuck = stepBike(stuck, { drive: 0, steer: 0, hop: false }, wet, world.bounds, FIXED_DT);
    expect(wet.waterAt(stuck.position.x, stuck.position.z)).toBeNull();
    expect(stuck.inWater).toBe(false);
  });

  it("keeps the spawn, every Campus Dash checkpoint, sled start, bike rack and named place reachable with water on", () => {
    const before = distances(dry, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const after = distances(wet, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const near = (reach: (x: number, z: number) => number, x: number, z: number): [number, number] | null => {
      for (let r = 0; r <= 3; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const cx = Math.round(x) + dx;
            const cz = Math.round(z) + dz;
            if (reach(cx, cz) >= 0) return [cx, cz];
          }
        }
      }
      return null;
    };
    const places: [string, number, number][] = [
      ...DASH_CHECKPOINTS.map((c): [string, number, number] => { const p = toLocal({ lat: c.lat, lon: c.lon }); return [c.id, p.x, p.z]; }),
      ...SLED_SPOTS.map((s): [string, number, number] => [`sled ${s.id}`, s.x, s.z]),
      ...RACK_STATIONS.map((r): [string, number, number] => [`rack ${r.id}`, r.x, r.z]),
    ];
    for (const [name, x, z] of places) {
      const cell = near(before, x, z);
      expect(cell, `${name} reachable with no water`).not.toBeNull();
      expect(after(cell![0], cell![1]), name).toBeGreaterThanOrEqual(0);
      expect(wet.waterAt(x, z), `${name} is not in water`).toBeNull();
    }
    const lost: string[] = [];
    for (const place of buildPlaces(world)) {
      let b = Infinity;
      let a = Infinity;
      for (const ring of place.rings) {
        for (let i = 0; i < ring.length; i += 2) {
          for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]] as const) {
            const x = Math.round(ring[i]! + dx);
            const z = Math.round(ring[i + 1]! + dz);
            if (x < world.bounds.minX || x > world.bounds.maxX || z < world.bounds.minZ || z > world.bounds.maxZ) continue;
            if (before(x, z) >= 0) b = Math.min(b, before(x, z));
            if (after(x, z) >= 0) a = Math.min(a, after(x, z));
          }
        }
      }
      if (b < Infinity && (a === Infinity || a - b > 100)) lost.push(place.name);
    }
    expect(lost).toEqual([]);
    // Water must not shut off dry ground the player could reach without it.
    const { minX, minZ, maxX, maxZ } = world.bounds;
    let reachable = 0;
    let cut = 0;
    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        if (before(x, z) < 0 || wet.waterAt(x, z)) continue;
        reachable++;
        if (after(x, z) < 0) cut++;
      }
    }
    expect(cut / reachable).toBeLessThan(0.002);
  }, 240_000);
});
