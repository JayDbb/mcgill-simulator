/**
 * The ground each prop takes up: a segment widened by a radius (a circle when its ends meet).
 * Collision and the offline placement build share it. No DOM and no Three.js.
 */
import type { PropRow, PropType } from "./schema.ts";

export const HOOP_SPACING = 0.75;

export interface Footprint {
  x: number;
  z: number;
  x2: number;
  z2: number;
  radius: number;
}

/** [half length of the segment along the prop's local x axis, radius], in metres. */
function extent(type: PropType, variant: number, size: number): [number, number] {
  switch (type) {
    case "bench": return [0.65, 0.28];
    case "bin": return [0, 0.33];
    // Variant 0 is a post and ring; variant 1 a row of `size` hoops.
    case "rack": return variant === 0 ? [0.2, 0.1] : [((size - 1) * HOOP_SPACING) / 2, 0.38];
    case "barrier": return [0.65, 0.29];
    case "tree": return [0, 0.3];
    case "lamp": return [0, 0.19];
    case "bollard": return [0, 0.12];
    case "cone": return [0, 0.25];
  }
}

export function footprintOf(type: PropType, x: number, z: number, heading: number, variant = 0, size = 1): Footprint {
  const [half, radius] = extent(type, variant, size);
  // Local x is (cos h, sin h) in the world.
  const [ux, uz] = [Math.cos(heading) * half, Math.sin(heading) * half];
  return { x: x - ux, z: z - uz, x2: x + ux, z2: z + uz, radius };
}

export const rowFootprint = (type: PropType, [x, z, heading, variant, size]: PropRow): Footprint =>
  footprintOf(type, x, z, heading, variant, size);
