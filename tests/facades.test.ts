/** The facade kit: seeded styles and windows, one draw call, and geometry that respects collision. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { pointInRings } from "../src/core/geometry2d.ts";
import { LAYER_COUNT, openingLayer, paintAtlas, TILE_PIXELS } from "../src/render/facades/atlas.ts";
import { buildFacadeGeometry, KIND, type FacadeRange } from "../src/render/facades/geometry.ts";
import { hashString, windowHash, windowLit } from "../src/render/facades/hash.ts";
import { facadeStyle, ROOF_MATERIALS, ROOF_SHAPES, WALL_MATERIALS, WINDOW_STYLES } from "../src/render/facades/style.ts";
import { FACADE_OVERRIDES, FACADE_TAGS, facades } from "../src/render/layers/facades.ts";
import { LAYERS } from "../src/render/registry.ts";
import { buildingExtent } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { facadeTags } from "../tools/facade-tags-lib.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

const input = { tags: FACADE_TAGS, overrides: FACADE_OVERRIDES };
let world: WorldData;
let geometry: THREE.BufferGeometry;
let ranges: FacadeRange[];

beforeAll(async () => {
  world = await loadRealWorld();
  ({ geometry, ranges } = buildFacadeGeometry(world, input));
}, 60_000);

const attribute = (name: string): ArrayLike<number> => geometry.getAttribute(name).array;
const kindAt = (vertex: number): number => attribute("aInfo")[vertex * 4 + 2]!;

describe("facade styles", () => {
  it("depend on the building, not on the order of the list", () => {
    const reversed = buildFacadeGeometry({ ...world, buildings: [...world.buildings].reverse() }, input);
    const byId = new Map(reversed.ranges.map((range) => [range.id, range]));
    for (const range of ranges) {
      const other = byId.get(range.id)!;
      expect(other.style).toEqual(range.style);
      expect([other.count, other.roofShape, other.doors]).toEqual([range.count, range.roofShape, range.doors]);
    }
    for (const name of Object.keys(geometry.attributes)) {
      const size = geometry.getAttribute(name).itemSize;
      for (const range of [ranges[0]!, ranges[100]!, ranges.at(-1)!]) {
        const start = byId.get(range.id)!.start;
        expect(Array.from(reversed.geometry.getAttribute(name).array.slice(start * size, (start + range.count) * size)))
          .toEqual(Array.from(attribute(name)).slice(range.start * size, (range.start + range.count) * size));
      }
    }
  }, 60_000);

  it("show all wall materials, roof materials and roof shapes on campus", () => {
    expect(new Set(ranges.map((r) => r.style.wall))).toEqual(new Set(WALL_MATERIALS));
    expect(new Set(ranges.map((r) => r.style.roof))).toEqual(new Set(ROOF_MATERIALS));
    expect(new Set(ranges.map((r) => r.roofShape))).toEqual(new Set(ROOF_SHAPES));
  });

  it("take an override over an OSM tag, and a tag over the seed", () => {
    const building = box("way/1", 0, 0, 10, 10);
    expect(facadeStyle(building, { "building:material": "brick", "roof:shape": "flat" })).toMatchObject({ wall: "brick", roofShape: "flat", roof: "flat" });
    expect(facadeStyle(building, { "building:material": "brick" },
      { wall: "limestone", basis: "artistic-choice", note: "test" }).wall).toBe("limestone");
  });

  it("only use known values in overrides, each with a stated basis", () => {
    const ids = new Set(world.buildings.map((b) => b.id));
    const allowed = { wall: WALL_MATERIALS, windows: WINDOW_STYLES, roof: ROOF_MATERIALS, roofShape: ROOF_SHAPES };
    for (const [id, entry] of Object.entries(FACADE_OVERRIDES)) {
      expect(ids, id).toContain(id);
      expect(["artistic-choice", "osm-tag"], id).toContain(entry.basis);
      expect(entry.note.length, id).toBeGreaterThan(20);
      for (const [key, values] of Object.entries(allowed)) {
        const value = entry[key as keyof typeof allowed];
        if (value) expect(values, `${id} ${key}`).toContain(value);
      }
    }
  });

  it("use OSM tags that match the committed extract (else run node tools/facade-tags.ts)", () => {
    const extract = JSON.parse(gunzipSync(readFileSync("data/raw/osm-campus.json.gz")).toString("utf8"));
    expect(FACADE_TAGS).toEqual(facadeTags(extract.elements));
  });
});

describe("lit windows", () => {
  it("are fixed by seed, bay and storey", () => {
    // Pinned values: material.ts repeats this arithmetic in GLSL.
    expect(hashString("")).toBe(0x811c9dc5);
    expect([windowHash(1, 0, 0), windowHash(0xabcdef, 7, -1)]).toMatchInlineSnapshot(`
      [
        648351775,
        1749810708,
      ]
    `);
  });

  it("light about the requested share, differently per building", () => {
    const pattern = (seed: number): boolean[] =>
      Array.from({ length: 4000 }, (_, i) => windowLit(seed, i % 40, Math.floor(i / 40), 0.35));
    const share = pattern(1234).filter(Boolean).length / 4000;
    expect(share).toBeGreaterThan(0.31);
    expect(share).toBeLessThan(0.39);
    expect(pattern(1234)).not.toEqual(pattern(1235));
    expect(pattern(1234).some((_, i) => windowLit(1234, i % 40, Math.floor(i / 40), 0))).toBe(false);
  });

  it("paint glass only inside openings", () => {
    const data = paintAtlas();
    expect(data).toEqual(paintAtlas());
    const size = TILE_PIXELS * TILE_PIXELS * 4;
    expect(data.length).toBe(size * LAYER_COUNT);
    let glass = 0;
    for (let layer = openingLayer("sash"); layer < LAYER_COUNT; layer += 2) {
      for (let i = 3; i < size; i += 4) {
        if (!data[(layer + 1) * size + i]) continue;
        glass++;
        expect(data[layer * size + i]).toBe(255);
      }
    }
    expect(glass).toBeGreaterThan(1000);
  });
});

describe("facade geometry", () => {
  it("replaces the one buildings mesh without adding a draw call", async () => {
    expect(LAYERS).toContain(facades);
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    mesh.name = "buildings";
    scene.add(mesh);
    const small = flatWorld([box("way/1", 0, 0, 20, 10), box("way/2", 30, 0, 45, 12, 40)]);
    await facades({
      scene, world: small, collision: undefined as never, camera: undefined as never,
      renderer: { capabilities: { getMaxAnisotropy: () => 1 } } as unknown as THREE.WebGLRenderer,
    });
    expect(scene.children).toEqual([mesh]);
    expect(mesh.name).toBe("buildings");
    expect(Array.isArray(mesh.material)).toBe(false);
    expect(mesh.geometry.groups).toEqual([]);
    expect(mesh.geometry.getAttribute("aInfo").count).toBe(mesh.geometry.getAttribute("position").count);
  });

  it("covers every solid building and stays within a triangle budget", () => {
    expect(ranges.map((r) => r.id)).toEqual(world.buildings.filter((b) => b.solid).map((b) => b.id));
    expect(attribute("position").length / 9).toBeLessThan(200_000);
  });

  // A wall facing the wrong way is culled, so it is invisible from where the player stands.
  it("faces every wall out of its footprint, including courtyard walls", () => {
    const positions = attribute("position");
    const normals = attribute("normal");
    const byId = new Map(world.buildings.map((b) => [b.id, b]));
    const wrong = new Map<string, number>();
    let walls = 0;
    for (const range of ranges) {
      const { rings } = byId.get(range.id)!;
      const { top } = buildingExtent(world, byId.get(range.id)!);
      for (let v = range.start; v < range.start + range.count; v += 3) {
        if (kindAt(v) !== KIND.wall && kindAt(v) !== KIND.shopWall) continue;
        // Gable ends sit above the prism, on the eave line.
        if (Math.max(positions[v * 3 + 1]!, positions[v * 3 + 4]!, positions[v * 3 + 7]!) > top + 0.01) continue;
        const x = (positions[v * 3]! + positions[v * 3 + 3]! + positions[v * 3 + 6]!) / 3;
        const z = (positions[v * 3 + 2]! + positions[v * 3 + 5]! + positions[v * 3 + 8]!) / 3;
        const [nx, nz] = [normals[v * 3]!, normals[v * 3 + 2]!];
        const front = pointInRings(x + nx * 0.05, z + nz * 0.05, rings);
        const behind = pointInRings(x - nx * 0.05, z - nz * 0.05, rings);
        if (front === behind) continue;
        walls++;
        if (front) wrong.set(range.id, (wrong.get(range.id) ?? 0) + 1);
      }
    }
    expect(walls).toBeGreaterThan(5_000);
    expect(Object.fromEntries(wrong)).toEqual({});
  });

  it("starts every roof at or above the top of the collision prism, facing up", () => {
    const positions = attribute("position");
    const normals = attribute("normal");
    const byId = new Map(world.buildings.map((b) => [b.id, b]));
    const bad = new Set<string>();
    for (const range of ranges) {
      const { top } = buildingExtent(world, byId.get(range.id)!);
      let deck = 0;
      for (let v = range.start; v < range.start + range.count; v++) {
        if (kindAt(v) !== KIND.roof) continue;
        if (positions[v * 3 + 1]! < top - 1e-3 || normals[v * 3 + 1]! <= 0) bad.add(range.id);
        if (Math.abs(positions[v * 3 + 1]! - top - 0.02) < 1e-3) deck++;
      }
      if (!deck) bad.add(range.id);
    }
    expect([...bad]).toEqual([]);
  });

  it("keeps doors out of neighbouring buildings", () => {
    const positions = attribute("position");
    const normals = attribute("normal");
    const solid = world.buildings.filter((b) => b.solid);
    let doors = 0;
    for (let v = 0; v < positions.length / 3; v += 3) {
      if (kindAt(v) !== KIND.door) continue;
      doors++;
      const x = (positions[v * 3]! + positions[v * 3 + 3]! + positions[v * 3 + 6]!) / 3 + normals[v * 3]! * 0.3;
      const z = (positions[v * 3 + 2]! + positions[v * 3 + 5]! + positions[v * 3 + 8]!) / 3 + normals[v * 3 + 2]! * 0.3;
      expect(solid.some((b) => pointInRings(x, z, b.rings))).toBe(false);
    }
    expect(doors / 2).toBe(ranges.reduce((sum, r) => sum + r.doors, 0));
    expect(doors).toBeGreaterThan(500);
  }, 60_000);

  it("fits whole bays and storeys to each wall", () => {
    const small = flatWorld([box("way/1", 0, 0, 20, 10, 13)]);
    const built = buildFacadeGeometry(small);
    const bay = built.geometry.getAttribute("aBay").array;
    const uv = built.geometry.getAttribute("aUv").array;
    const info = built.geometry.getAttribute("aInfo").array;
    const lengths = new Set<number>();
    for (let v = 0; v < bay.length / 4; v++) {
      if (info[v * 4 + 2] !== KIND.wall && info[v * 4 + 2] !== KIND.shopWall) continue;
      const [bays, width, height, floors] = [bay[v * 4]!, bay[v * 4 + 1]!, bay[v * 4 + 2]!, bay[v * 4 + 3]!];
      if (!bays) continue;
      lengths.add(Math.round(bays * width * 1000) / 1000);
      expect(uv[v * 2]!).toBeLessThanOrEqual(bays * width + 1e-3);
      // The storeys end below the cornice of a 13 m building.
      expect(floors * height).toBeGreaterThan(12);
      expect(floors * height).toBeLessThan(13);
    }
    expect([...lengths].sort((a, b) => a - b)).toEqual([10, 20]);
  });
});
