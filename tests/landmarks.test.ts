import { readFileSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { closestOnSegment, pointInRings } from "../src/core/geometry2d.ts";
import { buildFacadeGeometry, KIND } from "../src/render/facades/geometry.ts";
import { ARTS_AXIS, ARTS_HEIGHT, ARTS_PLAN } from "../src/render/landmarks/arts.ts";
import { GATE_ARCS } from "../src/render/landmarks/gates.ts";
import { createPlayer, PLAYER, stepPlayer } from "../src/player/controller.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { buildLandmarks, type BuiltLandmarks } from "../src/render/landmarks/build.ts";
import { Kit } from "../src/render/landmarks/kit.ts";
import { LANDMARKS } from "../src/render/landmarks/registry.ts";
import { facades } from "../src/render/layers/facades.ts";
import { roofSnowGeometry } from "../src/render/layers/roofSnow.ts";
import type { LookContext } from "../src/render/layer.ts";
import { buildingExtent, FLOOR_REACH, FootprintCollision } from "../src/world/collision.ts";
import type { Building, WorldData } from "../src/world/types.ts";
import { PROP_TYPES, type PropsFile } from "../src/render/props/schema.ts";
import { rowFootprint } from "../src/render/props/shapes.ts";
import { PROPS_PATHS } from "../tools/pipeline/props/paths.ts";
import { createLandmarkSite } from "../tools/pipeline/props/landmarks.ts";
import { buildDetails, buildSnowbanks, buildSurfaces, edgeContext, landmarkOutlines } from "../src/render/layers/ground/build.ts";
import type { MeshBuilder } from "../src/render/layers/ground/mesh.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";
import { RayGrid } from "./ray-grid.ts";

let world: WorldData;
let built: BuiltLandmarks;
let collision: FootprintCollision;
beforeAll(async () => {
  world = await loadRealWorld();
  built = buildLandmarks(world);
  // The game collision, mapped walls and fences included: nothing here may depend on leaving them out.
  collision = new FootprintCollision(world, built);
});

const building = (id: string): Building => world.buildings.find((b) => b.id === id)!;

/** One landmark's triangles alone, drawn single-sided as in the game. */
function meshOf(name: string): THREE.Mesh {
  const range = built.ranges.find((r) => r.name === name)!;
  const all = built.geometry.getAttribute("position").array as Float32Array;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",
    new THREE.BufferAttribute(all.slice(range.start * 3, (range.start + range.count) * 3), 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld();
  return mesh;
}

const grids = new WeakMap<THREE.Mesh, RayGrid>();
/** Distance to the nearest drawn surface; a grid per mesh makes the thousands of rays cheap, with the answer of `THREE.Raycaster`. */
function drawnDistance(mesh: THREE.Mesh, origin: THREE.Vector3, direction: THREE.Vector3): number {
  let grid = grids.get(mesh);
  if (!grid) grids.set(mesh, grid = new RayGrid(mesh));
  return grid.distance(origin, direction);
}

describe("landmark exclusion", () => {
  it("replaces the generic buildings instead of drawing them twice", () => {
    expect(built.replaced.has("way/21340756")).toBe(true);
    const generic = buildFacadeGeometry(world, { exclude: built.replaced });
    const full = buildFacadeGeometry(world);
    const ids = new Set(generic.ranges.map((r) => r.id));
    for (const id of built.replaced) expect(ids.has(id)).toBe(false);
    const removed = full.ranges.filter((r) => built.replaced.has(r.id));
    expect(generic.geometry.getAttribute("position").count)
      .toBe(full.geometry.getAttribute("position").count - removed.reduce((n, r) => n + r.count, 0));
  });

  it("removes the replaced prism from collision", () => {
    const arts = building("way/21340756");
    const old = new FootprintCollision(world);
    const { top } = buildingExtent(world, arts);
    const kit = new Kit(world);
    kit.frame("arts", ARTS_AXIS);
    // A rear corner of a wing, far above the new parapet but inside the old prism.
    const [x, z] = kit.toWorld([10, -240]);
    expect(old.solidAt(x, top - 0.5, z)).toBe(true);
    expect(collision.solidAt(x, top - 0.5, z)).toBe(false);
  });

  it("builds nothing where the buildings are absent", () => {
    const empty = buildLandmarks(flatWorld([box("way/1", 0, 0, 10, 10)]));
    expect(empty.replaced.size).toBe(0);
    expect(empty.solids).toHaveLength(0);
    expect(empty.geometry.getAttribute("position").count).toBe(0);
  });

  it("joins the one buildings mesh, so draw calls do not rise", async () => {
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial());
    mesh.name = "buildings";
    scene.add(mesh);
    const renderer = { capabilities: { getMaxAnisotropy: () => 1 } } as unknown as THREE.WebGLRenderer;
    await facades({ renderer, scene, world } as unknown as LookContext);
    let meshes = 0;
    scene.traverse((o) => { if (o instanceof THREE.Mesh) meshes++; });
    expect(meshes).toBe(1);
    expect(mesh.geometry.getAttribute("position").count)
      .toBeGreaterThan(built.geometry.getAttribute("position").count);
  }, 120_000);

  it("gives every vertex finite attributes", () => {
    for (const name of Object.keys(built.geometry.attributes)) {
      const values = built.geometry.getAttribute(name).array as Float32Array;
      expect(values.every(Number.isFinite), name).toBe(true);
    }
  });
});

describe("landmark collision matches what is drawn", () => {
  it("finds the same drawn surface as the raycaster, so the ray tests below stay honest", () => {
    const range = built.ranges.find((r) => r.name === "arts")!;
    const mesh = meshOf(range.name);
    const box3 = new THREE.Box3().setFromBufferAttribute(mesh.geometry.getAttribute("position") as THREE.BufferAttribute);
    const centre = box3.getCenter(new THREE.Vector3());
    const half = box3.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const caster = new THREE.Raycaster();
    caster.far = 400;
    let hits = 0;
    for (let k = 0; k < 400; k++) {
      const angle = k * 2.399963;
      const origin = new THREE.Vector3(centre.x + Math.cos(angle) * (half.x + 5 + (k % 7) * 10), range.datum + (k % 11), centre.z + Math.sin(angle) * (half.z + 5 + (k % 5) * 10));
      const target = new THREE.Vector3(centre.x + Math.cos(k) * half.x * 0.6, range.datum + (k % 9), centre.z + Math.sin(k * 1.7) * half.z * 0.6);
      const direction = k % 4 === 0 ? new THREE.Vector3(0, -1, 0) : target.clone().sub(origin).normalize();
      caster.set(origin, direction);
      const expected = caster.intersectObject(mesh)[0]?.distance ?? Infinity;
      const got = drawnDistance(mesh, origin, direction);
      if (expected < Infinity) hits++;
      expect(got, `ray ${k}`).toBeCloseTo(expected, 4);
    }
    expect(hits).toBeGreaterThan(20);
  });

  it("keeps every landmark's lids at or below a drawn surface", () => {
    for (const range of built.ranges) {
      // Ground-only landmarks (the lawn, with no walls) have no collision prisms to compare.
      if (range.solidCount === 0) continue;
      const mesh = meshOf(range.name);
      // Thin fence and net prisms (barriers) are no lids to stand on: they are 0.1 m wide, narrower than the sampling margin.
      const lids = built.solids.slice(range.solidStart, range.solidStart + range.solidCount).filter((s) => !s.barrier);
      if (lids.length === 0) continue;
      let sampled = 0;
      // A coarse grid first; a small or concave landmark gets a finer one until it gives a meaningful count.
      for (const grid of [8, 24, 64]) {
        sampled = 0;
        for (const solid of lids) {
          const ring = solid.rings[0]!;
          const xs = Array.from(ring).filter((_, i) => i % 2 === 0);
          const zs = Array.from(ring).filter((_, i) => i % 2 === 1);
          for (let i = 1; i < grid; i++) {
            for (let j = 1; j < grid; j++) {
              const x = Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * i) / grid + 0.013;
              const z = Math.min(...zs) + ((Math.max(...zs) - Math.min(...zs)) * j) / grid + 0.017;
              if (!pointInRings(x, z, solid.rings) || edgeDistance(x, z, ring) < 0.25) continue;
              const from = new THREE.Vector3(x, 200, z);
              const roof = 200 - drawnDistance(mesh, from, new THREE.Vector3(0, -1, 0));
              sampled++;
              expect(roof, `${range.name} at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThanOrEqual(solid.top - 0.3);
            }
          }
        }
        if (sampled > 20) break;
      }
      expect(sampled, range.name).toBeGreaterThan(20);
    }
  }, 60_000); // Thousands of rays; slow CI runners exceed the 5 s default.

  it("has no invisible or inward-facing walls at walking height", () => {
    for (const range of built.ranges) {
      // Ground-only landmarks (the lawn, with no walls) have no collision prisms to compare.
      if (range.solidCount === 0) continue;
      const mesh = meshOf(range.name);
      let hits = 0;
      const solids = built.solids.slice(range.solidStart, range.solidStart + range.solidCount);
      // Rays and the camera pass through fence and net prisms (`passRays`), so no ray can meet a wall of such a landmark.
      if (solids.filter((s) => !s.floor).every((s) => s.passRays)) continue;
      // Only this landmark's own solids, so a neighbour cannot hide a fault. Barriers stay out on purpose: the drawn mesh compared against is the landmark's alone, and no mapped wall is part of it.
      const own = new FootprintCollision({ ...world, buildings: [] }, { replaced: new Set(), solids }, { barriers: false });
      const points = solids.flatMap((s) => Array.from(s.rings[0]!));
      const xs = points.filter((_, i) => i % 2 === 0);
      const zs = points.filter((_, i) => i % 2 === 1);
      const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
      const reach = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 12;
      for (let k = 0; k < 180; k++) {
        const angle = (k / 180) * Math.PI * 2;
        const from = { x: centre.x + Math.cos(angle) * reach, y: 0, z: centre.z + Math.sin(angle) * reach };
        const length = Math.hypot(centre.x - from.x, centre.z - from.z);
        const direction = { x: (centre.x - from.x) / length, y: 0, z: (centre.z - from.z) / length };
        // Higher rays too: on a slope the low ones mostly end on the hillside.
        for (const lift of [0.4, 1.4, 4.6, 9.3]) {
          from.y = range.datum + lift;
          const solid = own.raycast(from, direction, reach * 2);
          // The ray may stop on the hillside first; only wall hits are compared.
          if (!solid || solid.point.y - own.terrainHeight(solid.point.x, solid.point.z) < 0.05) continue;
          // A few parallel rays, so that the gaps between iron railings do not count as open air.
          const drawn = Math.min(...[-0.13, -0.06, 0, 0.06, 0.13].map((side) => drawnDistance(mesh,
            new THREE.Vector3(from.x - direction.z * side, from.y, from.z + direction.x * side),
            new THREE.Vector3(direction.x, 0, direction.z))));
          hits++;
          // Something visible stands at the blocking wall or within one stair tread of it, seen at a slant.
          expect(drawn, `${range.name} bearing ${k * 2} height ${lift}`).toBeLessThanOrEqual(solid.distance + 0.5);
        }
      }
      expect(hits, range.name).toBeGreaterThan(40);
    }
  }, 60_000); // Thousands of rays; slow CI runners exceed the 5 s default.

  it("keeps the Arts outline close to the OSM footprint it comes from", () => {
    const kit = new Kit(world);
    kit.frame("arts", ARTS_AXIS);
    const osm = kit.outline(building("way/21340756"));
    for (const [s, d] of ARTS_PLAN) {
      const distance = Math.min(...osm.map((a, i) => {
        const b = osm[(i + 1) % osm.length]!;
        const c = closestOnSegment(s, d, a[0], a[1], b[0], b[1]);
        return Math.hypot(s - c.x, d - c.z);
      }));
      // The portico's re-entrant corners are the largest simplification.
      expect(distance, `${s}, ${d}`).toBeLessThan(1.3);
    }
  });

  it("lets the player walk up the main Arts stairs to the door without entering the stone", () => {
    const range = built.ranges.find((r) => r.name === "arts")!;
    const kit = new Kit(world);
    kit.frame("arts", ARTS_AXIS);
    for (const s of [33.2, 36.55, 39.9]) {
      const [x, z] = kit.toWorld([s, -215]);
      const [ax, az] = kit.toWorld([s, -230]);
      let player = createPlayer(collision, x, z, 0);
      const cameraYaw = Math.atan2(ax - x, -(az - z));
      for (let i = 0; i < 600; i++) {
        player = stepPlayer(player, { forward: 1, right: 0, sprint: false, jump: false, cameraYaw }, collision, world.bounds, 1 / 60);
        const { position } = player;
        // The feet are never more than a step below the surface they are over.
        expect(position.y).toBeGreaterThan(collision.surfaceHeight(position.x, position.z) - FLOOR_REACH);
      }
      const [, d] = kit.toFrame([player.position.x, player.position.z]);
      expect(d, `at s ${s}`).toBeLessThan(-222);
      expect(player.position.y).toBeCloseTo(range.datum + ARTS_HEIGHT.landing, 3);
    }
  });

  it("has no wall low enough for the controller to walk into on a slope", () => {
    expect(FLOOR_REACH).toBe(PLAYER.stepHeight);
    for (const solid of built.solids) {
      // A thin fence or net is not something to walk into: a capsule that touches a barrier is pushed back out of it.
      if (solid.floor || solid.barrier) continue;
      const ring = solid.rings[0]!;
      const ground = Array.from({ length: ring.length / 2 }, (_, i) =>
        collision.terrainHeight(ring[i * 2]!, ring[i * 2 + 1]!));
      // Pieces that start overhead are out of reach.
      if (solid.base > Math.max(...ground) + 0.5) continue;
      // A kerb no higher than a step (a statue's plinth, a pool rim) is stepped onto, as a tread is; the wall above it blocks.
      if (solid.top - Math.max(...ground) <= PLAYER.stepHeight) continue;
      expect(solid.top - Math.max(...ground)).toBeGreaterThan(PLAYER.climbHeight);
    }
  });

  it("keeps copper surfaces free of roof snow", () => {
    const geometry = built.geometry;
    const info = geometry.getAttribute("aInfo");
    expect(Array.from({ length: info.count }, (_, i) => info.getZ(i)).includes(KIND.bare)).toBe(true);
    const mesh = new THREE.Mesh(geometry);
    const all = roofSnowGeometry(mesh, () => -100).triangles;
    const plain = geometry.clone();
    plain.deleteAttribute("aInfo");
    expect(all).toBeLessThan(roofSnowGeometry(new THREE.Mesh(plain), () => -100).triangles);
  });

  it("has a unique name per landmark", () => {
    expect(new Set(LANDMARKS.map((l) => l.name)).size).toBe(LANDMARKS.length);
  });
});

describe("landmarks with the rest of the campus", () => {
  const wall = (floor: boolean, base: number, top: number) =>
    ({ rings: [Float32Array.of(0, -2, 2, -2, 2, 2, 0, 2)], base, top, floor, landable: true });
  const only = (...solids: ReturnType<typeof wall>[]) =>
    new FootprintCollision(flatWorld(), { replaced: new Set(), solids });

  it("stops rays at the sides of stair floors and at the undersides of overhead pieces", () => {
    expect(only(wall(true, -1, 1)).raycast({ x: -3, y: 0.5, z: 0 }, { x: 1, y: 0, z: 0 }, 10)!.distance).toBeCloseTo(3, 5);
    expect(only(wall(false, 4, 5)).raycast({ x: 1, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, 10)!.distance).toBeCloseTo(3, 5);
  });

  it("catches a player who comes down on a low wall instead of letting them sink into it", () => {
    const low = only(wall(false, -1, 0.5));
    let player = createPlayer(low, -1, 0, Math.PI / 2);
    for (let i = 0; i < 90; i++) {
      player = stepPlayer(player,
        { forward: i < 20 ? 1 : 0, right: 0, sprint: false, jump: i === 0, cameraYaw: Math.PI / 2 }, low, flatWorld().bounds, 1 / 60);
      const { x, y } = player.position;
      if (x > 0 && x < 2) expect(y).toBeGreaterThanOrEqual(0.5 - 1e-6);
    }
    expect(player.position.y).toBeCloseTo(0.5, 6);
    // From the ground it still blocks: nothing looks up to find the lid.
    expect(low.surfaceHeight(1, 0, 0)).toBe(0);
  });

  it("jumps from the ledge when it steps up and jumps on the same step", () => {
    const ledge = only(wall(false, -1, 0.4));
    const from = createPlayer(ledge, -PLAYER.radius - 0.01, 0, Math.PI / 2);
    const next = stepPlayer(from, { forward: 1, right: 0, sprint: true, jump: true, cameraYaw: Math.PI / 2 }, ledge, flatWorld().bounds, 1 / 60);
    expect(next.mode).toBe("air");
    expect(next.position.y).toBeGreaterThan(0.4);
  });

  it("puts no roof snow through a bare surface that lies just above a roof", () => {
    const flat = (y: number) => [0, y, 0, 0, y, 4, 4, y, 0];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([...flat(10), ...flat(10.05)], 3));
    geometry.setAttribute("aInfo", new THREE.Float32BufferAttribute(
      [0, 1, 2, 3, 4, 5].flatMap((i) => [0, 0, i < 3 ? KIND.roof : KIND.bare, 0]), 4));
    expect(roofSnowGeometry(new THREE.Mesh(geometry), () => 0).triangles).toBe(0);
  });

  it("lays no road, path, paint or snowbank under a landmark", () => {
    const context = edgeContext(world);
    const details = buildDetails(world, context);
    const meshes: [string, MeshBuilder][] = [
      ...[...buildSurfaces(world, context)].map(([key, { mesh }]): [string, MeshBuilder] => [key, mesh]),
      ...buildSnowbanks(world, 480, context).map((mesh, i): [string, MeshBuilder] => [`snowbank ${i}`, mesh]),
      ["paint-white", details.white], ["paint-yellow", details.yellow], ["curbs", details.curbs],
    ];
    const outlines = landmarkOutlines(world);
    // A box test first: with hundreds of outlines, testing every ring for every sample is too slow.
    const boxes = outlines.map((o) => {
      const xs = Array.from(o.rings[0]!).filter((_, k) => k % 2 === 0);
      const zs = Array.from(o.rings[0]!).filter((_, k) => k % 2 === 1);
      return { o, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
    });
    const covered = (x: number, z: number): boolean => boxes.some((b) =>
      x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && pointInRings(x, z, b.o.rings));
    /** Deeper than the cut's coarseness inside all the outlines together: stair treads are narrower than it. */
    const under = (x: number, z: number): boolean => covered(x, z) &&
      [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]
        .every(([dx, dz]) => covered(x + dx! * 0.3, z + dz! * 0.3));
    const [minX, maxX, minZ, maxZ] = [0, 1, 2, 3].map((i) => {
      const values = outlines.flatMap((o) => Array.from(o.rings[0]!).filter((_, k) => k % 2 === (i < 2 ? 0 : 1)));
      return i % 2 ? Math.max(...values) : Math.min(...values);
    }) as [number, number, number, number];
    for (const [name, mesh] of meshes) {
      const p = mesh.positions;
      const found: string[] = [];
      for (let i = 0; i < p.length; i += 9) {
        if (p[i]! < minX - 8 || p[i]! > maxX + 8 || p[i + 2]! < minZ - 8 || p[i + 2]! > maxZ + 8) continue;
        for (let a = 0; a <= 5; a++) {
          for (let b = 0; b <= 5 - a; b++) {
            const at = (axis: number): number => (a * p[i + axis]! + b * p[i + 3 + axis]! + (5 - a - b) * p[i + 6 + axis]!) / 5;
            if (under(at(0), at(2))) found.push(`${at(0).toFixed(1)}, ${at(2).toFixed(1)}`);
          }
        }
      }
      expect(found.slice(0, 5), `${name}: ${found.length} samples`).toEqual([]);
    }
    // The gate arch is overhead: the walk through it keeps its paving.
    const [a, b] = [GATE_ARCS[0]![0]!, GATE_ARCS[1]![0]!];
    expect(context.landmarks.inside((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)).toBe(false);
  }, 60_000);

  it("stands no prop inside a landmark model", async () => {
    const file = JSON.parse(readFileSync(PROPS_PATHS.output, "utf8")) as PropsFile;
    const landmarks = createLandmarkSite(world);
    for (const type of PROP_TYPES) {
      for (const row of file.props[type]) {
        expect(landmarks.offWalls(rowFootprint(type, row), 0), `${type} at ${row[0]}, ${row[1]}`).toBe(true);
      }
    }
  });
});

describe("Roddick Gates", () => {
  const walk = (from: readonly [number, number], to: readonly [number, number]) => {
    const at = ([x, z]: readonly [number, number]) => ({ x, y: collision.terrainHeight(x, z), z });
    return collision.sweepCapsule(at(from), at(to), PLAYER.radius, PLAYER.height);
  };

  it("stays passable along the mapped avenue", () => {
    // The part of OSM way/1231789784 that runs through the gateway.
    const avenue = world.ways.find((w) => w.id === "way/1231789784")!.points;
    for (let i = 0; i + 3 < 8; i += 2) {
      expect(walk([avenue[i]!, avenue[i + 1]!], [avenue[i + 2]!, avenue[i + 3]!])).toEqual([]);
    }
  });

  it("leaves at least four metres clear across the gateway", () => {
    // Straight through, offset to either side of the middle, along the normal of the opening.
    const [a, b] = [GATE_ARCS[0]![0]!, GATE_ARCS[1]![0]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const across: [number, number] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    for (const offset of [-1.7, 0, 1.7]) {
      const mid: [number, number] = [(a[0] + b[0]) / 2 + across[0] * offset, (a[1] + b[1]) / 2 + across[1] * offset];
      const step = (k: number): [number, number] => [mid[0] - across[1] * k, mid[1] + across[0] * k];
      expect(walk(step(-5), step(5)), `offset ${offset}`).toEqual([]);
    }
  });

  it("blocks at the pillars and the fences", () => {
    for (const arc of GATE_ARCS) {
      for (const [x, z] of [arc[0]!, arc[3]!]) {
        // Toward the point from the street side.
        expect(walk([x + 5, z + 3], [x - 5, z - 3]).length, `${x}, ${z}`).toBe(1);
      }
    }
  });

  it("does not trap the spawn point", () => {
    const y = collision.terrainHeight(PLAY_SPAWN.x, PLAY_SPAWN.z);
    const here = { x: PLAY_SPAWN.x, y, z: PLAY_SPAWN.z };
    expect(collision.sweepCapsule(here, here, PLAYER.radius, PLAYER.height)).toEqual([]);
  });
});

function edgeDistance(x: number, z: number, ring: Float32Array): number {
  const n = ring.length / 2;
  let least = Infinity;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
    least = Math.min(least, Math.hypot(x - c.x, z - c.z));
  }
  return least;
}
