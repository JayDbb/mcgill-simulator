/** TEST-504.3: the Explore camera's near plane against walls and slopes on the real pack. */
import { PerspectiveCamera, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { EXPLORE, OrbitCamera } from "../src/camera/orbit.ts";

import { FootprintCollision } from "../src/world/collision.ts";
import { terrainGradient } from "../src/world/terrain.ts";
import type { Vec3, WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCampus, approaches, FULL, random, solidProbe, standable, type SolidProbe } from "./robustness.ts";

const SAMPLES = FULL ? 150_000 : 6_000;

let world: WorldData;
let collision: FootprintCollision;
let probe: SolidProbe;
beforeAll(async () => {
  const pack = await loadRealWorld();
  // Landmarks stand in for their footprints, as in the game.
  const campus = gameCampus(pack);
  world = campus.drawn;
  collision = new FootprintCollision(pack, campus.overrides);
  probe = solidProbe(world);
});

/** What the near plane cuts into at this view, using Three.js's own projection. */
function clipping(camera: PerspectiveCamera, eye: Vec3, target: Vec3): string | null {
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  if (collision.solidAt(eye.x, eye.y, eye.z)) return "eye inside a building";
  // Corners, edge midpoints and centre of the near plane.
  for (const u of [-1, 0, 1]) {
    for (const v of [-1, 0, 1]) {
      const p = new Vector3(u, v, -1).unproject(camera);
      if (collision.solidAt(p.x, p.y, p.z)) return `near plane (${u},${v}) inside a building`;
      const depth = collision.terrainHeight(p.x, p.z) - p.y;
      if (depth > 0) return `near plane (${u},${v}) ${depth.toFixed(3)} m below ground`;
    }
  }
  return null;
}

function sweep(name: string, seed: number, count: number, feet: (next: () => number) => Vec3): void {
  const next = random(seed);
  const failures: string[] = [];
  const kinds = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    const at = feet(next);
    const orbit = new OrbitCamera(next() * Math.PI * 2);
    orbit.pitch = -0.35 + next() * 1.7;
    orbit.zoom = 0.55 * (4 / 0.55) ** next();
    const aspect = [0.46, 1, 16 / 9, 2.4][Math.floor(next() * 4)]!;
    const camera = new PerspectiveCamera(EXPLORE.fov, aspect, EXPLORE.near, 2000);
    const { eye, target } = orbit.place(at, collision, aspect);
    const why = clipping(camera, eye, target);
    if (!why) continue;
    const kind = why.replace(/\(.*\)|[\d.]+ m /g, "");
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    failures.push(`${why}: feet ${at.x.toFixed(2)},${at.y.toFixed(2)},${at.z.toFixed(2)} yaw ${orbit.yaw.toFixed(3)} pitch ${orbit.pitch.toFixed(3)} zoom ${orbit.zoom.toFixed(2)} aspect ${aspect.toFixed(2)}`);
  }
  console.log(`camera ${name}: ${count} views, ${failures.length} clipping ${JSON.stringify([...kinds])}`);
  expect(failures.slice(0, 10), `${failures.length} clipping views`).toEqual([]);
}

/** Feet height: usually on the ground or a landmark floor, sometimes anywhere in a jump. */
const standing = (x: number, z: number, next: () => number): Vec3 =>
  ({ x, y: collision.surfaceHeight(x, z) + (next() < 0.2 ? next() * 1.7 : 0), z });

describe("TEST-504.3 camera clipping fuzz", () => {
  it("keeps the shifted near plane clear beside Redpath Hall", () => {
    const x = -158.6092831183889;
    const z = 8.004717571500962;
    const orbit = new OrbitCamera(Math.PI);
    orbit.swapShoulder();
    orbit.swapShoulder();
    const aspect = 16 / 9;
    const camera = new PerspectiveCamera(orbit.fov(aspect), aspect, EXPLORE.near, 2000);
    const { eye, target } = orbit.place({ x, y: collision.surfaceHeight(x, z), z }, collision, aspect);
    expect(clipping(camera, eye, target)).toBeNull();
  });

  it("keeps the near plane clear with the player close to walls", () => {
    const spots = world.buildings.filter((b) => b.solid)
      .flatMap((b, i) => approaches(world, collision, probe, b, 6, random(i + 7)).map((a) => ({ a, building: b })));
    sweep("near walls", 11, SAMPLES, (next) => {
      const { a } = spots[Math.floor(next() * spots.length)]!;
      // Slide from the approach point up to touching the wall.
      let { x, z } = a;
      const dx = Math.sin(a.yaw) * 0.05;
      const dz = -Math.cos(a.yaw) * 0.05;
      for (let k = Math.floor(next() * 30); k > 0 && standable(x + dx, z + dz, world, probe); k--) {
        x += dx;
        z += dz;
      }
      return standing(x, z, next);
    });
  }, 600_000);

  it("keeps the near plane clear on slopes", () => {
    const { minX, minZ, cellSize, cols, rows } = world.terrain;
    const slopes: [number, number][] = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const x = minX + (c + 0.5) * cellSize;
        const z = minZ + (r + 0.5) * cellSize;
        const g = terrainGradient(world.terrain, x, z);
        if (Math.hypot(g.x, g.z) > 0.3 && standable(x, z, world, probe)) slopes.push([x, z]);
      }
    }
    expect(slopes.length).toBeGreaterThan(1000);
    sweep("on slopes", 23, SAMPLES, (next) => {
      const [x, z] = slopes[Math.floor(next() * slopes.length)]!;
      const px = x + (next() - 0.5) * cellSize;
      const pz = z + (next() - 0.5) * cellSize;
      return standable(px, pz, world, probe) ? standing(px, pz, next) : standing(x, z, next);
    });
  }, 600_000);

});
