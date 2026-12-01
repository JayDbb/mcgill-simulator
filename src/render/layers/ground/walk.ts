/** Even samples along a polyline, with the local direction. */
export interface Station {
  x: number;
  z: number;
  /** Unit direction of travel. */
  tx: number;
  tz: number;
  /** Metres from the start. */
  s: number;
}

/** Consecutive station pairs, none longer than `step`, never skipping a vertex. */
export function spans(points: ArrayLike<number>, step: number): [Station, Station][] {
  const out: [Station, Station][] = [];
  let start = 0;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const ax = points[i]!, az = points[i + 1]!;
    const dx = points[i + 2]! - ax, dz = points[i + 3]! - az;
    const length = Math.hypot(dx, dz);
    if (length < 0.01) continue;
    const n = Math.ceil(length / step);
    const at = (k: number): Station => ({
      x: ax + (dx * k) / n, z: az + (dz * k) / n, tx: dx / length, tz: dz / length, s: start + (length * k) / n,
    });
    for (let k = 0; k < n; k++) out.push([at(k), at(k + 1)]);
    start += length;
  }
  return out;
}

export const midway = (a: Station, b: Station): Station => ({ ...a, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });

/** The point `offset` metres to one side of a station; the sign picks the side. */
export const beside = (p: Station, offset: number): [number, number] => [p.x + p.tz * offset, p.z - p.tx * offset];
