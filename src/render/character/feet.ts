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
import { FLOOR_REACH, treadHeight, type Tread } from "../../world/collision.ts";
import { sampleTerrain } from "../../world/terrain.ts";
import type { WorldData } from "../../world/types.ts";
import type { Figure } from "./model.ts";
import { mixPose, raiseFoot, type Pose } from "./pose.ts";

/**
 * How far above the feet a lone boot is ever lifted, so a lid or ledge does not take it: a step
 * the collision reaches, and a hand's breadth more for a tread that rises beside the feet.
 */
export const BOOT_REACH = FLOOR_REACH + 0.15;

/** What the ground is doing under the boots; `height` is the drawn ground, `fromY` the feet height. */
export type DrawnGround = (x: number, z: number, fromY: number) => number;

/** The height of the ground layer's drawn surface at a point: terrain, paving and stair treads. */
export type SurfaceAt = (x: number, z: number) => number;

const CELL = 8;
const cellKey = (c: number, r: number): number => c * 100_000 + r;

/**
 * The ground layer's drawn surface: the highest of the terrain plus the lift of a street or path
 * over it (by the same lifts the layer uses) and the top of any stair tread, which is the very
 * list the layer meshes and the collision walks on (`treads`, from `stairTreads`). Unlike the
 * collision it has no reach limit, so a tread that rises beside the feet is still under the boot.
 */
export function drawnSurface(world: WorldData, treads: readonly Tread[] = []): SurfaceAt {
  const cells = new Map<number, { ribbon: Ribbon; lift: number; ax: number; az: number; bx: number; bz: number }[]>();
  const treadCells = new Map<number, Tread[]>();
  const each = (minX: number, minZ: number, maxX: number, maxZ: number, visit: (key: number) => void): void => {
    for (let c = Math.floor(minX / CELL); c <= Math.floor(maxX / CELL); c++) {
      for (let r = Math.floor(minZ / CELL); r <= Math.floor(maxZ / CELL); r++) visit(cellKey(c, r));
    }
  };
  for (const ribbon of ribbonsOf(world)) {
    if (ribbon.role === "steps") continue;
    const lift = surfaceLift(ribbon.role, ribbon.surface);
    const p = ribbon.points;
    const h = ribbon.halfWidth;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const segment = { ribbon, lift, ax: p[i]!, az: p[i + 1]!, bx: p[i + 2]!, bz: p[i + 3]! };
      each(Math.min(segment.ax, segment.bx) - h, Math.min(segment.az, segment.bz) - h,
        Math.max(segment.ax, segment.bx) + h, Math.max(segment.az, segment.bz) + h, (key) => {
          const list = cells.get(key);
          if (list) list.push(segment);
          else cells.set(key, [segment]);
        });
    }
  }
  for (const tread of treads) {
    const h = tread.halfWidth;
    each(Math.min(tread.ax, tread.bx) - h, Math.min(tread.az, tread.bz) - h,
      Math.max(tread.ax, tread.bx) + h, Math.max(tread.az, tread.bz) + h, (key) => {
        const list = treadCells.get(key);
        if (list) list.push(tread);
        else treadCells.set(key, [tread]);
      });
  }
  return (x, z) => {
    const key = cellKey(Math.floor(x / CELL), Math.floor(z / CELL));
    let lift = 0;
    for (const s of cells.get(key) ?? []) {
      if (s.lift <= lift) continue;
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) < s.ribbon.halfWidth) lift = s.lift;
    }
    let height = sampleTerrain(world.terrain, x, z) + lift;
    for (const tread of treadCells.get(key) ?? []) {
      const top = treadHeight(tread, x, z);
      if (top !== null && top > height) height = top;
    }
    return height;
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
  const clamped: DrawnGround = (x, z, y) => Math.min(ground(x, z, y), y + BOOT_REACH);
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
  for (let pass = 0; pass < 4; pass++) {
    [l, r] = measure(planted);
    if (l > 0) raiseFoot(planted, "L", l);
    if (r > 0) raiseFoot(planted, "R", r);
  }
  return planted;
}
