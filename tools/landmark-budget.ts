/**
 * PERF-503: what the hand-built landmarks cost in triangles and draw calls, per landmark, in total
 * and at the five fixed review poses. Shared by `tools/landmark-triangles.ts` (the report) and
 * `tests/triangle-budget.test.ts` (the ceilings). Budgets and reasons: `docs/performance-budgets.md`.
 *
 * Counts are exact and need no GPU: they are the triangles of the merged "buildings" mesh, split
 * into 384 m ground cells exactly as `render/chunks.ts` does, and a cell is drawn when its bounding
 * sphere is inside the pose's view frustum and not past the end of the fog, as three and
 * `cullByDistance` decide it.
 */
import * as THREE from "three";
import overrides from "../data/facade-overrides.json" with { type: "json" };
import tags from "../data/facade-osm-tags.json" with { type: "json" };
import { EXPLORE } from "../src/camera/orbit.ts";
import { CHUNKING } from "../src/render/chunks.ts";
import { CAMERA_FAR } from "../src/render/cameraFar.ts";
import { facadeSteps } from "../src/render/facades/geometry.ts";
import type { FacadeOverride, OsmStyleTags } from "../src/render/facades/style.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { HAZE } from "../src/render/layers/sky.ts";
import { POSES } from "../src/render/poses.ts";
import { finish } from "../src/core/slice.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import type { WorldData } from "../src/world/types.ts";

export type Tier = "hero" | "medium" | "minor";

/** Triangles one landmark may have, by prominence. Today's largest of each tier sits just under it. */
export const TIER_CEILING: Record<Tier, number> = { hero: 11_500, medium: 5_500, minor: 2_700 };

/** Two heroes are far heavier than the rest and are held to their own ceilings (docs/performance-budgets.md). */
export const OWN_CEILING: Record<string, number> = { libraries: 23_500, strathcona: 15_000 };

/**
 * Tiers are assigned by name, by prominence (how much of a pose the building fills and how long a
 * player looks at it), never by triangle count: a landmark that grows must not promote itself.
 * A landmark in neither list is minor, so a new one starts at the lowest ceiling.
 */
export const HERO = new Set([
  "libraries", "arts", "macdonald-engineering", "strathcona", "burnside", "duff-medical", "mcintyre",
  "otto-maass", "james-administration", "strathcona-music",
]);
export const MEDIUM = new Set([
  "leacock", "macdonald-harrington", "redpath-museum", "wong", "roddick-gates", "schulich", "davis-house",
  "morrice", "douglas-hall", "elizabeth-wirth", "mccall-macbain-house", "mccord", "mctavish", "adams", "brown",
  "sports-complex", "pulp-paper", "birks", "tennis-courts", "purvis", "molson-stadium", "mcconnell-engineering",
  "university-centre", "royal-victoria-college", "neurological-institute",
]);

export const ceilingOf = (name: string): number => OWN_CEILING[name] ?? TIER_CEILING[tierOf(name)];

export interface Row {
  name: string;
  tier: Tier;
  triangles: number;
  /** Ground cells (draw calls of the buildings mesh) holding at least one of its triangles. */
  cells: number;
  /** Draw calls it adds: cells that hold only its triangles. Landmarks share one mesh and material. */
  addedDraws: number;
  /** Per pose: its triangles in cells that are drawn. */
  inView: Record<string, number>;
}

export interface PoseView {
  /** Triangles of the whole buildings mesh in drawn cells, and the draws it makes. */
  buildings: number;
  buildingDraws: number;
  landmarks: number;
}

export interface Measure {
  rows: Row[];
  total: number;
  poses: Record<string, PoseView>;
}

const KEY = (x: number, z: number): number =>
  (Math.floor(x / CHUNKING.cell) + 32768) * 65536 + (Math.floor(z / CHUNKING.cell) + 32768);

export function tierOf(name: string): Tier {
  return HERO.has(name) ? "hero" : MEDIUM.has(name) ? "medium" : "minor";
}

interface Cell {
  box: THREE.Box3;
  points: number[];
  generic: number;
  landmark: number;
  /** Triangles by landmark index. */
  by: Map<number, number>;
}

export function measureLandmarks(world: WorldData): Measure {
  const built = buildLandmarks(world);
  const generic = finish(facadeSteps(world, {
    tags: tags as Record<string, OsmStyleTags>,
    overrides: overrides as unknown as Record<string, FacadeOverride>,
    exclude: built.replaced,
  }));
  const cells = new Map<number, Cell>();
  const cellFor = (key: number): Cell => {
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = { box: new THREE.Box3(), points: [], generic: 0, landmark: 0, by: new Map() }));
    return cell;
  };
  const visit = (geometry: THREE.BufferGeometry, start: number, count: number, on: (cell: Cell) => void): void => {
    const p = geometry.getAttribute("position");
    const index = geometry.getIndex();
    const at = (corner: number): number => (index ? index.getX(corner) : corner);
    for (let t = start / 3; t < (start + count) / 3; t++) {
      let x = 0, z = 0;
      for (let k = 0; k < 3; k++) {
        x += p.getX(at(t * 3 + k)) / 3;
        z += p.getZ(at(t * 3 + k)) / 3;
      }
      const cell = cellFor(KEY(x, z));
      for (let k = 0; k < 3; k++) cell.points.push(p.getX(at(t * 3 + k)), p.getY(at(t * 3 + k)), p.getZ(at(t * 3 + k)));
      on(cell);
    }
  };
  const genericCount = (generic.geometry.getIndex() ?? generic.geometry.getAttribute("position")).count;
  visit(generic.geometry, 0, genericCount, (cell) => { cell.generic++; });
  const names = built.ranges.map((r) => r.name);
  built.ranges.forEach((range, i) => {
    visit(built.geometry, range.start, range.count, (cell) => { cell.landmark++; cell.by.set(i, (cell.by.get(i) ?? 0) + 1); });
  });

  // Bounding spheres as `orderByCell` makes them: centre of the box, radius to the farthest vertex.
  const spheres = new Map<Cell, THREE.Sphere>();
  const v = new THREE.Vector3();
  for (const cell of cells.values()) {
    for (let i = 0; i < cell.points.length; i += 3) cell.box.expandByPoint(v.set(cell.points[i]!, cell.points[i + 1]!, cell.points[i + 2]!));
    const sphere = new THREE.Sphere(cell.box.getCenter(new THREE.Vector3()), 0);
    for (let i = 0; i < cell.points.length; i += 3) {
      sphere.radius = Math.max(sphere.radius, sphere.center.distanceTo(v.set(cell.points[i]!, cell.points[i + 1]!, cell.points[i + 2]!)));
    }
    spheres.set(cell, sphere);
    cell.points = [];
  }

  const poses: Measure["poses"] = {};
  const drawn: Record<string, Set<Cell>> = {};
  for (const [name, pose] of Object.entries(POSES)) {
    const camera = new THREE.PerspectiveCamera(EXPLORE.fov, 16 / 9, EXPLORE.near, CAMERA_FAR);
    const place = (p: typeof pose.eye): [number, number, number] => [p.x, sampleTerrain(world.terrain, p.x, p.z) + p.height, p.z];
    camera.position.set(...place(pose.eye));
    camera.lookAt(...place(pose.target));
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const forward = camera.getWorldDirection(new THREE.Vector3());
    const seen = new Set<Cell>();
    let buildings = 0, landmarks = 0;
    for (const cell of cells.values()) {
      const sphere = spheres.get(cell)!;
      if (!frustum.intersectsSphere(sphere)) continue;
      if (v.subVectors(sphere.center, camera.position).dot(forward) - sphere.radius > HAZE.far) continue;
      seen.add(cell);
      buildings += cell.generic + cell.landmark;
      landmarks += cell.landmark;
    }
    drawn[name] = seen;
    poses[name] = { buildings, buildingDraws: seen.size, landmarks };
  }

  const rows = built.ranges.map((range, i): Row => {
    const triangles = range.count / 3;
    const touched = [...cells.values()].filter((c) => c.by.has(i));
    return {
      name: names[i]!, tier: tierOf(names[i]!), triangles,
      cells: touched.length,
      addedDraws: touched.filter((c) => c.generic === 0 && c.by.size === 1).length,
      inView: Object.fromEntries(Object.keys(POSES).map((p) => [p, touched.reduce((s, c) => s + (drawn[p]!.has(c) ? c.by.get(i)! : 0), 0)])),
    };
  });
  return { rows, total: rows.reduce((s, r) => s + r.triangles, 0), poses };
}
