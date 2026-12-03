/** All static ground geometry, built without a DOM so tests can run it on the real pack. */
import { finish, type Steps } from "../../../core/slice.ts";
import { sampleTerrain } from "../../../world/terrain.ts";
import type { Solid } from "../../../world/collision.ts";
import type { Building, WorldData } from "../../../world/types.ts";
import { landmarkSolids } from "../../landmarks/build.ts";
import { drape, ribbonPolygons } from "./drape.ts";
import { curbs, snowbank, Y_PLAZA, type EdgeContext } from "./edges.ts";
import { BuildingIndex, RibbonIndex } from "./lookup.ts";
import { crosswalk, laneLines } from "./markings.ts";
import { MeshBuilder, planarUv } from "./mesh.ts";
import { stairs, treadsOf, type StairTread } from "./stairs.ts";
import { retainingWallSteps } from "./walls.ts";
import { ribbonsOf, type Ribbon, type Role, type Surface } from "./ways.ts";

/**
 * Height of each surface above the terrain, in metres. Where two overlap the higher one shows:
 * footways pass under roads (so only a painted crossing is visible on the asphalt).
 */
export const LIFT = {
  pathAsphalt: 0.016, concrete: 0.019, pavers: 0.022, wood: 0.025, road: 0.032, roadOther: 0.035, paint: 0.042,
} as const;

/** Montreal's street grid is turned from true north; paving patterns follow it. */
const GRID_ANGLE = -0.58;
const TILE: Record<Surface, number> = { asphalt: 4, concrete: 4, pavers: 3.2, wood: 2 };

export type SurfaceKey = `${"road" | "walk"}-${Surface}`;

export const surfaceLift = (role: Role, surface: Surface): number => {
  if (role === "road") return surface === "asphalt" ? LIFT.road : LIFT.roadOther;
  return surface === "asphalt" ? LIFT.pathAsphalt : LIFT[surface];
};

export interface SurfaceMesh {
  surface: Surface;
  lift: number;
  mesh: MeshBuilder;
}

/** Road, sidewalk and path surfaces, one mesh per material, cut away where a landmark stands. */
export function buildSurfaces(world: WorldData, context: EdgeContext = edgeContext(world)): Map<SurfaceKey, SurfaceMesh> {
  return finish(surfaceSteps(world, context));
}

/** A part of the ground, by a point on it: the polygons of a ring of the progressive load (PERF-506). */
export type Region = (x: number, z: number) => boolean;

/** The middle of a polygon's box: the point that decides which ring (see render/progressive/plan.ts) lays it. */
const middleOf = (polygon: readonly (readonly [number, number])[]): [number, number] => {
  let [minX, minZ, maxX, maxZ] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of polygon) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return [(minX + maxX) / 2, (minZ + maxZ) / 2];
};

/**
 * The same build in steps, one per way, for `sliced`. With `region` only the polygons whose middle lies in it
 * are laid: each polygon is laid on its own, so the region's meshes hold exactly the triangles the whole would.
 */
export function* surfaceSteps(world: WorldData, context: EdgeContext, region?: Region): Steps<Map<SurfaceKey, SurfaceMesh>> {
  const out = new Map<SurfaceKey, SurfaceMesh>();
  for (const ribbon of ribbonsOf(world)) {
    if (ribbon.role === "steps") continue;
    const key: SurfaceKey = `${ribbon.role === "road" ? "road" : "walk"}-${ribbon.surface}`;
    let entry = out.get(key);
    if (!entry) {
      out.set(key, (entry = { surface: ribbon.surface, lift: surfaceLift(ribbon.role, ribbon.surface), mesh: new MeshBuilder() }));
    }
    // Asphalt wear runs along each road, so its texture is turned to follow the way's chord.
    const p = ribbon.points;
    const along = Math.atan2(p[p.length - 1]! - p[1]!, p[p.length - 2]! - p[0]!);
    const uv = planarUv(TILE[ribbon.surface], ribbon.surface === "asphalt" ? along : GRID_ANGLE);
    for (const polygon of ribbonPolygons(ribbon.points, ribbon.halfWidth)) {
      if (region && !region(...middleOf(polygon))) continue;
      drape(entry.mesh, world.terrain, polygon, entry.lift, uv, context.landmarks);
    }
    yield;
  }
  if (world.ways.some((way) => way.id === Y_PLAZA.way)) {
    let entry = out.get("road-pavers");
    if (!entry) out.set("road-pavers", (entry = { surface: "pavers", lift: LIFT.roadOther, mesh: new MeshBuilder() }));
    const rim = (i: number): [number, number] => [
      Y_PLAZA.x + Math.cos((i / 24) * Math.PI * 2) * Y_PLAZA.radius,
      Y_PLAZA.z + Math.sin((i / 24) * Math.PI * 2) * Y_PLAZA.radius,
    ];
    for (let i = 0; i < 24; i++) {
      const piece: [number, number][] = [[Y_PLAZA.x, Y_PLAZA.z], rim(i), rim(i + 1)];
      if (region && !region(...middleOf(piece))) continue;
      drape(entry.mesh, world.terrain, piece, entry.lift, planarUv(TILE.pavers, GRID_ANGLE), context.landmarks);
    }
  }
  return out;
}

/**
 * The prisms of hand-built landmarks that stand on the ground, which reach past their footprints,
 * as outlines. Pieces overhead, such as an arch over a path, take up no ground.
 */
export function landmarkOutlines(world: WorldData): Building[] {
  // Made once: they are small, and the landmarks themselves are dropped after loading, so a later
  // call (the grass, when summer comes) would build every landmark again, 350-480 ms in one task.
  let found = outlines.get(world);
  if (!found) outlines.set(world, (found = outlinesOf(world, landmarkSolids(world))));
  return found;
}

const outlines = new WeakMap<WorldData, Building[]>();

function outlinesOf(world: WorldData, solids: readonly Solid[]): Building[] {
  const underneath = (ring: Float32Array): number => {
    let height = -Infinity;
    for (let i = 0; i < ring.length; i += 2) height = Math.max(height, sampleTerrain(world.terrain, ring[i]!, ring[i + 1]!));
    return height;
  };
  return solids
    .filter((solid) => solid.floor || solid.base <= underneath(solid.rings[0]!) + 0.5)
    .map((solid, i): Building =>
      ({ id: `landmark/${i}`, rings: solid.rings, height: 0, heightSource: "default", solid: true }));
}

/**
 * How far from a hand-built landmark the hillside is left as plain ground. The elevation grid is
 * steep right where a landmark was levelled into the slope, and the stone faces there read as bare
 * dark patches around the building, not as a wall. Mapped ground (lawn, snow, paths) shows instead.
 */
export const LANDMARK_CLEAR = 24;

const HALO = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]] as const;

export function nearLandmark(landmarks: BuildingIndex, x: number, z: number): boolean {
  if (!landmarks.near(x - LANDMARK_CLEAR, z - LANDMARK_CLEAR, x + LANDMARK_CLEAR, z + LANDMARK_CLEAR)) return false;
  return landmarks.inside(x, z) || [0.5, 1].some((reach) =>
    HALO.some(([dx, dz]) => landmarks.inside(x + dx * LANDMARK_CLEAR * reach, z + dz * LANDMARK_CLEAR * reach)));
}

export function edgeContext(world: WorldData): EdgeContext {
  const landmarks = landmarkOutlines(world);
  return {
    grid: world.terrain,
    ribbons: new RibbonIndex(ribbonsOf(world)),
    buildings: new BuildingIndex([...world.buildings, ...landmarks]),
    landmarks: new BuildingIndex(landmarks),
  };
}

/** The treads that `buildDetails` draws, for collision. `solids` are the built landmarks' prisms. */
export function stairTreads(world: WorldData, solids: readonly Solid[]): StairTread[] {
  const landmarks = new BuildingIndex(outlinesOf(world, solids));
  return ribbonsOf(world)
    .filter((ribbon) => ribbon.role === "steps")
    .flatMap((ribbon) => treadsOf(world.terrain, ribbon, (x, z) => landmarks.inside(x, z)));
}

/** Paint, curbs, stairs and steep stone faces. */
export function buildDetails(world: WorldData, context: EdgeContext = edgeContext(world)) {
  return finish(detailSteps(world, context));
}

/** Which ways a pass of the details takes, and whether it makes the stone faces (those come once, with the first pass). */
export interface DetailPart {
  ribbon?: (ribbon: Ribbon) => boolean;
  walls?: boolean;
}

/** The same build in steps, one per way, for `sliced`. `part` makes a share of it: a ring of the progressive load. */
export function* detailSteps(world: WorldData, context: EdgeContext, part: DetailPart = {}) {
  const white = new MeshBuilder();
  const yellow = new MeshBuilder();
  const kerbs = new MeshBuilder();
  const steps = new MeshBuilder();
  const walls = new MeshBuilder();
  const coping = new MeshBuilder();
  const counts = { crossingsPainted: 0, roadsWithLanes: 0, stairWays: 0, treads: 0, wallTriangles: 0 };
  for (const ribbon of ribbonsOf(world)) {
    if (part.ribbon && !part.ribbon(ribbon)) continue;
    if (ribbon.role === "road") {
      curbs(kerbs, context, ribbon);
      laneLines(white, yellow, world.terrain, ribbon, context.ribbons, LIFT.paint, context.landmarks);
      if (ribbon.lanes >= 2) counts.roadsWithLanes++;
    }
    if (crosswalk(white, world.terrain, ribbon, context.ribbons, LIFT.paint + 0.003, context.landmarks) > 0) {
      counts.crossingsPainted++;
    }
    if (ribbon.role === "steps") {
      counts.stairWays++;
      counts.treads += stairs(steps, world.terrain, ribbon, (x, z) => context.landmarks.inside(x, z));
    }
    yield;
  }
  if (part.walls !== false) {
    counts.wallTriangles = yield* retainingWallSteps(walls, coping, world.terrain, context.buildings,
      (x, z) => nearLandmark(context.landmarks, x, z));
  }
  return { white, yellow, curbs: kerbs, stairs: steps, walls, coping, counts };
}


/**
 * Side of a snowbank cell, in metres. The banks are thin and cheap, so the cells are wide: a narrower cell (it was 480 m)
 * put a dozen separate meshes of one material in view from a landmark, a dozen of the draw calls the smoke limits count.
 */
export const SNOWBANK_CELL = 960;

/** Snowbanks in square chunks, so the ones behind the camera are not drawn. */
export function buildSnowbanks(world: WorldData, chunk = SNOWBANK_CELL, context: EdgeContext = edgeContext(world)): MeshBuilder[] {
  return finish(snowbankSteps(world, chunk, context));
}

/** The same build in steps, one per way, for `sliced`; `ribbon` takes some ways only (a ring of the progressive load). */
export function* snowbankSteps(
  world: WorldData, chunk: number, context: EdgeContext, ribbon?: (ribbon: Ribbon) => boolean,
): Steps<MeshBuilder[]> {
  const chunks = new Map<string, MeshBuilder>();
  const meshAt = (x: number, z: number): MeshBuilder => {
    const key = `${Math.floor(x / chunk)},${Math.floor(z / chunk)}`;
    let mesh = chunks.get(key);
    if (!mesh) chunks.set(key, (mesh = new MeshBuilder()));
    return mesh;
  };
  for (const each of ribbonsOf(world)) {
    if (ribbon && !ribbon(each)) continue;
    snowbank(meshAt, context, each);
    yield;
  }
  return [...chunks.values()];
}
