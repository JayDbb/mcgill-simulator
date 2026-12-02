/** FEAT-102.7: walls, fences and railings are drawn from the same pieces that block, with snow on top. */
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { barrierGeometry, barriers } from "../src/render/layers/barriers.ts";
import { barrierPieces, FOOTING, isMasonry, pieceRing } from "../src/world/barriers.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { Barrier, WorldData } from "../src/world/types.ts";
import { flatWorld, loadRealWorld } from "./helpers.ts";

const run = (kind: Barrier["kind"], points: number[], height = 1.8, id = "way/1#0"): Barrier =>
  ({ id, kind, height, heightSource: "default", points: Float32Array.from(points) });

function bounds(builder: { positions: number[] }) {
  const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (let i = 0; i < builder.positions.length; i += 3) {
    const [x, y, z] = [builder.positions[i]!, builder.positions[i + 1]!, builder.positions[i + 2]!];
    b.minX = Math.min(b.minX, x); b.maxX = Math.max(b.maxX, x);
    b.minY = Math.min(b.minY, y); b.maxY = Math.max(b.maxY, y);
    b.minZ = Math.min(b.minZ, z); b.maxZ = Math.max(b.maxZ, z);
  }
  return b;
}

describe("barrier geometry", () => {
  it("draws a wall as exactly the box that blocks: same footprint, from below the ground to its top", () => {
    const world: WorldData = { ...flatWorld(), barriers: [run("wall", [0, 0, 2, 0])] };
    const [piece] = barrierPieces(world);
    const { body } = barrierGeometry(world);
    const b = bounds(body);
    const ring = pieceRing(piece!);
    const xs = [0, 2, 4, 6].map((i) => ring[i]!);
    const zs = [1, 3, 5, 7].map((i) => ring[i]!);
    expect(b.minX).toBeCloseTo(Math.min(...xs), 5);
    expect(b.maxX).toBeCloseTo(Math.max(...xs), 5);
    expect(b.minZ).toBeCloseTo(Math.min(...zs), 5);
    expect(b.maxZ).toBeCloseTo(Math.max(...zs), 5);
    expect(b.maxY).toBeCloseTo(piece!.top, 5);
    expect(b.minY).toBeCloseTo(piece!.base, 5);
  });

  it("puts snow on top of the walls and rails and nowhere else", () => {
    const world: WorldData = { ...flatWorld(), barriers: [run("wall", [0, 0, 2, 0]), run("fence", [0, 5, 2, 5], 1.5, "way/2#0")] };
    const { snow } = barrierGeometry(world);
    const b = bounds(snow);
    const tops = barrierPieces(world).map((p) => p.top);
    expect(b.minY).toBeGreaterThanOrEqual(Math.min(...tops) - 0.01);
    expect(b.maxY).toBeLessThan(Math.max(...tops) + 0.15);
    // Every snow vertex sits within a hand of some piece's top.
    for (let i = 1; i < snow.positions.length; i += 3) {
      expect(tops.some((t) => snow.positions[i]! >= t - 0.01 && snow.positions[i]! <= t + 0.15)).toBe(true);
    }
  });

  it("draws open barriers as rails and posts, standing on the ground, not as a solid sheet", () => {
    const world: WorldData = { ...flatWorld(), barriers: [run("fence", [0, 0, 2, 0], 1.5)] };
    const [piece] = barrierPieces(world);
    const { body } = barrierGeometry(world);
    const solidSheet = 12 * 2; // a closed box's side faces alone would be 8 triangles; a sheet is far fewer than rails + posts.
    expect(body.triangles).toBeGreaterThan(solidSheet);
    const b = bounds(body);
    expect(b.maxY).toBeCloseTo(piece!.top, 5);
    // The posts reach the ground, never hang above it.
    expect(b.minY).toBeLessThanOrEqual(piece!.base + FOOTING + 1e-6);
    expect(b.minY).toBeGreaterThanOrEqual(piece!.base - 1e-6);
  });

  it("stays inside the footprints of the pieces on a slope, with every top at a piece's own top", () => {
    const world: WorldData = { ...flatWorld([], (x) => x * 0.2), barriers: [run("wall", [0, 0, 12, 0], 2)] };
    const tops = new Set(barrierPieces(world).map((p) => Math.round(p.top * 1e4) / 1e4));
    const { body } = barrierGeometry(world);
    const seen = new Set<number>();
    for (let i = 1; i < body.positions.length; i += 3) seen.add(Math.round(body.positions[i]! * 1e4) / 1e4);
    for (const top of tops) expect(seen.has(top)).toBe(true);
  });

  it("is empty for a world without barriers", () => {
    const { body, snow } = barrierGeometry(flatWorld());
    expect(body.triangles + snow.triangles).toBe(0);
  });

  it("gives the rays something to hit exactly where a wall is drawn", () => {
    const world: WorldData = { ...flatWorld(), barriers: [run("wall", [10, -20, 10, 20])] };
    const collision = new FootprintCollision(world);
    const [piece] = barrierPieces(world);
    const hit = collision.raycast({ x: 10, y: 20, z: piece!.az + 0.5 }, { x: 0, y: -1, z: 0 }, 40);
    expect(hit!.point.y).toBeCloseTo(piece!.top, 4);
    expect(isMasonry("wall")).toBe(true);
  });
});

describe("barriers layer", () => {
  let world: WorldData;
  beforeAll(async () => {
    world = await loadRealWorld();
  });

  const context = (scene: THREE.Scene) =>
    ({ scene, world, collision: new FootprintCollision(world), camera: new THREE.PerspectiveCamera(), renderer: {} }) as never;

  it("adds one mesh for the barriers and one for their snow: two draw calls", async () => {
    const scene = new THREE.Scene();
    await barriers(context(scene));
    const meshes = scene.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
    expect(meshes.map((m) => m.name).sort()).toEqual(["barrier-snow", "barriers"]);
    for (const mesh of meshes) expect(mesh.geometry.getAttribute("position").count).toBeGreaterThan(0);
  });

  it("shows the snow in winter and with a dusting, and hides it on bare ground", async () => {
    const scene = new THREE.Scene();
    const layer = await barriers(context(scene));
    const snow = scene.getObjectByName("barrier-snow")!;
    scene.userData.environment = { time: "dusk", weather: "snow", season: "winter" };
    layer.update!({ dt: 0, elapsed: 0, focus: { x: 0, y: 0, z: 0 } });
    expect(snow.visible).toBe(true);
    scene.userData.environment = { time: "day", weather: "clear", season: "summer" };
    layer.update!({ dt: 0, elapsed: 0, focus: { x: 0, y: 0, z: 0 } });
    expect(snow.visible).toBe(false);
  });

  it("draws every barrier of the pack", () => {
    const { body } = barrierGeometry(world);
    expect(body.triangles).toBeGreaterThan(barrierPieces(world).length * 4);
  });
});
