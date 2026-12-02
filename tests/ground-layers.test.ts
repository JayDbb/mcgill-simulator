/** The street, walkway and winter layers (ART-105, ART-104), checked on the real pack. */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pointInRings } from "../src/core/geometry2d.ts";
import { FOOTPRINTS, Trail, writePrints } from "../src/render/layers/footprints.ts";
import { buildDetails, buildSnowbanks, buildSurfaces, edgeContext, landmarkOutlines, LIFT } from "../src/render/layers/ground/build.ts";
import { area, drape, ribbonPolygons, splitByTerrain } from "../src/render/layers/ground/drape.ts";
import { BuildingIndex } from "../src/render/layers/ground/lookup.ts";
import { MeshBuilder } from "../src/render/layers/ground/mesh.ts";
import { STAIRS, stairs } from "../src/render/layers/ground/stairs.ts";
import { steepTriangles, WALL_EDGE_SLOPE } from "../src/render/layers/ground/walls.ts";
import { crossingPaint, ribbonOf, ribbonsOf } from "../src/render/layers/ground/ways.ts";
import { surfaceLayer } from "../src/render/facades/atlas.ts";
import { roofSnowGeometry } from "../src/render/layers/roofSnow.ts";
import { reducedMotion } from "../src/render/layers/snowfall.ts";
import { buildingGeometry, terrainGeometry } from "../src/world/scene.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import type { TerrainGrid } from "../src/world/types.ts";
import { extractGroundTags, GROUND_TAGS_PATH } from "../tools/ground-tags.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

/** Float32 vertex storage plus clipping round-off. */
const TOLERANCE = 0.002;

const inGrid = (grid: TerrainGrid, x: number, z: number): boolean =>
  x >= grid.minX && z >= grid.minZ && x <= grid.minX + (grid.cols - 1) * grid.cellSize &&
  z <= grid.minZ + (grid.rows - 1) * grid.cellSize;

/**
 * The largest gap between a draped mesh and terrain + lift, probed at each triangle's corners,
 * edge middles and inside. A triangle spanning a grid line or diagonal would show up here.
 */
function worstGap(grid: TerrainGrid, positions: ArrayLike<number>, lift: number): number {
  const weights = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3],
    [0.7, 0.2, 0.1], [0.1, 0.7, 0.2]];
  let worst = 0;
  for (let i = 0; i < positions.length; i += 9) {
    for (const w of weights) {
      const at = (axis: number): number => w[0]! * positions[i + axis]! + w[1]! * positions[i + 3 + axis]! +
        w[2]! * positions[i + 6 + axis]!;
      worst = Math.max(worst, Math.abs(at(1) - sampleTerrain(grid, at(0), at(2)) - lift));
    }
  }
  return worst;
}

const stored = (mesh: MeshBuilder): ArrayLike<number> => mesh.geometry().getAttribute("position").array;

describe("draping on terrain", () => {
  it("cuts a shape along cell edges and diagonals without losing any of it", () => {
    const grid = flatWorld().terrain;
    const square: [number, number][] = [[-7.3, -4.1], [6.9, -2.2], [5.1, 8.4], [-6.2, 6.6]];
    const pieces = splitByTerrain(grid, square);
    expect(pieces.length).toBeGreaterThan(8);
    expect(pieces.reduce((sum, piece) => sum + area(piece), 0)).toBeCloseTo(area(square), 6);
  });

  it("keeps a ribbon on a twisted slope, facing up", () => {
    const grid = flatWorld([], (x, z) => 0.03 * x * z + Math.sin(x)).terrain;
    const mesh = new MeshBuilder();
    for (const polygon of ribbonPolygons([-31, -12, -2, 3, 24, -9], 3)) drape(mesh, grid, polygon, 0.05, () => [0, 0]);
    expect(mesh.triangles).toBeGreaterThan(50);
    expect(worstGap(grid, stored(mesh), 0.05)).toBeLessThan(TOLERANCE);
    const p = stored(mesh);
    for (let i = 0; i < p.length; i += 9) {
      const up = (p[i + 5]! - p[i + 2]!) * (p[i + 6]! - p[i]!) - (p[i + 3]! - p[i]!) * (p[i + 8]! - p[i + 2]!);
      expect(up).toBeGreaterThanOrEqual(0);
    }
  });

  it("never floats or sinks a road, sidewalk or path on the real pack", async () => {
    const world = await loadRealWorld();
    const surfaces = buildSurfaces(world);
    expect([...surfaces.keys()]).toEqual(expect.arrayContaining(["road-asphalt", "walk-concrete", "walk-pavers"]));
    for (const [key, { mesh, lift }] of surfaces) {
      expect(worstGap(world.terrain, stored(mesh), lift), key).toBeLessThan(TOLERANCE);
    }
    // The way centre lines are covered: nothing was dropped by the clipping.
    const covered = new THREE.Group();
    for (const { mesh } of surfaces.values()) {
      covered.add(new THREE.Mesh(mesh.geometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    }
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const ways = ribbonsOf(world).filter((r) => r.role !== "steps");
    let probes = 0;
    for (let i = 0; i < ways.length; i += 40) {
      const p = ways[i]!.points;
      const x = (p[0]! + p[2]!) / 2, z = (p[1]! + p[3]!) / 2;
      if (!inGrid(world.terrain, x, z)) continue;
      // A passage under a building is clipped from the surface on purpose.
      if (world.buildings.some((b) => pointInRings(x, z, b.rings))) continue;
      // So is ground under a hand-built landmark's deck or terrace, which stands where the way was mapped.
      if (landmarkOutlines(world).some((b) => pointInRings(x, z, b.rings))) continue;
      ray.set(new THREE.Vector3(x + 0.013, 1000, z + 0.017), down);
      expect(ray.intersectObject(covered).length, ways[i]!.id).toBeGreaterThan(0);
      probes++;
    }
    expect(probes).toBeGreaterThan(20);
  }, 120_000);

  it("keeps paint and steep stone faces on the drawn terrain", async () => {
    const world = await loadRealWorld();
    const context = edgeContext(world);
    const { white, yellow, walls, counts } = buildDetails(world, context);
    expect(worstGap(world.terrain, stored(yellow), LIFT.paint)).toBeLessThan(TOLERANCE);
    // White holds lane lines and crossings, which sit 3 mm apart.
    expect(worstGap(world.terrain, stored(white), LIFT.paint + 0.0015)).toBeLessThan(0.0015 + TOLERANCE);
    expect(counts.crossingsPainted).toBeGreaterThan(20);
    expect(counts.roadsWithLanes).toBeGreaterThan(50);
    expect(counts.wallTriangles).toBeGreaterThan(100);
    // The wall faces are the terrain mesh's own triangles.
    const mesh = new THREE.Mesh(terrainGeometry(world.terrain), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster();
    const p = stored(walls);
    for (let i = 0; i < p.length; i += 9 * 97) {
      const x = (p[i]! + p[i + 3]! + p[i + 6]!) / 3, z = (p[i + 2]! + p[i + 5]! + p[i + 8]!) / 3;
      const y = (p[i + 1]! + p[i + 4]! + p[i + 7]!) / 3;
      ray.set(new THREE.Vector3(x, 1000, z), new THREE.Vector3(0, -1, 0));
      expect(y - ray.intersectObject(mesh)[0]!.point.y).toBeCloseTo(0.012, 2);
    }
    for (const t of steepTriangles(world.terrain, new BuildingIndex(world.buildings))) {
      expect(Math.hypot(t.gx, t.gz)).toBeGreaterThan(WALL_EDGE_SLOPE);
    }
  }, 120_000);
});

describe("what OSM supports", () => {
  it("keeps the committed tag table equal to the raw extract", () => {
    expect(readFileSync(GROUND_TAGS_PATH, "utf8")).toBe(extractGroundTags());
  });

  it("paints a crossing only when OSM says it is painted", () => {
    expect(crossingPaint({ footway: "crossing", "crossing:markings": "zebra" })).toBe("zebra");
    expect(crossingPaint({ footway: "crossing", "crossing:markings": "lines" })).toBe("lines");
    expect(crossingPaint({ footway: "crossing", crossing: "marked" })).toBe("lines");
    expect(crossingPaint({ footway: "crossing", crossing: "marked", "crossing:markings": "no" })).toBeNull();
    expect(crossingPaint({ footway: "crossing", crossing: "traffic_signals" })).toBeNull();
    expect(crossingPaint({ footway: "crossing" })).toBeNull();
    expect(crossingPaint({ highway: "footway" })).toBeNull();
  });

  it("draws lane lines only for tagged, markable lanes and curbs only on city streets", () => {
    const way = { id: "way/1", kind: "road" as const, points: Float32Array.of(0, 0, 10, 0) };
    expect(ribbonOf(way, { highway: "secondary", lanes: "4" }).lanes).toBe(4);
    expect(ribbonOf(way, { highway: "secondary" }).lanes).toBe(0);
    expect(ribbonOf(way, { highway: "secondary", lanes: "2", lane_markings: "no" }).lanes).toBe(0);
    expect(ribbonOf(way, { highway: "residential" }).curbed).toBe(true);
    expect(ribbonOf(way, { highway: "service" }).curbed).toBe(false);
    expect(ribbonOf(way, { highway: "service", width: "3" }).halfWidth).toBe(1.5);
  });
});

describe("stairs", () => {
  it("lays level treads that never sink and rise gently above the slope", () => {
    const grid = flatWorld([], (x) => x * 0.35).terrain;
    const mesh = new MeshBuilder();
    const treads = stairs(mesh, grid,
      ribbonOf({ id: "way/1", kind: "steps", points: Float32Array.of(-10, 1, 10, 1) }, {}));
    expect(treads).toBeGreaterThan(40);
    const p = stored(mesh);
    let highest = 0;
    for (let i = 0; i < p.length; i += 9) {
      const flat = Math.abs(p[i + 1]! - p[i + 4]!) < 1e-5 && Math.abs(p[i + 1]! - p[i + 7]!) < 1e-5;
      if (!flat) continue;
      for (let k = 0; k < 9; k += 3) {
        const gap = p[i + k + 1]! - sampleTerrain(grid, p[i + k]!, p[i + k + 2]!);
        expect(gap).toBeGreaterThan(0);
        highest = Math.max(highest, gap);
      }
    }
    expect(highest).toBeLessThan(STAIRS.rise + STAIRS.lift + 0.01);
  });

  it("covers every mapped steps way", async () => {
    const world = await loadRealWorld();
    const { counts } = buildDetails(world);
    expect(counts.stairWays).toBe(world.ways.filter((w) => w.kind === "steps").length);
    expect(counts.treads).toBeGreaterThan(counts.stairWays);
  }, 120_000);
});

describe("winter", () => {
  it("keeps snowbanks low, on the ground and off the walkways", async () => {
    const world = await loadRealWorld();
    const context = edgeContext(world);
    let probed = 0;
    for (const chunk of buildSnowbanks(world, 480, context)) {
      const p = stored(chunk);
      for (let i = 0; i < p.length; i += 3 * 53) {
        const gap = p[i + 1]! - sampleTerrain(world.terrain, p[i]!, p[i + 2]!);
        expect(gap).toBeGreaterThan(-0.07);
        expect(gap).toBeLessThan(0.33);
        // Nothing raised stands well inside a walkway or road.
        if (gap > 0.1) expect(context.ribbons.covered(p[i]!, p[i + 2]!, 0.4, () => true)).toBe(false);
        probed++;
      }
    }
    expect(probed).toBeGreaterThan(1000);
  }, 120_000);

  it("caps roofs from the drawn building mesh, never walls or floors", () => {
    const world = flatWorld([box("b", 0, 0, 10, 8, 12)]);
    const mesh = new THREE.Mesh(buildingGeometry(world, world.buildings[0]!));
    const cap = roofSnowGeometry(mesh, () => 0);
    const p = stored(cap);
    expect(cap.triangles).toBeGreaterThan(2);
    for (let i = 1; i < p.length; i += 3) expect(p[i]).toBeGreaterThan(11.9);
  });

  it("leaves pitched copper and slate bare, and snows on flat and shallow roofs", () => {
    // Two upward triangles, 12 m up, pitched at the given angle.
    const capped = (degrees: number): number => {
      const rise = Math.tan((degrees * Math.PI) / 180) * 4;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute([
        0, 12, 0, 0, 12 + rise, -4, 6, 12 + rise, -4, 0, 12, 0, 6, 12 + rise, -4, 6, 12, 0,
      ].map((v, i) => (i % 3 === 0 ? 6 - v : v)), 3));
      const mesh = new THREE.Mesh(geometry);
      return roofSnowGeometry(mesh, () => 0).triangles;
    };
    expect(capped(0)).toBeGreaterThan(0);
    expect(capped(20)).toBeGreaterThan(0);
    // The facade kit's usual gable and hip pitch, and its mansards.
    expect(capped(36)).toBe(0);
    expect(capped(48)).toBe(0);
  });

  it("lets a steep slate pitch hold snow, but not steep copper", () => {
    const pitched = (layer: number, degrees: number): number => {
      const rise = Math.tan((degrees * Math.PI) / 180) * 4;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute([
        0, 12, 0, 6, 12 + rise, -4, 0, 12 + rise, -4, 0, 12, 0, 6, 12, 0, 6, 12 + rise, -4,
      ], 3));
      geometry.setAttribute("aInfo", new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [layer, 0, 1, 0]).flat(), 4));
      return roofSnowGeometry(new THREE.Mesh(geometry), () => 0).triangles;
    };
    expect(pitched(surfaceLayer("slate"), 45)).toBeGreaterThan(0);
    expect(pitched(surfaceLayer("slate"), 60)).toBeGreaterThan(0);
    expect(pitched(surfaceLayer("slate"), 75)).toBe(0);
    expect(pitched(surfaceLayer("brick"), 45)).toBe(0);
  });

  it("prints one foot per stride, alternating, only on the ground, and fades them away", () => {
    const trail = new Trail();
    for (let i = 0; i <= 100; i++) trail.step({ x: i * 0.1, z: 0 }, true, 0.05);
    expect(trail.prints.length).toBeGreaterThanOrEqual(10);
    expect(trail.prints.length).toBeLessThanOrEqual(14);
    expect(trail.prints[0]!.z * trail.prints[1]!.z).toBeLessThan(0);
    const before = trail.prints.length;
    trail.step({ x: 20, z: 0 }, false, 0.05);
    trail.step({ x: 80, z: 0 }, true, 0.05);
    expect(trail.prints.length).toBe(before);
    trail.step({ x: 80, z: 0 }, true, FOOTPRINTS.life);
    expect(trail.prints).toEqual([]);
  });

  it("lays footprints on a slope", () => {
    const grid = flatWorld([], (x) => x * 0.2).terrain;
    const positions = new Float32Array(12);
    writePrints([{ x: 2, z: 3, dx: 1, dz: 0, age: 0 }], grid, () => ({ lift: 0.01, strength: 1 }), positions, new Float32Array(16));
    expect(worstGap(grid, [...positions.slice(0, 9)], 0.01)).toBeLessThan(TOLERANCE);
  });

  it("stops the snowfall under the reduced-motion class", () => {
    expect(reducedMotion({ classList: { contains: (name) => name === "reduced-motion" } })).toBe(true);
    expect(reducedMotion({ classList: { contains: () => false } })).toBe(false);
  });
});
