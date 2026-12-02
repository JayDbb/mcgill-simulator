/** FEAT-101.5, .7 and .8: cells and culling, warm-up, and dropping CPU data that can be rebuilt. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { compileShaders } from "../src/render/compile.ts";
import { CHUNKING, cellFromQuery, chunkScene, cullByDistance, orderByCell, orderByCellSteps, triangleCount, type Chunk } from "../src/render/chunks.ts";
import type { LookContext } from "../src/render/layer.ts";
import { createLook } from "../src/render/look.ts";
import { campusBuildingsGeometry } from "../src/render/layers/facades.ts";
import { roofSnow } from "../src/render/layers/roofSnow.ts";
import { releaseAfterUpload } from "../src/render/release.ts";
import { sceneTextures, showEverything, warmBatches, warmUp } from "../src/render/warmup.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { terrainGeometry } from "../src/world/scene.ts";
import { loadRealWorld } from "./helpers.ts";

/** Every triangle as the text of all its corners' data, sorted: the same whatever the order. */
function triangles(geometry: THREE.BufferGeometry): string[] {
  const index = geometry.getIndex();
  const attributes = Object.values(geometry.attributes) as THREE.BufferAttribute[];
  return Array.from({ length: triangleCount(geometry) }, (_, t) => [0, 1, 2].map((k) => {
    const v = index ? index.getX(t * 3 + k) : t * 3 + k;
    return attributes.map((a) => Array.from({ length: a.itemSize }, (_, c) => a.array[v * a.itemSize + c]).join()).join();
  }).join(";")).sort();
}

/** What three does when it first draws a geometry. */
function upload(geometry: THREE.BufferGeometry): void {
  for (const attribute of [...Object.values(geometry.attributes), geometry.getIndex()]) {
    (attribute as THREE.BufferAttribute | null)?.onUploadCallback();
  }
}

const copyOf = (geometry: THREE.BufferGeometry): number[][] =>
  [...Object.values(geometry.attributes), geometry.getIndex()]
    .filter((a) => a !== null).map((a) => Array.from((a as THREE.BufferAttribute).array));

describe("cells", () => {
  it("are ordered in small steps that give the very result of the one-go call (PERF-101.5)", () => {
    const source = new THREE.PlaneGeometry(3000, 3000, 220, 220).rotateX(-Math.PI / 2);
    const whole = orderByCell(source, CHUNKING.cell);
    const steps = orderByCellSteps(source, CHUNKING.cell);
    let turns = 0;
    for (;;) {
      const next = steps.next();
      if (next.done) {
        expect(next.value.ranges).toEqual(whole.ranges);
        expect(Array.from(next.value.geometry.getIndex()!.array)).toEqual(Array.from(whole.geometry.getIndex()!.array));
        break;
      }
      turns++;
    }
    // 96,800 triangles: no turn may be more than about 6,000 of them, or the largest mesh of the campus is one long task.
    expect(turns).toBeGreaterThanOrEqual(Math.floor(triangleCount(source) / 6000));
  });

  it("keep every triangle of the real terrain and buildings, inside bounds that hold it", async () => {
    const world = await loadRealWorld();
    for (const source of [terrainGeometry(world.terrain), campusBuildingsGeometry(world)]) {
      const { geometry, ranges } = orderByCell(source, CHUNKING.cell);
      expect(ranges.length).toBeGreaterThan(4);
      expect(triangles(geometry)).toEqual(triangles(source));
      const position = geometry.getAttribute("position");
      const index = geometry.getIndex();
      const point = new THREE.Vector3();
      let next = 0;
      let outside = 0;
      for (const { start, count, sphere, box } of ranges) {
        expect(start).toBe(next);
        next += count;
        for (let i = start; i < next; i++) {
          point.fromBufferAttribute(position, index ? index.getX(i) : i);
          if (sphere.center.distanceTo(point) > sphere.radius + 1e-6 || !box.containsPoint(point)) outside++;
        }
        // A cell is much smaller than the whole mesh, or culling could leave nothing out.
        expect(sphere.radius).toBeLessThan(CHUNKING.cell * 1.5);
      }
      expect(next).toBe(triangleCount(source) * 3);
      expect(outside).toBe(0);
    }
  }, 60_000);

  it("replace a large mesh with a group of its name that shares buffers and keeps its settings", () => {
    const scene = new THREE.Scene();
    const material = new THREE.MeshLambertMaterial();
    const large = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, 100, 100).rotateX(-Math.PI / 2), material);
    large.name = "buildings";
    large.castShadow = large.receiveShadow = true;
    const small = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    small.name = "terrain";
    scene.add(large, small);
    const [split, ...others] = chunkScene(scene);
    expect(others).toEqual([]);
    const group = scene.getObjectByName("buildings")!;
    expect(group).toBeInstanceOf(THREE.Group);
    expect(group.children).toHaveLength(split!.chunks.length);
    expect(scene.getObjectByName("terrain")).toBe(small);
    for (const { mesh } of split!.chunks) {
      expect([mesh.material, mesh.castShadow, mesh.receiveShadow, mesh.frustumCulled]).toEqual([material, true, true, true]);
      expect(mesh.geometry.getAttribute("position")).toBe(split!.whole.getAttribute("position"));
      expect(mesh.geometry.getIndex()).toBe(split!.whole.getIndex());
    }
    expect(split!.chunks.reduce((sum, c) => sum + c.mesh.geometry.drawRange.count, 0)).toBe(100 * 100 * 6);

    // Seen from above one corner, three's own frustum test leaves out cells.
    const camera = new THREE.PerspectiveCamera(50, 1, 1, 5000);
    camera.position.set(-400, 100, -400);
    camera.lookAt(-480, 0, -480);
    camera.updateMatrixWorld();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const inView = split!.chunks.filter(({ mesh }) => frustum.intersectsObject(mesh)).length;
    expect(inView).toBeGreaterThan(0);
    expect(inView).toBeLessThan(split!.chunks.length / 2);
  });

  it("take their size from ?cell=N for measurement, and fall back to the default for nonsense", () => {
    expect(cellFromQuery(null)).toBe(CHUNKING.cell);
    expect(cellFromQuery("768")).toBe(768);
    expect(cellFromQuery("192")).toBe(192);
    for (const bad of ["", "abc", "0", "-5", "10", "1e9", "NaN"]) expect(cellFromQuery(bad)).toBe(CHUNKING.cell);
    const scene = new THREE.Scene();
    const large = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, 100, 100).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial());
    large.name = "buildings";
    scene.add(large);
    const [coarse] = chunkScene(scene, 1536);
    expect(coarse!.chunks.length).toBeLessThanOrEqual(4);
    const fine = new THREE.Scene();
    const again = large.clone();
    again.geometry = new THREE.PlaneGeometry(1000, 1000, 100, 100).rotateX(-Math.PI / 2);
    fine.add(again);
    expect(chunkScene(fine, 192)[0]!.chunks.length).toBeGreaterThan(coarse!.chunks.length);
  });

  it("take a size per mesh from ?cell=name:N,name:N, the default for the others", () => {
    expect(cellFromQuery("buildings:192,terrain:768")).toEqual({ buildings: 192, terrain: 768 });
    expect(cellFromQuery("roof-snow:192,bogus:5,buildings:x")).toEqual({ "roof-snow": 192 });
    const scene = new THREE.Scene();
    const material = new THREE.MeshLambertMaterial();
    for (const name of ["buildings", "terrain"]) {
      const large = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, 100, 100).rotateX(-Math.PI / 2), material);
      large.name = name;
      scene.add(large);
    }
    const split = chunkScene(scene, { buildings: 192 });
    const count = (name: string): number => split.find((s) => s.name === name)!.chunks.length;
    expect(count("buildings")).toBeGreaterThan(count("terrain"));
  });

  it("are hidden only when wholly past the fog, measured as fog is, and details sooner", () => {
    const cell = (x: number, z: number, detail = false): Chunk =>
      ({ mesh: new THREE.Mesh(), sphere: new THREE.Sphere(new THREE.Vector3(x, 0, z), 50), detail });
    const camera = new THREE.PerspectiveCamera();
    camera.lookAt(0, 0, -1);
    const near = cell(0, -300);
    const edge = cell(0, -940);
    const beyond = cell(0, -960);
    // Far to the side but not deep in view: fog has not covered it, so it stays.
    const side = cell(2000, -100);
    const paintNear = cell(0, -440, true);
    const paintFar = cell(0, -500, true);
    const all = [near, edge, beyond, side, paintNear, paintFar];
    cullByDistance(all, camera, 900);
    expect(all.map((c) => c.mesh.visible)).toEqual([true, true, false, true, true, false]);
    // Coming closer shows them again.
    camera.position.z = -400;
    cullByDistance(all, camera, 900);
    expect(all.every((c) => c.mesh.visible)).toBe(true);
  });
});

describe("dropping CPU data after upload", () => {
  it("frees the real terrain and buildings and rebuilds them byte for byte", async () => {
    const world = await loadRealWorld();
    const collision = new FootprintCollision(world);
    const heights = (): number[] => [-300, -87, 0, 120].map((x) => collision.surfaceHeight(x, -84));
    const before = heights();
    for (const build of [() => terrainGeometry(world.terrain), () => campusBuildingsGeometry(world)]) {
      const ordered = orderByCell(build(), CHUNKING.cell).geometry;
      const released = releaseAfterUpload(ordered, () => orderByCell(build(), CHUNKING.cell).geometry);
      const original = copyOf(ordered);
      const bytes = original.reduce((sum, a) => sum + a.length * 4, 0);
      expect(released.freedBytes()).toBe(0);
      // Two rounds: a context can be lost more than once.
      for (let round = 0; round < 2; round++) {
        upload(ordered);
        expect(released.freedBytes()).toBe(bytes);
        expect(ordered.getAttribute("position").array).toBeNull();
        // The counts three draws with survive.
        expect(ordered.getAttribute("position").count).toBeGreaterThan(10_000);
        released.restore();
        expect(released.freedBytes()).toBe(0);
        expect(copyOf(ordered)).toEqual(original);
      }
    }
    expect(heights()).toEqual(before);
  }, 60_000);

  it("rebuilds in turns when it is told how, to the very bytes of the one-go restore (PERF-101.5)", () => {
    const build = (): THREE.BufferGeometry => new THREE.PlaneGeometry(2000, 2000, 150, 150).rotateX(-Math.PI / 2);
    const ordered = orderByCell(build(), CHUNKING.cell).geometry;
    const original = copyOf(ordered);
    const released = releaseAfterUpload(
      ordered, () => orderByCell(build(), CHUNKING.cell).geometry,
      function* () {
        const { geometry } = yield* orderByCellSteps(build(), CHUNKING.cell);
        return geometry;
      },
    );
    upload(ordered);
    expect(ordered.getAttribute("position").array).toBeNull();
    const steps = released.restoreSteps();
    let turns = 0;
    while (!steps.next().done) turns++;
    expect(turns).toBeGreaterThan(3);
    expect(released.freedBytes()).toBe(0);
    expect(copyOf(ordered)).toEqual(original);
  });

  it("restores in one turn when there is no stepwise rebuild", () => {
    const build = (): THREE.BufferGeometry => new THREE.PlaneGeometry(10, 10, 4, 4);
    const geometry = build();
    const original = copyOf(geometry);
    const released = releaseAfterUpload(geometry, build);
    upload(geometry);
    const steps = released.restoreSteps();
    let turns = 0;
    while (!steps.next().done) turns++;
    expect(turns).toBeLessThanOrEqual(1);
    expect(copyOf(geometry)).toEqual(original);
  });

  it("refuses to restore from a rebuild that does not match", () => {
    const geometry = new THREE.PlaneGeometry(1, 1, 2, 2);
    const released = releaseAfterUpload(geometry, () => new THREE.PlaneGeometry(1, 1, 3, 3));
    upload(geometry);
    expect(() => released.restore()).toThrow(/Could not rebuild/);
  });
});

describe("warm-up", () => {
  const scene = (): { scene: THREE.Scene; hidden: THREE.Mesh; light: THREE.PointLight } => {
    const root = new THREE.Scene();
    const hidden = new THREE.Mesh();
    hidden.visible = false;
    const light = new THREE.PointLight();
    light.visible = false;
    root.add(hidden, light);
    return { scene: root, hidden, light };
  };

  it("compiles first, then draws once with everything forced in", async () => {
    const { scene: root, hidden, light } = scene();
    const steps: string[] = [];
    await warmUp({
      scene: root,
      compile: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        steps.push("compiled");
      },
      draw: () => steps.push(`draw ${hidden.visible} ${hidden.frustumCulled} ${light.visible}`),
    });
    expect(steps).toEqual(["compiled", "draw true false false"]);
    expect([hidden.visible, hidden.frustumCulled]).toEqual([false, true]);
  });

  it("does not hold Play back for ever when the driver never reports ready", async () => {
    let draws = 0;
    await warmUp({ scene: scene().scene, compile: () => new Promise(() => {}), draw: () => draws++, timeoutMs: 10 });
    expect(draws).toBe(1);
  });

  it("compiles in the background only where the driver can, which three would otherwise warn about", async () => {
    for (const parallel of [true, false]) {
      const calls: string[] = [];
      await compileShaders({
        extensions: { has: () => parallel },
        compile: () => { calls.push("compile"); },
        compileAsync: async () => { calls.push("compileAsync"); },
      } as unknown as THREE.WebGLRenderer, new THREE.Scene(), new THREE.PerspectiveCamera());
      expect(calls).toEqual([parallel ? "compileAsync" : "compile"]);
    }
  });

  it("draws one cell of a split mesh, which uploads the buffers all of them share", async () => {
    const root = new THREE.Scene();
    const large = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, 100, 100).rotateX(-Math.PI / 2));
    large.name = "terrain";
    root.add(large);
    const [split] = chunkScene(root);
    const rest = new Set<THREE.Object3D>(split!.chunks.slice(1).map((c) => c.mesh));
    let drawn: boolean[] = [];
    await warmUp({
      scene: root, leaveOut: rest, compile: async () => {},
      draw: () => { drawn = split!.chunks.map((c) => c.mesh.visible); },
    });
    expect(drawn).toEqual(split!.chunks.map((_, i) => i === 0));
    expect(split!.chunks.every((c) => c.mesh.visible)).toBe(true);
  });

  it("forces the scene in group by group, with a turn between, and draws the real view after each (PERF-101.5)", async () => {
    const root = new THREE.Scene();
    const mesh = (name: string, side: number): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, side, side));
      m.name = name;
      return m;
    };
    // 4 + 4 + 40,401 + 4 vertices, and a light that is left as it is.
    const [a, b, big, c] = [mesh("a", 1), mesh("b", 1), mesh("big", 200), mesh("c", 1)];
    const lamp = new THREE.PointLight();
    const inner = mesh("inner", 1);
    c.add(inner);
    root.add(a, b, big, c, lamp);
    expect(warmBatches(root, 10_000).map((batch) => batch.map((o) => o.name))).toEqual([["a", "b"], ["big"], ["c"]]);

    const log: string[] = [];
    const seen = (): string => [a, b, big, c, inner].filter((o) => o.visible).map((o) => o.name).join("+");
    for (const o of [a, b, big, c, inner]) o.visible = o === a;
    await warmUp({
      scene: root, compile: async () => {}, batchVertices: 10_000,
      draw: () => log.push(`forced ${seen()} culled=${a.frustumCulled}`),
      after: () => log.push(`real ${seen()} culled=${a.frustumCulled}`),
      yieldNow: async () => void log.push("turn"),
    });
    expect(log).toEqual([
      "forced a+b culled=false", "real a culled=true", "turn",
      "forced big culled=false", "real a culled=true", "turn",
      "forced c+inner culled=false", "real a culled=true", "turn",
    ]);
  });

  it("uploads each texture of the scene once, one at a time with a turn between, before the forced frames (PERF-101.5)", async () => {
    const root = new THREE.Scene();
    const shared = new THREE.Texture();
    const own = new THREE.Texture();
    const normal = new THREE.Texture();
    const a = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: shared, normalMap: normal }));
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), [new THREE.MeshBasicMaterial({ map: shared }), new THREE.MeshBasicMaterial({ map: own })]);
    root.add(a, b);
    expect(new Set(sceneTextures(root))).toEqual(new Set([shared, own, normal]));
    expect(sceneTextures(root)).toHaveLength(3);

    const log: string[] = [];
    await warmUp({
      scene: root, compile: async () => {}, batchVertices: 1,
      initTexture: () => void log.push("upload"),
      draw: () => log.push("forced"), after: () => log.push("real"),
      yieldNow: async () => void log.push("turn"),
      uploadSliceMs: 0,
    });
    const firstDraw = log.indexOf("forced");
    expect(log.slice(0, firstDraw).filter((l) => l === "upload")).toHaveLength(3);
    expect(log.slice(0, firstDraw).filter((l) => l === "turn")).toHaveLength(3);
  });

  it("puts every flag back", () => {
    const { scene: root, hidden } = scene();
    showEverything(root)();
    expect([hidden.visible, hidden.frustumCulled, root.visible]).toEqual([false, true, true]);
  });
});

describe("seasons after the split", () => {
  it("still take the snow off split roofs, and put it back", async () => {
    const world = await loadRealWorld();
    const root = new THREE.Scene();
    const buildings = new THREE.Mesh(campusBuildingsGeometry(world), new THREE.MeshLambertMaterial());
    buildings.name = "buildings";
    root.add(buildings);
    const collision = new FootprintCollision(world);
    const layer = await roofSnow({ scene: root, collision } as unknown as LookContext);
    const choose = (season: string): void => {
      root.userData.environment = { time: "dusk", weather: "clear", season };
      layer.update!({ dt: 0, elapsed: 0, focus: { x: 0, y: 0, z: 0 } });
    };
    // As when the saved choice is summer: the caps are already hidden when they are split.
    choose("summer");
    expect(chunkScene(root).map((split) => split.name)).toContain("roof-snow");
    const caps = root.getObjectByName("roof-snow")!;
    expect(caps.children.length).toBeGreaterThan(1);
    expect(caps.visible).toBe(false);
    choose("winter");
    expect(caps.visible).toBe(true);
    choose("summer");
    expect(caps.visible).toBe(false);
  }, 30_000);
});

describe("layers added during loading", () => {
  it("get the size already set, and only one may draw", () => {
    const sizes: unknown[] = [];
    const look = createLook({} as LookContext, []);
    look.resize(800, 600, 1.5);
    look.add(() => ({ resize: (...size) => { sizes.push(size); }, render: () => {} }));
    expect(sizes).toEqual([[800, 600, 1.5]]);
    expect(() => look.add(() => ({ render: () => {} }))).toThrow(/Only one layer/);
  });
});
