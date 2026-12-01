/** The keep-clear wedge between the vista pose and the Arts Building (art direction pillar). */
import { POSES } from "../../../src/render/poses.ts";

const NEAR_HALF_WIDTH = 7;
const SPREAD = 0.09;
/** Stops short of the building, so trees beside and behind it stay. */
const END_MARGIN = 14;

export function inVistaCorridor(x: number, z: number): boolean {
  const { eye, target } = POSES.vista!;
  const length = Math.hypot(target.x - eye.x, target.z - eye.z);
  const ux = (target.x - eye.x) / length;
  const uz = (target.z - eye.z) / length;
  const along = (x - eye.x) * ux + (z - eye.z) * uz;
  const across = Math.abs((x - eye.x) * uz - (z - eye.z) * ux);
  return along > -6 && along < length - END_MARGIN && across < NEAR_HALF_WIDTH + Math.max(0, along) * SPREAD;
}
