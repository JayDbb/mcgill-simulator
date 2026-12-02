/** The sky layer is seeded, stays out of the playable area and matches its haze to the horizon. */
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import type { LookContext } from "../src/render/layer.ts";
import { HAZE, sky } from "../src/render/layers/sky.ts";
import {
  backdrop, ridgeHeight, towers, WINDOW_STANDOFF, type BackdropInput, type Rect,
} from "../src/render/layers/skyBackdrop.ts";
import { CLOUD_MAP, cloudMap } from "../src/render/layers/skyClouds.ts";
import { seeded, valueNoise } from "../src/render/layers/skyNoise.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { CAMERA_FAR } from "../src/render/cameraFar.ts";


let world: WorldData;
let rect: Rect;
let input: BackdropInput;

beforeAll(async () => {
  world = await loadRealWorld();
  const { minX, minZ, cellSize, cols, rows } = world.terrain;
  rect = { minX, minZ, maxX: minX + (cols - 1) * cellSize, maxZ: minZ + (rows - 1) * cellSize };
  input = { rect, edgeHeight: (x, z) => sampleTerrain(world.terrain, x, z) };
});

describe("seeded noise", () => {
  it("repeats for a seed and differs between seeds", () => {
    const draw = (seed: number): number[] => {
      const random = seeded(seed);
      return Array.from({ length: 8 }, random);
    };
    expect(draw(7)).toEqual(draw(7));
    expect(draw(7)).not.toEqual(draw(8));
    expect(draw(7).every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it("wraps along x at the given period", () => {
    for (const y of [0.3, 2.7, 5.1]) {
      expect(valueNoise(11.25, y, 3, 11)).toBeCloseTo(valueNoise(0.25, y, 3, 11), 12);
    }
  });
});

describe("cloud map", () => {
  it("is deterministic and depends on the seed", () => {
    expect(Buffer.from(cloudMap()).equals(Buffer.from(cloudMap()))).toBe(true);
    expect(Buffer.from(cloudMap()).equals(Buffer.from(cloudMap(CLOUD_MAP.seed + 1)))).toBe(false);
  });

  it("uses flat levels, leaves most of the sky open and clears the top", () => {
    const data = cloudMap();
    const body = data.filter((_, i) => i % 4 === 0);
    expect(new Set(body)).toEqual(new Set([0, 128, 255]));
    const cover = body.filter((v) => v > 0).length / body.length;
    expect(cover).toBeGreaterThan(0.1);
    expect(cover).toBeLessThan(0.55);
    expect(body.subarray(body.length - CLOUD_MAP.width).every((v) => v === 0)).toBe(true);
  });
});

describe("backdrop", () => {
  it("builds the same triangles every time", () => {
    const a = backdrop(input);
    const b = backdrop(input);
    expect(Buffer.from(a.positions.buffer).equals(Buffer.from(b.positions.buffer))).toBe(true);
    expect(Buffer.from(a.colors.buffer).equals(Buffer.from(b.colors.buffer))).toBe(true);
    expect(a.positions.length).toBe(a.colors.length);
    expect(a.positions.length % 9).toBe(0);
    expect(a.positions.every(Number.isFinite)).toBe(true);
    expect(a.positions.length / 9).toBeLessThan(80_000);
  });

  it("stays outside the terrain, so it cannot hide or z-fight playable ground", () => {
    const { positions } = backdrop(input);
    const slack = 0.01;
    const inside = (x: number, z: number): boolean =>
      x > rect.minX + slack && x < rect.maxX - slack && z > rect.minZ + slack && z < rect.maxZ - slack;
    let intrusions = 0;
    for (let i = 0; i < positions.length; i += 9) {
      const xs = [positions[i]!, positions[i + 3]!, positions[i + 6]!];
      const zs = [positions[i + 2]!, positions[i + 5]!, positions[i + 8]!];
      // Corners, edge midpoints and the centre.
      const weights = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]];
      for (const w of weights) {
        const x = w[0]! * xs[0]! + w[1]! * xs[1]! + w[2]! * xs[2]!;
        const z = w[0]! * zs[0]! + w[1]! * zs[1]! + w[2]! * zs[2]!;
        if (inside(x, z)) intrusions++;
      }
    }
    expect(intrusions).toBe(0);
  });

  it("is within the camera far plane from every corner of the playable bounds, on the ground and up to flight height", () => {
    const { positions } = backdrop(input);
    const { minX, minZ, maxX, maxZ } = world.bounds;
    // Flight reaches 400 m above the ground (FLIGHT in src/player/flight.ts); the camera rides a little higher.
    const MARGIN = 50;
    const worst: string[] = [];
    for (const altitude of [0, 200, 400]) {
      let farthest = 0;
      for (const x of [minX, maxX]) {
        for (const z of [minZ, maxZ]) {
          const y = sampleTerrain(world.terrain, x, z) + 2 + altitude;
          for (let i = 0; i < positions.length; i += 3) {
            farthest = Math.max(farthest, Math.hypot(positions[i]! - x, positions[i + 1]! - y, positions[i + 2]! - z));
          }
        }
      }
      worst.push(`${altitude} m: ${farthest.toFixed(0)}`);
      expect(farthest, `farthest backdrop point at ${altitude} m (${worst.join(", ")})`).toBeLessThan(CAMERA_FAR - MARGIN);
    }
  });

  it("raises the mountain west and north-west, with the cross near the top of it", () => {
    expect(ridgeHeight(302)).toBeGreaterThan(300);
    expect(ridgeHeight(270)).toBeGreaterThan(200);
    for (const flat of [90, 135, 180]) expect(ridgeHeight(flat)).toBeLessThan(0);
    const { cross, positions } = backdrop(input);
    expect(cross.x).toBeLessThan(rect.minX);
    expect(cross.z).toBeLessThan(0);
    let highest = -Infinity;
    for (let i = 1; i < positions.length; i += 3) highest = Math.max(highest, positions[i]!);
    expect(cross.y).toBeGreaterThan(highest - 80);
  });

  it("puts the skyline south and east, clear of the terrain", () => {
    const list = towers(rect);
    expect(list).toEqual(towers(rect));
    expect(list.length).toBeGreaterThan(40);
    for (const t of list) {
      const south = t.z - t.depth / 2 - WINDOW_STANDOFF > rect.maxZ;
      const east = t.x - t.width / 2 - WINDOW_STANDOFF > rect.maxX;
      expect(south || east).toBe(true);
    }
  });
});

describe("sky layer", () => {
  const create = async () => {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight();
    sun.name = "sun";
    scene.add(sun);
    const layer = await sky({ scene, world } as LookContext);
    const meshes = scene.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
    return { scene, layer, meshes };
  };

  it("adds two single-material meshes, so two draw calls", async () => {
    const { meshes } = await create();
    expect(meshes.map((m) => m.name)).toEqual(["sky", "backdrop"]);
    expect(meshes.every((m) => !Array.isArray(m.material) && m.geometry.groups.length <= 6)).toBe(true);
  });

  it("matches fog and background to the sky's horizon colour", async () => {
    const { scene, meshes } = await create();
    const uniforms = (meshes[0]!.material as THREE.ShaderMaterial).uniforms;
    const horizon = uniforms.uHaze!.value as THREE.Color;
    expect((scene.fog as THREE.Fog).color.getHex()).toBe(horizon.getHex());
    expect((scene.background as THREE.Color).getHex()).toBe(horizon.getHex());
    expect(horizon.getHex()).toBe(new THREE.Color(HAZE.color).getHex());
  });

  it("drifts the clouds slowly", async () => {
    const { layer, meshes } = await create();
    const drift = (meshes[0]!.material as THREE.ShaderMaterial).uniforms.uDrift!;
    layer.update!({ dt: 1, elapsed: 1, focus: { x: 0, y: 0, z: 0 } });
    // Under one cloud texel per second.
    expect(drift.value).toBeGreaterThan(0);
    expect(drift.value as number).toBeLessThan(1 / CLOUD_MAP.width);
  });
});
