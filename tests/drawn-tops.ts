import type { MeshBuilder } from "../src/render/layers/ground/mesh.ts";

/**
 * The highest level-topped triangle of the drawn mesh over a point, read from the vertices
 * alone, so that it shares no code with the collision under test.
 */
export function drawnTops(mesh: MeshBuilder): (x: number, z: number) => number {
  const p = mesh.positions;
  const cells = new Map<string, number[]>();
  for (let i = 0; i < p.length; i += 9) {
    const area = (p[i + 3]! - p[i]!) * (p[i + 8]! - p[i + 2]!) - (p[i + 5]! - p[i + 2]!) * (p[i + 6]! - p[i]!);
    // Upright faces have no area in plan.
    if (Math.abs(area) < 1e-4) continue;
    const xs = [p[i]!, p[i + 3]!, p[i + 6]!];
    const zs = [p[i + 2]!, p[i + 5]!, p[i + 8]!];
    for (let c = Math.floor(Math.min(...xs) / 4); c <= Math.floor(Math.max(...xs) / 4); c++) {
      for (let r = Math.floor(Math.min(...zs) / 4); r <= Math.floor(Math.max(...zs) / 4); r++) {
        const k = `${c},${r}`;
        cells.set(k, [...(cells.get(k) ?? []), i]);
      }
    }
  }
  return (x, z) => {
    let top = -Infinity;
    for (const i of cells.get(`${Math.floor(x / 4)},${Math.floor(z / 4)}`) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.slice(i, i + 9) as [number, number, number, number, number, number, number, number, number];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) top = Math.max(top, u * ay + v * by + (1 - u - v) * cy);
    }
    return top;
  };
}
