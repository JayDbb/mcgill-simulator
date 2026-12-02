/**
 * TEST-101.2: golden values of the committed pack and of what the game builds from it. They
 * catch unintended change; they say nothing about accuracy against the real campus.
 *
 * Reproducible across machines: hashes cover only committed bytes after decompression, and
 * computed metres are compared with a tolerance, never hashed. After an intended change, run
 * `UPDATE_GOLDEN=1 npx vitest run tests/golden.test.ts` and review the diff.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { ringSelfIntersects } from "../src/core/geometry2d.ts";
import { decodePack } from "../src/pack/format.ts";
import { sha256 } from "../src/pack/validate.ts";
import { buildLandmarks, type BuiltLandmarks } from "../src/render/landmarks/build.ts";
import { solidPosts } from "../src/render/props/scene.ts";
import type { PropsFile } from "../src/render/props/schema.ts";
import { MapBaseRaster } from "../src/ui/mapBase.ts";
import { MAP_STYLE } from "../src/ui/mapDraw.ts";
import { buildingExtent, FootprintCollision } from "../src/world/collision.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import type { WorldData } from "../src/world/types.ts";
import { signedArea } from "../tools/pipeline/normalize.ts";
import { loadRealWorld, readManifest } from "./helpers.ts";
import { softwareRaster } from "./softwareCanvas.ts";

const FILE = "tests/golden/pack.json";
const MAP_FILE = "tests/golden/map-1024.bin.gz";
const UPDATE = process.env.UPDATE_GOLDEN === "1";
/** The pack rounds heights to 1 mm; allow that and float32 storage. */
const HEIGHT_TOLERANCE = 0.002;
/** Hand-built outlines go through trigonometry, whose last bits differ between machines. */
const PROXY_TOLERANCE = 0.01;
const MAP_SIZE = 1024;
/**
 * Share of map bytes allowed to differ (under 5 of 958464). The software rasteriser gave zero
 * differences on repeated runs; a 1 m shift of the smallest of the sampled footprints changes
 * 37 bytes or more, so this leaves room only for a rounding flip at an edge.
 */
const MAP_TOLERANCE = 0.000005;

/** Named places for terrain checkpoints, in local metres. */
const TERRAIN_POINTS: Record<string, [number, number]> = {
  origin: [0, 0],
  "west-300": [-300, 0],
  "north-300": [0, -300],
  "south-east": [200, 200],
  "upper-north": [-300, -450],
  "far-west": [-600, 300],
};
/** Every this-many nodes of the terrain grid is sampled for the coarse grid check. */
const GRID_STEP = 8;
/** Buildings with checkpoint heights. */
const BUILDINGS = ["way/21340756", "way/350799353", "way/350800833", "way/343724592", "way/743546518"];

type Checks = Record<string, unknown>;
const golden: Checks = UPDATE ? {} : (JSON.parse(readFileSync(FILE, "utf8")) as Checks);

/** Whole numbers, strings and flags must match exactly; other numbers within `tolerance`. */
function expectGolden(key: string, actual: unknown, tolerance = 0): void {
  if (UPDATE) {
    golden[key] = actual;
    return;
  }
  const compare = (a: unknown, e: unknown, path: string): void => {
    if (typeof e === "number" && typeof a === "number" && tolerance > 0) {
      expect(Math.abs(a - e), `${path}: ${a} against ${e}`).toBeLessThanOrEqual(tolerance);
    } else if (e !== null && typeof e === "object") {
      expect(Object.keys((a ?? {}) as object), path).toEqual(Object.keys(e));
      for (const [k, value] of Object.entries(e)) compare((a as Checks)[k], value, `${path}.${k}`);
    } else expect(a, path).toBe(e);
  };
  compare(actual, golden[key], key);
}

let world: WorldData;
let landmarks: BuiltLandmarks;

beforeAll(async () => {
  world = await loadRealWorld();
  landmarks = buildLandmarks(world);
});

describe("golden pack", () => {
  it.each(["world.pack.gz", "terrain-outer.pack.gz"])("%s has the recorded hash and array lengths", async (file) => {
    const bytes = new Uint8Array(gunzipSync(readFileSync(`public/data/pack/${file}`)));
    const manifest = readManifest();
    const info = file === "world.pack.gz" ? manifest.pack : manifest.outerTerrain.pack;
    const hash = await sha256(bytes);
    expect(info.decodedSha256).toBe(hash);
    expect(info.decodedBytes).toBe(bytes.length);
    const { arrays } = decodePack(bytes);
    expectGolden(file, {
      schema: manifest.schema, sha256: hash, bytes: bytes.length,
      arrays: Object.fromEntries(Object.entries(arrays).map(([name, array]) => [name, array.length])),
    });
  });
});

describe("golden building rings", () => {
  it("keeps counts, winding and the list of rings that cross themselves", () => {
    let rings = 0;
    let holes = 0;
    let points = 0;
    let netArea = 0;
    const crossing: string[] = [];
    for (const building of world.buildings) {
      // The first ring of a footprint is an outer one, with positive area.
      expect(signedArea(building.rings[0]!), building.id).toBeGreaterThanOrEqual(0);
      for (const ring of building.rings) {
        const n = ring.length / 2;
        expect(n, building.id).toBeGreaterThanOrEqual(3);
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          expect(ring[i * 2] !== ring[j * 2] || ring[i * 2 + 1] !== ring[j * 2 + 1], `${building.id} repeats a point`).toBe(true);
        }
        const area = signedArea(ring);
        rings++;
        points += n;
        netArea += area;
        if (area < 0) holes++;
        if (ringSelfIntersects(ring)) crossing.push(building.id);
      }
    }
    expectGolden("rings", { buildings: world.buildings.length, rings, holes, points, selfCrossing: crossing });
    expectGolden("ringArea", Math.round(netArea), 2);
  });
});

describe("golden heights", () => {
  it("keeps terrain heights at the checkpoints", () => {
    expectGolden("terrain", Object.fromEntries(
      Object.entries(TERRAIN_POINTS).map(([name, [x, z]]) => [name, sampleTerrain(world.terrain, x, z)])), HEIGHT_TOLERANCE);
  });

  it("keeps the whole terrain grid, to the millimetre", () => {
    const { cols, rows, heights } = world.terrain;
    // Stored heights sit within 0.004 mm of a whole millimetre, so rounding is the same on every
    // machine; the hash is over integers, never raw floats.
    let hash = 0x811c9dc5;
    for (const h of heights) {
      hash = Math.imul(hash ^ (Math.round(h * 1000) | 0), 0x01000193) >>> 0;
    }
    const sampled: number[] = [];
    for (let r = 0; r < rows; r += GRID_STEP) for (let c = 0; c < cols; c += GRID_STEP) sampled.push(heights[r * cols + c]!);
    expectGolden("terrainGridShape", { cols, rows, cellSize: world.terrain.cellSize, hash });
    expectGolden("terrainSampled", sampled, HEIGHT_TOLERANCE);
  });

  it("keeps building heights, their sources and their collision extents", () => {
    const sources: Record<string, number> = {};
    for (const { heightSource } of world.buildings) sources[heightSource] = (sources[heightSource] ?? 0) + 1;
    expectGolden("heightSources", Object.fromEntries(Object.entries(sources).sort()));
    const chosen = BUILDINGS.map((id) => world.buildings.find((b) => b.id === id)!);
    expectGolden("buildingSources", Object.fromEntries(chosen.map((b) => [b.id, b.heightSource])));
    expectGolden("buildingHeights", Object.fromEntries(
      chosen.map((b) => [b.id, { height: b.height, ...buildingExtent(world, b) }])), HEIGHT_TOLERANCE);
    expectGolden("heightSum", world.buildings.reduce((sum, b) => sum + b.height, 0), 0.5);
  });
});

describe("golden map raster", () => {
  it(`draws the campus map the same at ${MAP_SIZE} px`, () => {
    const { pixels, width, height } = softwareRaster(() => new MapBaseRaster(world, MAP_STYLE, MAP_SIZE).canvas);
    if (UPDATE) {
      writeFileSync(MAP_FILE, gzipSync(pixels, { level: 9 }));
      golden.map = { width, height };
      return;
    }
    expectGolden("map", { width, height });
    const expected = gunzipSync(readFileSync(MAP_FILE));
    expect(pixels.length).toBe(expected.length);
    let different = 0;
    for (let i = 0; i < pixels.length; i++) if (pixels[i] !== expected[i]) different++;
    expect(different / pixels.length).toBeLessThanOrEqual(MAP_TOLERANCE);
  });
});

describe("golden collision proxies", () => {
  it("keeps each landmark's prisms and bounding box", () => {
    expectGolden("replaced", [...landmarks.replaced].sort());
    const counts: Checks = {};
    const boxes: Checks = {};
    for (const range of landmarks.ranges) {
      const solids = landmarks.solids.slice(range.solidStart, range.solidStart + range.solidCount);
      const box = { minX: Infinity, base: Infinity, minZ: Infinity, maxX: -Infinity, top: -Infinity, maxZ: -Infinity };
      for (const solid of solids) {
        box.base = Math.min(box.base, solid.base);
        box.top = Math.max(box.top, solid.top);
        for (const ring of solid.rings) {
          for (let i = 0; i < ring.length; i += 2) {
            box.minX = Math.min(box.minX, ring[i]!);
            box.maxX = Math.max(box.maxX, ring[i]!);
            box.minZ = Math.min(box.minZ, ring[i + 1]!);
            box.maxZ = Math.max(box.maxZ, ring[i + 1]!);
          }
        }
      }
      counts[range.name] = {
        prisms: solids.length,
        floors: solids.filter((s) => s.floor).length,
        points: solids.reduce((sum, s) => sum + s.rings.reduce((n, r) => n + r.length / 2, 0), 0),
      };
      // A landmark with no solids (hand-built ground such as the Lower Field lawn) has an empty box: JSON keeps
      // Infinity as null, so record it as null in both modes and the comparison is stable.
      const finite = (v: number): number | null => (Number.isFinite(v) ? v : null);
      boxes[range.name] = { minX: finite(box.minX), minZ: finite(box.minZ), maxX: finite(box.maxX), maxZ: finite(box.maxZ) } as typeof box;
    }
    expectGolden("landmarkPrisms", counts);
    expectGolden("landmarkBoxes", boxes, PROXY_TOLERANCE);
  });

  it("keeps the walk surface at probes across the campus", () => {
    const collision = new FootprintCollision(world, landmarks);
    // A 100 m grid: ground, floors, and the roof seen from above.
    const ground: number[] = [];
    const roof: number[] = [];
    const { minX, minZ, maxX, maxZ } = world.bounds;
    for (let z = Math.ceil(minZ / 100) * 100; z <= maxZ; z += 100) {
      for (let x = Math.ceil(minX / 100) * 100; x <= maxX; x += 100) {
        ground.push(collision.surfaceHeight(x, z));
        roof.push(collision.surfaceHeight(x, z, 500));
      }
    }
    expectGolden("walkSurface", ground, PROXY_TOLERANCE);
    expectGolden("surfaceFromAbove", roof, PROXY_TOLERANCE);
  });

  it("keeps the number and extent of prop posts", () => {
    const file = JSON.parse(readFileSync("public/data/props.json", "utf8")) as PropsFile;
    const posts = solidPosts(file, new FootprintCollision(world, landmarks));
    expectGolden("propPosts", posts.length);
    expectGolden("propPostHeightSum", posts.reduce((sum, p) => sum + p.top - p.base, 0), 1);
  });
});

describe("golden file", () => {
  it("is written on request only", () => {
    if (UPDATE) writeFileSync(FILE, `${JSON.stringify(golden, null, 1)}\n`);
    expect(Object.keys(golden).length).toBeGreaterThan(0);
  });
});
