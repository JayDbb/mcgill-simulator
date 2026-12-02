/**
 * PERF-506: which ring each building and landmark is made in. Buildings are placed by the middle of their
 * box and a landmark by the middle of its solids; what a landmark replaces goes with it, so that a replaced
 * building's gray prism and the landmark that takes its place leave and arrive together.
 */
import { boxOf, extentOf, RING_COUNT, ringOfDistance, type Extent, type Point2, type WorldBuild } from "../../core/progressive.ts";
import type { Solid } from "../../world/collision.ts";
import type { Building, WorldData } from "../../world/types.ts";
import { ribbonPolygons } from "../layers/ground/drape.ts";
import { ribbonsOf, type Ribbon } from "../layers/ground/ways.ts";
import type { LandmarkRange } from "../landmarks/build.ts";
import { LANDMARKS } from "../landmarks/registry.ts";

export interface BuildingPlan {
  /** The ring of every solid building's gray prism: its landmark's ring if one replaces it, else its own. */
  grayRing: Map<string, number>;
  /** Generic buildings the facade kit draws (not replaced by a landmark), by ring. */
  facades: Set<string>[];
  /** The ring of each landmark, in the order of `ranges`. */
  landmarkRing: number[];
}

const extentOfRings = (rings: readonly ArrayLike<number>[], centre: Point2): Extent => extentOf(boxOf(rings), centre);

/** Where a landmark lies: by its own solids, else by the buildings it replaces. */
function landmarkExtent(
  range: LandmarkRange, solids: readonly Solid[], byId: ReadonlyMap<string, Building>, centre: Point2,
): Extent {
  const rings = solids.slice(range.solidStart, range.solidStart + range.solidCount).flatMap((solid) => solid.rings);
  if (rings.length) return extentOfRings(rings, centre);
  const landmark = LANDMARKS.find((each) => each.name === range.name);
  const own = [...(landmark?.replaces ?? []), ...(landmark?.needs ?? [])].flatMap((id) => byId.get(id)?.rings ?? []);
  return extentOfRings(own, centre);
}

/** Assigns every building and landmark to a ring and tells `build` how near the unbuilt ones of each ring come. */
export function planBuildings(
  world: WorldData,
  built: { ranges: readonly LandmarkRange[]; solids: readonly Solid[]; replaced: ReadonlySet<string> },
  build: WorldBuild,
): BuildingPlan {
  const { centre } = build;
  const byId = new Map(world.buildings.map((building) => [building.id, building]));
  const landmarkRing: number[] = [];
  const replacedIn = new Map<string, number>();
  for (const range of built.ranges) {
    const extent = landmarkExtent(range, built.solids, byId, centre);
    const ring = ringOfDistance(extent.rep);
    landmarkRing.push(ring);
    build.expect(ring, extent.near);
    const landmark = LANDMARKS.find((each) => each.name === range.name);
    for (const id of landmark?.replaces ?? []) replacedIn.set(id, ring);
  }
  const grayRing = new Map<string, number>();
  const facades: Set<string>[] = Array.from({ length: RING_COUNT }, () => new Set());
  for (const building of world.buildings) {
    if (!building.solid) continue;
    const extent = extentOfRings(building.rings, centre);
    const replaced = built.replaced.has(building.id);
    const ring = replaced ? (replacedIn.get(building.id) ?? ringOfDistance(extent.rep)) : ringOfDistance(extent.rep);
    grayRing.set(building.id, ring);
    if (!replaced) {
      facades[ring]!.add(building.id);
      build.expect(ring, extent.near);
    }
  }
  return { grayRing, facades, landmarkRing };
}

/** Ids of the buildings whose gray prism belongs to `ring`. */
export function grayIds(plan: BuildingPlan, ring: number): Set<string> {
  const ids = new Set<string>();
  for (const [id, at] of plan.grayRing) if (at === ring) ids.add(id);
  return ids;
}

export interface GroundPlan {
  /** The ring of each way's details (paint, curbs, stairs) and snowbanks: by the nearest point of the way. */
  ribbonRing: Map<Ribbon, number>;
}

/**
 * The ring of every way, and what the ground's surfaces leave unbuilt in each: a polygon belongs to the ring of
 * its middle, a way (for its details) to the ring of its nearest point, so that what is beside the player is
 * made first even when the way runs on for a kilometre.
 */
export function planGround(world: WorldData, build: WorldBuild): GroundPlan {
  const { centre } = build;
  const ribbonRing = new Map<Ribbon, number>();
  for (const ribbon of ribbonsOf(world)) {
    const extent = extentOfRings([ribbon.points], centre);
    ribbonRing.set(ribbon, ringOfDistance(extent.near));
    // Details, snowbanks and curbs are made with the way's own ring.
    build.expect(ringOfDistance(extent.near), extent.near);
    if (ribbon.role === "steps") continue;
    for (const polygon of ribbonPolygons(ribbon.points, ribbon.halfWidth)) {
      const box = boxOf([polygon.flat()]);
      const polygonExtent = extentOf(box, centre);
      build.expect(ringOfDistance(polygonExtent.rep), polygonExtent.near);
    }
  }
  return { ribbonRing };
}
