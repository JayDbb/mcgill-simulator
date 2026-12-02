/**
 * ART-118: plants the boots on the ground that is drawn. The clips stand the lower boot on the
 * player's feet height, which is the collision surface: it leaves out the 1.6 to 4.2 cm that
 * streets and paths are lifted above the terrain, the boot's own tilt as the sole swings, and a
 * stair tread or slope under the boot that is not under the hips. Each shows as a boot sunk into
 * the ground, with the trouser cuff left above it.
 */
import * as THREE from "three";
import { surfaceLift } from "../layers/ground/build.ts";
import { ribbonsOf, type Ribbon } from "../layers/ground/ways.ts";
import { FLOOR_REACH } from "../../world/collision.ts";
import type { WorldData } from "../../world/types.ts";
import type { Figure } from "./model.ts";
import { mixPose, raiseFoot, type Pose } from "./pose.ts";

/** How far above the collision surface a lone boot is ever lifted, so a lid or ledge does not take it. */
const MAX_RISE = FLOOR_REACH;

/** What the ground is doing under the boots; `height` is the drawn ground, `fromY` the feet height. */
export type DrawnGround = (x: number, z: number, fromY: number) => number;

/** The extra height of the drawn paving over the terrain at a point: 0 on bare ground. */
export type LiftAt = (x: number, z: number) => number;

const CELL = 8;
const cellKey = (c: number, r: number): number => c * 100_000 + r;

/** Where streets and paths are drawn above the terrain, by the same lifts the ground layer uses. */
export function liftSampler(world: WorldData): LiftAt {
  const cells = new Map<number, { ribbon: Ribbon; lift: number; ax: number; az: number; bx: number; bz: number }[]>();
  for (const ribbon of ribbonsOf(world)) {
    if (ribbon.role === "steps") continue;
    const lift = surfaceLift(ribbon.role, ribbon.surface);
    const p = ribbon.points;
    const h = ribbon.halfWidth;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const segment = { ribbon, lift, ax: p[i]!, az: p[i + 1]!, bx: p[i + 2]!, bz: p[i + 3]! };
      for (let c = Math.floor((Math.min(segment.ax, segment.bx) - h) / CELL); c <= Math.floor((Math.max(segment.ax, segment.bx) + h) / CELL); c++) {
        for (let r = Math.floor((Math.min(segment.az, segment.bz) - h) / CELL); r <= Math.floor((Math.max(segment.az, segment.bz) + h) / CELL); r++) {
          const list = cells.get(cellKey(c, r));
          if (list) list.push(segment);
          else cells.set(cellKey(c, r), [segment]);
        }
      }
    }
  }
  return (x, z) => {
    let lift = 0;
    for (const s of cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      if (s.lift <= lift) continue;
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) < s.ribbon.halfWidth) lift = s.lift;
    }
    return lift;
  };
}

const points: THREE.Vector3[] = [];

/** How far the lowest point of a boot is below (negative: above) the drawn ground, the worst of its points. */
function sink(figure: Figure, side: "L" | "R", ground: DrawnGround, fromY: number): number {
  const count = figure.bootPoints(side, points);
  let worst = -Infinity;
  for (let i = 0; i < count; i++) {
    const p = points[i]!;
    worst = Math.max(worst, ground(p.x, p.z, fromY) - p.y);
  }
  return worst;
}

/**
 * Returns the pose with the hips and legs changed so that no boot is below the drawn ground.
 * `root` is the avatar's group, already placed at `feet` and turned to face. Pure on `pose`.
 */
export function plantFeet(
  figure: Figure, pose: Pose, root: THREE.Object3D, ground: DrawnGround,
): Pose {
  const fromY = root.position.y;
  const clamped: DrawnGround = (x, z, y) => Math.min(ground(x, z, y), y + MAX_RISE);
  const measure = (shown: Pose): [number, number] => {
    figure.apply(shown);
    root.updateMatrixWorld(true);
    return [sink(figure, "L", clamped, fromY), sink(figure, "R", clamped, fromY)];
  };
  const planted = mixPose(pose, pose, 0);
  let [l, r] = measure(planted);
  // Both boots sunk: the hips come up by the smaller sink, so the legs need not bend for it.
  const hips = Math.max(0, Math.min(l, r));
  planted.lift += hips;
  // A boot still sunk after that is raised on its own, the leg bending to do it.
  for (let pass = 0; pass < 2; pass++) {
    [l, r] = measure(planted);
    if (l > 0) raiseFoot(planted, "L", l);
    if (r > 0) raiseFoot(planted, "R", r);
  }
  return planted;
}
