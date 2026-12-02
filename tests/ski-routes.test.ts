/** Ski starts on the real campus: clear, long enough, off the roads, and reachable on foot with barriers and water on. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { createSki, NO_INTENT, stepSki } from "../src/activities/ski.ts";
import { nearestSkiSpot, SKI_SPOTS, skiSignPosition } from "../src/activities/skiSpots.ts";
import { SLED_SPOTS } from "../src/activities/spots.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { closestOnSegment } from "../src/core/geometry2d.ts";
import { createPlayer, PLAYER, teleportPlayer } from "../src/player/controller.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { solidPosts } from "../src/render/props/scene.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { distances } from "./reachability.ts";
import { gameCampus } from "./robustness.ts";

describe("ski spots on the real campus", () => {
  let world: WorldData;
  let collision: PropCollision<FootprintCollision>;
  beforeAll(async () => {
    world = await loadRealWorld();
    collision = new PropCollision(new FootprintCollision(world, buildLandmarks(world)));
    collision.setPosts(solidPosts(JSON.parse(readFileSync("public/data/props.json", "utf8")), collision));
  });

  it("has downhill and cross-country starts, away from the sled spots, with unique ids", () => {
    expect(new Set(SKI_SPOTS.map((s) => s.id)).size).toBe(SKI_SPOTS.length);
    expect(SKI_SPOTS.some((s) => s.kind === "downhill")).toBe(true);
    expect(SKI_SPOTS.some((s) => s.kind === "crossCountry")).toBe(true);
    for (const spot of SKI_SPOTS) for (const sled of SLED_SPOTS) expect(Math.hypot(spot.x - sled.x, spot.z - sled.z)).toBeGreaterThan(15);
    for (const spot of SKI_SPOTS) expect(nearestSkiSpot(spot.x, spot.z)?.id).toBe(spot.id);
  });

  it.each(SKI_SPOTS)("$id is a clear run that ends by itself", (spot) => {
    const walker = createPlayer(collision, 0, 0, 0);
    expect(teleportPlayer(walker, spot.x, spot.z, collision, world.bounds)).not.toBe(walker);
    const sign = skiSignPosition(spot);
    expect(collision.base.solidAt(sign.x, collision.terrainHeight(sign.x, sign.z) + 1, sign.z)).toBe(false);

    const downhill = spot.kind === "downhill";
    let ski = createSki(collision, spot.x, spot.z, spot.yaw, spot.kind);
    const top = ski.position.y;
    let steps = 0;
    let roadAtStart = Infinity;
    for (const way of world.ways) {
      if (way.kind !== "road") continue;
      const p = way.points;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const near = closestOnSegment(spot.x, spot.z, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!);
        roadAtStart = Math.min(roadAtStart, Math.hypot(spot.x - near.x, spot.z - near.z));
      }
    }
    // Straight down the fall line with no steering, or poling straight along: clean for 120 m, or until it stops.
    const reach = downhill ? 120 : 60;
    do {
      ski = stepSki(ski, { ...NO_INTENT, start: true, hold: !downhill }, collision, world.bounds, FIXED_DT);
      expect(ski.bump, `step ${steps} at ${ski.position.x.toFixed(1)},${ski.position.z.toFixed(1)} after ${ski.distance.toFixed(0)} m`).toBeNull();
    } while (++steps < 40 / FIXED_DT && ski.distance < reach && (steps < 60 || !ski.held));
    expect(roadAtStart).toBeGreaterThan(5);
    expect(ski.distance).toBeGreaterThan(downhill ? 50 : 55);
    if (downhill) {
      expect(ski.topSpeed * 3.6).toBeGreaterThan(15);
      expect(top - ski.position.y).toBeGreaterThan(2.5);
    } else {
      // Gentle ground: the poles carry it, the terrain does not.
      expect(Math.abs(top - ski.position.y)).toBeLessThan(2);
    }
    // Getting off wherever it ends must not leave the walker stuck in something.
    expect(collision.sweepCapsule(ski.position, ski.position, PLAYER.radius, PLAYER.height)).toEqual([]);
  }, 60_000);

  it("keeps every start reachable on foot from the spawn with fences, walls and water on", () => {
    const { overrides } = gameCampus(world);
    const walled = new FootprintCollision(world, overrides);
    const open = new FootprintCollision(world, overrides, { barriers: false, water: false });
    const after = distances(walled, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const before = distances(open, world, PLAY_SPAWN.x, PLAY_SPAWN.z);
    const lost: string[] = [];
    for (const spot of SKI_SPOTS) {
      let best: [number, number] | null = null;
      let bestDistance = Infinity;
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          const x = Math.round(spot.x) + dx;
          const z = Math.round(spot.z) + dz;
          const d = Math.hypot(x - spot.x, z - spot.z);
          if (d <= 3 && d < bestDistance && after(x, z) >= 0) [best, bestDistance] = [[x, z], d];
        }
      }
      if (!best) lost.push(`${spot.id} (${before(Math.round(spot.x), Math.round(spot.z)) >= 0 ? "closed in by barriers or water" : "unreachable even with none"})`);
    }
    expect(lost).toEqual([]);
  }, 180_000);
});
