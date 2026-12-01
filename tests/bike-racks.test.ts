/** Bike racks: checked against the real campus, so none blocks a path or traps a rider. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type * as THREE from "three";
import { closestOnSegment } from "../src/core/geometry2d.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createBikeRackView } from "../src/life/bikeRackView.ts";
import { bikeFits, stepBike } from "../src/player/bike.ts";
import {
  nearestRackBike, RACK, RACK_SLOTS, RACK_STATIONS, rackPosts, stationPoint, takeRackBike,
} from "../src/player/bikeRacks.ts";
import { createPlayer, PLAYER, teleportPlayer } from "../src/player/controller.ts";
import { dismountBike, mountBike } from "../src/player/ride.ts";
import { stairTreads } from "../src/render/layers/ground/build.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import type { PropsFile } from "../src/render/props/schema.ts";
import { solidPosts } from "../src/render/props/scene.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { WorldData } from "../src/world/types.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

let world: WorldData;
/** The campus as it plays: walls, landmarks and props, then the racks on top. */
let campus: PropCollision;
let bare: PropCollision;

beforeAll(async () => {
  world = await loadRealWorld();
  const props = JSON.parse(readFileSync("public/data/props.json", "utf8")) as PropsFile;
  const landmarks = buildLandmarks(world);
  const base = new FootprintCollision(world, { ...landmarks, treads: stairTreads(world, landmarks.solids) });
  bare = new PropCollision(base);
  bare.setPosts(solidPosts(props, base));
  campus = new PropCollision(base);
  campus.addFixedPosts(rackPosts(base));
  // The props load after the racks are placed, and must not remove them.
  campus.setPosts(solidPosts(props, base));
}, 60_000);

const wayDistance = (x: number, z: number, kinds: string[]): number => Math.min(...world.ways
  .filter((way) => kinds.includes(way.kind))
  .flatMap((way) => Array.from({ length: way.points.length / 2 - 1 }, (_, i) => {
    const [ax, az, bx, bz] = way.points.subarray(i * 2, i * 2 + 4);
    const near = closestOnSegment(x, z, ax!, az!, bx!, bz!);
    return Math.hypot(x - near.x, z - near.z);
  })));

describe("bike racks", () => {
  it("stand beside campus paths, not on them, and clear of the spawn", () => {
    expect(RACK_STATIONS.length).toBeGreaterThanOrEqual(4);
    for (const station of RACK_STATIONS) {
      expect(wayDistance(station.x, station.z, ["path"]), station.id).toBeLessThan(3.5);
      const half = (RACK.slots * RACK.spacing) / 2;
      for (const right of [-half, 0, half]) {
        for (const forward of [-0.9, 0, RACK.rail]) {
          const { x, z } = stationPoint(station, right, forward);
          expect(wayDistance(x, z, ["path", "steps"]), `${station.id} blocks a path`).toBeGreaterThan(1);
          expect(wayDistance(x, z, ["road"]), `${station.id} is in a road`).toBeGreaterThan(4);
        }
      }
      // Far enough that the spawn view draws no rack.
      expect(Math.hypot(station.x - PLAY_SPAWN.x, station.z - PLAY_SPAWN.z)).toBeGreaterThan(75);
    }
  });

  it("do not overlap walls, props, steep ground or each other's bikes", () => {
    for (const slot of RACK_SLOTS) {
      const position = { x: slot.x, y: campus.terrainHeight(slot.x, slot.z), z: slot.z };
      expect(bikeFits(bare, position, slot.heading), slot.id).toBe(true);
      expect(campus.steepUphill(slot.x, slot.z), slot.id).toBeNull();
    }
  });

  it("let a rider on foot take a bike, roll out and step off again", () => {
    for (const slot of RACK_SLOTS) {
      const bike = takeRackBike(campus, slot);
      expect(bikeFits(campus, bike.position, bike.yaw), slot.id).toBe(true);
      // Stand behind the parked bike, on the path side.
      const station = RACK_STATIONS.find((s) => slot.id.startsWith(s.id))!;
      const x = slot.x - Math.sin(station.heading) * 1.3;
      const z = slot.z + Math.cos(station.heading) * 1.3;
      const player = createPlayer(campus, x, z);
      expect(nearestRackBike(player, null, campus), slot.id).not.toBeNull();
      const mounted = mountBike(player, bike, campus)!;
      expect(mounted, slot.id).not.toBeNull();
      let ridden = mounted.bike;
      for (let i = 0; i < 60; i++) ridden = stepBike(ridden, { drive: 1, steer: 0, hop: false }, campus, world.bounds, FIXED_DT);
      expect(Math.hypot(ridden.position.x - slot.x, ridden.position.z - slot.z), `${slot.id} cannot leave`).toBeGreaterThan(0.8);
      const off = dismountBike(mounted.player, mounted.bike, campus)!;
      const feet = off.player.position;
      expect(campus.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height), slot.id).toHaveLength(0);
    }
  });

  it("are on ground that connects to the rest of the campus, never in a closed pocket", () => {
    // Teleport refuses ground that is walled in, so it must accept the spot behind every rack.
    for (const station of RACK_STATIONS) {
      const { x, z } = stationPoint(station, 0, -2);
      const from = createPlayer(campus, PLAY_SPAWN.x, PLAY_SPAWN.z);
      expect(teleportPlayer(from, x, z, campus, world.bounds), station.id).not.toBe(from);
    }
  });

  it("stop walkers at the rail", () => {
    const station = RACK_STATIONS[0]!;
    const at = (forward: number) => {
      const { x, z } = stationPoint(station, 0.37, forward);
      return { x, y: campus.terrainHeight(x, z), z };
    };
    expect(campus.sweepCapsule(at(0.2), at(2), PLAYER.radius, PLAYER.height).length).toBeGreaterThan(0);
  });

  it("offer only bikes that are there, in reach and not behind a wall", () => {
    const slot = RACK_SLOTS[0]!;
    const open = new FootprintCollision(flatWorld());
    const beside = createPlayer(open, 0, 0);
    // A metre behind the first bike, on the path side.
    const behind = (m: number) => ({ x: slot.x - Math.sin(slot.heading) * m, z: slot.z + Math.cos(slot.heading) * m });
    const near = { ...beside, position: { ...behind(1), y: 0 } };
    expect(nearestRackBike(near, null, open)!.slot.id).toBe(slot.id);
    expect(nearestRackBike(near, slot.id, open)?.slot.id).not.toBe(slot.id);
    expect(nearestRackBike({ ...near, mode: "air" }, null, open)).toBeNull();
    expect(nearestRackBike(beside, null, open)).toBeNull();
    const mid = behind(0.5);
    const walled = new FootprintCollision(flatWorld([box("wall", mid.x - 0.15, mid.z - 0.15, mid.x + 0.15, mid.z + 0.15)]));
    expect(nearestRackBike(near, null, walled)?.slot.id).not.toBe(slot.id);
  });

  it("draws two instanced meshes near a rack, one bike fewer once one is taken, nothing far away", () => {
    const view = createBikeRackView(campus);
    const [racks, bikes] = view.root.children as THREE.InstancedMesh[];
    const station = RACK_STATIONS[0]!;
    view.sync(null, station);
    expect(racks!.visible).toBe(true);
    const full = bikes!.count;
    expect(full).toBeGreaterThanOrEqual(RACK.slots);
    view.sync(`${station.id}-1`, station);
    expect(bikes!.count).toBe(full - 1);
    view.sync(null, PLAY_SPAWN);
    expect(view.root.children.every((child) => !child.visible)).toBe(true);
  });
});
