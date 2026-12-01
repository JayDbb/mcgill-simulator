/** Painted lane lines and crosswalks. Both only exist where OSM tags support them. */
import type { TerrainGrid } from "../../../world/types.ts";
import { drape, type Polygon } from "./drape.ts";
import type { BuildingIndex, RibbonIndex } from "./lookup.ts";
import type { MeshBuilder } from "./mesh.ts";
import { beside, midway, spans, type Station } from "./walk.ts";
import type { Ribbon } from "./ways.ts";

const noUv = (): [number, number] => [0, 0];
const parallel = (a: Station, dx: number, dz: number): boolean => Math.abs(a.tx * dx + a.tz * dz) > 0.9 * Math.hypot(dx, dz);

const strip = (a: Station, b: Station, offset: number, width: number): Polygon => [
  beside(a, offset - width / 2), beside(b, offset - width / 2), beside(b, offset + width / 2), beside(a, offset + width / 2),
];

/** Lane dividers split the road evenly. A two-way road gets a yellow centre line. */
export function laneLines(
  white: MeshBuilder, yellow: MeshBuilder, grid: TerrainGrid, road: Ribbon, index: RibbonIndex, lift: number,
  occupied?: BuildingIndex,
): void {
  if (road.lanes < 2) return;
  const laneWidth = (road.halfWidth * 2) / road.lanes;
  for (let lane = 1; lane < road.lanes; lane++) {
    const offset = -road.halfWidth + lane * laneWidth;
    const centre = !road.oneway && lane === Math.floor(road.lanes / 2);
    for (const [a, b] of spans(road.points, 1.5)) {
      // White lines are dashed: 3 m painted, 3 m gap.
      if (!centre && Math.floor(a.s / 3) % 2 === 1) continue;
      const [x, z] = beside(midway(a, b), offset);
      // No paint through junctions or over crossings.
      if (index.covered(x, z, 0, (r, dx, dz) =>
        r !== road && (r.role === "crossing" || (r.role === "road" && !parallel(a, dx, dz))))) continue;
      drape(centre ? yellow : white, grid, strip(a, b, offset, 0.14), lift, noUv, occupied);
    }
  }
}

/** Stripes of a painted crossing, drawn only where it is over a road. Returns the pieces painted. */
export function crosswalk(
  mesh: MeshBuilder, grid: TerrainGrid, crossing: Ribbon, index: RibbonIndex, lift: number, occupied?: BuildingIndex,
): number {
  if (!crossing.paint) return 0;
  let painted = 0;
  const zebra = crossing.paint === "zebra";
  for (const [a, b] of spans(crossing.points, zebra ? 0.25 : 0.5)) {
    const middle = midway(a, b);
    if (!index.covered(middle.x, middle.z, 0.15, (r) => r.role === "road")) continue;
    if (zebra) {
      // 0.5 m bars, 0.5 m apart, each running along the traffic direction.
      if ((a.s + 0.01) % 1 >= 0.5) continue;
      drape(mesh, grid, strip(a, b, 0, crossing.halfWidth * 2), lift, noUv, occupied);
    } else {
      for (const side of [-1, 1]) {
        drape(mesh, grid, strip(a, b, side * (crossing.halfWidth - 0.15), 0.25), lift, noUv, occupied);
      }
    }
    painted++;
  }
  return painted;
}
