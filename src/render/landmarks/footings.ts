/**
 * Footing skirts for the Commons and Pine Avenue houses (review 8: the stone base course hung above the grass on the
 * slope). A flat datum is the ground at one point of the house; where the terrain falls away on another side, a
 * plinth cut at a fixed height leaves the brick below it showing, or a gap above the grass. These helpers take the
 * ground per point instead. They add no triangles: a plinth is still one quad per wall, its bottom edge a slope.
 */
import { onWall, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";

/** How far a plinth sinks below the ground along its foot, so that no grass-level gap shows. */
const SINK = 0.2;

/**
 * A base course on a wall, from `u0` to `u1` and up to `top`, whose bottom edge runs down the slope: a straight line
 * under the ground along the span (lowered by however far the ground bulges above the line), `SINK` below it.
 */
export function baseCourse(kit: Kit, wall: Wall, u0: number, u1: number, top: number, out: number, paint: Paint): void {
  const ground = (u: number): number => kit.ground(onWall(wall, u, out));
  const steps = Math.max(2, Math.ceil(u1 - u0));
  const g0 = ground(u0);
  const g1 = ground(u1);
  let lower = 0;
  for (let k = 1; k < steps; k++) {
    const u = u0 + ((u1 - u0) * k) / steps;
    lower = Math.max(lower, ground(u) - (g0 + ((g1 - g0) * k) / steps));
  }
  const at = (u: number, y: number): At => {
    const [s, d] = onWall(wall, u, out);
    return [s, y, d];
  };
  const y0 = Math.min(g0 - lower - SINK, top - 0.3);
  const y1 = Math.min(g1 - lower - SINK, top - 0.3);
  kit.quad([at(u0, y0), at(u1, y1), at(u1, top), at(u0, top)], [wall.out[0], 0, wall.out[1]], paint);
}

/** A starting height for a prism (bay, porch, stoop) that is never above the lowest ground under its outline. */
export function footed(kit: Kit, poly: readonly P2[], y0: number): number {
  return Math.min(y0, kit.footing(poly));
}
