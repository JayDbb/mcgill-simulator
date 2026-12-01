/** Pure summaries shared by the performance tools. */

export interface Summary {
  samples: number;
  mean: number;
  median: number;
  p95: number;
  p99: number;
  max: number;
}

const round = (v: number): number => Math.round(v * 100) / 100;

export function summary(values: readonly number[]): Summary | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number): number => round(sorted[Math.floor(q * (sorted.length - 1))]!);
  return {
    samples: sorted.length,
    mean: round(sorted.reduce((a, b) => a + b, 0) / sorted.length),
    median: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
    max: round(sorted.at(-1)!),
  };
}

/** A point `distance` metres along a polyline of [x, z] points, and the yaw that faces onward. */
export function along(path: readonly (readonly [number, number])[], distance: number): { x: number; z: number; yaw: number } {
  let left = distance;
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, az] = path[i]!;
    const [bx, bz] = path[i + 1]!;
    const length = Math.hypot(bx - ax, bz - az);
    if (left <= length || i + 2 === path.length) {
      const t = length ? Math.min(1, left / length) : 0;
      // Yaw 0 looks toward -z and grows clockwise seen from above, as the orbit camera does.
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, yaw: Math.atan2(bx - ax, -(bz - az)) };
    }
    left -= length;
  }
  throw new Error("A route needs at least two points");
}
