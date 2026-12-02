/** PERF-101.5: long builds made in small turns give the very result of the one-go call, and work done once is not done again. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { finish, type Steps } from "../src/core/slice.ts";
import { mergeSteps } from "../src/render/mergeSteps.ts";
import { CLOUD_MAP, cloudMap, cloudMapSteps } from "../src/render/layers/skyClouds.ts";
import { BACKDROP_PALETTES, backdrop, backdropSteps } from "../src/render/layers/skyBackdrop.ts";
import { landmarkOutlines } from "../src/render/layers/ground/build.ts";
import { buildBuildingsSteps } from "../src/world/scene.ts";
import { barrierGeometry, barrierSteps } from "../src/render/layers/barriers.ts";
import { barrierPieces } from "../src/world/barriers.ts";
import { retainingWallSteps, retainingWalls } from "../src/render/layers/ground/walls.ts";
import { BuildingIndex } from "../src/render/layers/ground/lookup.ts";
import { MeshBuilder } from "../src/render/layers/ground/mesh.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

/** Runs steps to the end and says how many turns they asked for. */
function turns<T>(steps: Steps<T>): { value: T; turns: number } {
  let count = 0;
  for (;;) {
    const next = steps.next();
    if (next.done) return { value: next.value, turns: count };
    count++;
  }
}

const input = { rect: { minX: -100, minZ: -100, maxX: 100, maxZ: 100 }, edgeHeight: () => 0 };

describe("cloud map in steps", () => {
  it("is the very map of the one-go call, in turns of a few rows", () => {
    const { value, turns: count } = turns(cloudMapSteps());
    expect(Buffer.from(value).equals(Buffer.from(cloudMap()))).toBe(true);
    // 160 rows, each 1,024 texels of four octaves: about 8 rows a turn at most.
    expect(count).toBeGreaterThanOrEqual(CLOUD_MAP.height / 8);
  });
});

describe("backdrop in steps", () => {
  it("is the very backdrop of the one-go call for every season, in many turns", () => {
    for (const palette of Object.values(BACKDROP_PALETTES)) {
      const whole = backdrop(input, palette);
      const { value, turns: count } = turns(backdropSteps(input, palette));
      expect(Buffer.from(value.positions.buffer).equals(Buffer.from(whole.positions.buffer))).toBe(true);
      expect(Buffer.from(value.colors.buffer).equals(Buffer.from(whole.colors.buffer))).toBe(true);
      expect(value.cross).toEqual(whole.cross);
      // Some 80,000 triangles at most; a turn is a few thousand.
      expect(count).toBeGreaterThanOrEqual(whole.positions.length / 9 / 3000);
    }
  });
});

describe("landmark outlines", () => {
  it("are built once for a world, so that the grass does not build the landmarks again when summer comes", () => {
    const world = flatWorld();
    expect(landmarkOutlines(world)).toBe(landmarkOutlines(world));
  });
});

describe("buildings in steps", () => {
  it("make the very mesh of the one-go call, in turns of a few dozen buildings", () => {
    const world = flatWorld(Array.from({ length: 120 }, (_, i) => box(`b${i}`, -90 + (i % 12) * 15, -90 + Math.floor(i / 12) * 15, -80 + (i % 12) * 15, -80 + Math.floor(i / 12) * 15, 8 + (i % 5))));
    const { value: mesh, turns: count } = turns(buildBuildingsSteps(world));
    const whole = finish(buildBuildingsSteps(world));
    expect(Array.from(mesh.geometry.getAttribute("position").array)).toEqual(Array.from(whole.geometry.getAttribute("position").array));
    expect(count).toBeGreaterThanOrEqual(120 / 30);
  });
});

describe("merging geometries in steps", () => {
  const part = (n: number, indexed: boolean): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(1 + n, 1, 1, 3, 3, 3).translate(n * 3, 0, 0);
    if (!indexed) return g.toNonIndexed();
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 3).fill(n), 3));
    return g;
  };
  const same = (a: THREE.BufferGeometry, b: THREE.BufferGeometry): void => {
    expect(Object.keys(a.attributes)).toEqual(Object.keys(b.attributes));
    for (const name of Object.keys(a.attributes)) {
      expect(Array.from(a.getAttribute(name).array)).toEqual(Array.from(b.getAttribute(name).array));
      expect(a.getAttribute(name).itemSize).toBe(b.getAttribute(name).itemSize);
    }
    expect(Array.from(a.getIndex()?.array ?? [])).toEqual(Array.from(b.getIndex()?.array ?? []));
  };

  it("give the very geometry of three's merge, indexed or not, and take more than one turn", () => {
    for (const indexed of [true, false]) {
      const parts = () => Array.from({ length: 5 }, (_, n) => {
        const g = part(n, indexed);
        if (indexed) g.deleteAttribute("uv");
        return g;
      });
      const expected = mergeGeometries(parts())!;
      const { value, turns: count } = turns(mergeSteps(parts(), 200));
      same(value, expected);
      expect(count).toBeGreaterThan(3);
    }
  });
});

describe("barriers in steps", () => {
  it("make the very meshes of the one-go call, in turns of a few dozen pieces", async () => {
    const world = await loadRealWorld();
    const pieces = barrierPieces(world).length;
    const whole = barrierGeometry(world);
    const { value, turns: count } = turns(barrierSteps(world));
    expect(value.body.triangles).toBe(whole.body.triangles);
    expect(value.snow.triangles).toBe(whole.snow.triangles);
    expect(count).toBeGreaterThanOrEqual(Math.floor(pieces / 60));
    expect(pieces).toBeGreaterThan(300);
  }, 30_000);
});

describe("retaining walls in steps", () => {
  it("make the very faces and coping of the one-go call, in many turns", async () => {
    const world = await loadRealWorld();
    const run = (make: (f: MeshBuilder, c: MeshBuilder) => number | Steps<number>) => {
      const [faces, coping] = [new MeshBuilder(), new MeshBuilder()];
      const made = make(faces, coping);
      const result = typeof made === "number" ? { value: made, turns: 0 } : turns(made);
      return { count: result.value, turns: result.turns, faces: faces.triangles, coping: coping.triangles };
    };
    const index = new BuildingIndex(world.buildings);
    const whole = run((f, c) => retainingWalls(f, c, world.terrain, index));
    const steps = run((f, c) => retainingWallSteps(f, c, world.terrain, index));
    expect([steps.count, steps.faces, steps.coping]).toEqual([whole.count, whole.faces, whole.coping]);
    expect(whole.count).toBeGreaterThan(100);
    expect(steps.turns).toBeGreaterThanOrEqual(10);
  }, 30_000);
});
