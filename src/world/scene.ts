/** Gray-box meshes. One draw call each for terrain and buildings. */
import * as THREE from "three";
import { groupRings } from "../core/geometry2d.ts";
import { finish, type Steps } from "../core/slice.ts";
import { startStage } from "../core/perf.ts";
import { mergeSteps } from "../render/mergeSteps.ts";
import { GROUND_STYLE, rasterize } from "../ui/mapDraw.ts";
import { buildingExtent } from "./collision.ts";
import type { Building, WorldData, TerrainGrid } from "./types.ts";

const HIGHLIGHT = new Set(["way/21340756"]);

/** The drawn ground. `sampleTerrain` must follow the same two triangles per cell. */
export function terrainGeometry(terrain: TerrainGrid): THREE.BufferGeometry {
  const { minX, minZ, cellSize, cols, rows, heights } = terrain;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      positions.set([minX + c * cellSize, heights[i]!, minZ + r * cellSize], i * 3);
      uvs.set([c / (cols - 1), 1 - r / (rows - 1)], i * 2);
    }
  }
  const index: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  return geometry;
}

function buildTerrain(world: WorldData, anisotropy: number): THREE.Mesh {
  const { minX, minZ, cellSize, cols, rows } = world.terrain;
  const geometry = terrainGeometry(world.terrain);
  // Lets its CPU copy be dropped after upload (render/release.ts).
  geometry.userData.rebuild = () => terrainGeometry(world.terrain);

  const { canvas } = rasterize(world, minX, minZ, (cols - 1) * cellSize, (rows - 1) * cellSize, 4096, GROUND_STYLE);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: texture }));
}

function toShapes(rings: Float32Array[]): THREE.Shape[] {
  const points = (ring: Float32Array): THREE.Vector2[] =>
    // Shape space is (x, -z) so that the extrusion axis becomes world +y after rotation.
    Array.from({ length: ring.length / 2 }, (_, i) => new THREE.Vector2(ring[i * 2]!, -ring[i * 2 + 1]!));
  return groupRings(rings).map(({ outer, holes }) => {
    const contour = points(outer);
    // ExtrudeGeometry only fixes hole winding when it also has to reverse the outline,
    // so always hand it an outline that needs reversing.
    if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
    const shape = new THREE.Shape(contour);
    shape.holes = holes.map((hole) => new THREE.Path(points(hole)));
    return shape;
  });
}

/** The prism for one building, in world coordinates. */
export function buildingGeometry(world: WorldData, building: Building): THREE.ExtrudeGeometry {
  const { base, top } = buildingExtent(world, building);
  const geometry = new THREE.ExtrudeGeometry(toShapes(building.rings), { depth: top - base, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, base, 0);
  return geometry;
}

function buildingColor(building: Building, index: number): THREE.Color {
  if (HIGHLIGHT.has(building.id)) return new THREE.Color("#d9a066");
  // A little deterministic variation so neighbouring blocks stay distinct.
  return new THREE.Color().setHSL(0.09, 0.07, 0.6 + ((index * 37) % 11) / 100);
}

/** Buildings made between two turns of the browser. */
const BUILDINGS_PER_TURN = 24;

/**
 * The prisms in turns of a few dozen buildings, for `sliced`; the merge at the end is one call. `include`
 * keeps to some buildings (a ring of the progressive load); colours still follow the index in the world.
 */
export function* buildBuildingsSteps(world: WorldData): Steps<THREE.Mesh> {
  return (yield* buildSomeBuildingsSteps(world))!;
}

/** The same for some buildings only; null when none are solid. */
export function* buildSomeBuildingsSteps(world: WorldData, include?: ReadonlySet<string>): Steps<THREE.Mesh | null> {
  const parts: THREE.BufferGeometry[] = [];
  for (const [index, building] of world.buildings.entries()) {
    if (!building.solid || (include && !include.has(building.id))) continue;
    const geometry = buildingGeometry(world, building);
    geometry.deleteAttribute("uv");
    const color = buildingColor(building, index);
    const colors = new Float32Array(geometry.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([color.r, color.g, color.b], i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
    if (parts.length % BUILDINGS_PER_TURN === 0) yield;
  }
  yield;
  if (!parts.length) return null;
  const merged = yield* mergeSteps(parts);
  parts.forEach((part) => part.dispose());
  return new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ vertexColors: true }));
}

export function buildScene(world: WorldData, anisotropy: number): THREE.Scene {
  return finish(buildSceneSteps(world, anisotropy));
}

/** The same scene in turns (the ground first, then the buildings a few dozen at a time), for `sliced`. */
export function* buildSceneSteps(world: WorldData, anisotropy: number, options: { buildings?: boolean } = {}): Steps<THREE.Scene> {
  const scene = new THREE.Scene();
  const sky = new THREE.Color("#b9cbe0");
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 250, 900);
  const hemisphere = new THREE.HemisphereLight("#eef4ff", "#6b6250", 1.6);
  hemisphere.name = "hemisphere";
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight("#fff2dc", 1.8);
  sun.position.set(-0.6, 1, 0.5);
  sun.name = "sun";
  scene.add(sun);

  const endTerrain = startStage("terrain");
  const terrain = buildTerrain(world, anisotropy);
  terrain.name = "terrain";
  scene.add(terrain);
  endTerrain();
  yield;

  const endBuildings = startStage("buildings");
  if (options.buildings === false) {
    // The progressive load makes them ring by ring (render/progressive): a group to put the rings in.
    const group = new THREE.Group();
    group.name = "buildings";
    scene.add(group);
    endBuildings();
    return scene;
  }
  const buildings = yield* buildBuildingsSteps(world);
  buildings.name = "buildings";
  scene.add(buildings);
  endBuildings();
  return scene;
}
