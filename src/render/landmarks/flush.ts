/**
 * PERF-503: faces that cannot be seen. A face of a closed prism (a sill, cornice, quoin, wall, lid) is
 * dropped when it is hidden for certain:
 *  - it lies wholly inside another solid prism of the same landmark (3 mm in), or
 *  - it is covered, at points a quarter metre apart, by faces of solids (walls, lids, floors) that face the
 *    other way within 2 mm: a sill's side against its wall, a cornice resting on another.
 * Anything that sticks out (a cornice above an eave, a canopy standing off a wall) is kept. A face that has
 * been dropped no longer hides others, so two faces back to back never remove each other. Single drawn
 * quads (panels, panes) are never coverers: they are seen from their front only.
 *
 * Plain typed arrays and a ground grid keep this about 50 ms for a large landmark (libraries: 140 ms when cold): it runs while loading.
 */
import type { Buffers } from "../facades/geometry.ts";

/** Ground cell side for the face and volume grids, in metres. */
const CELL = 1;
const PLANE = 0.002;
/** How far outside a covering triangle's edge a point may lie and still count as inside, in metres. */
const EDGE = 0.005;
/** Margin, in metres, a point must be inside a volume by, so a face lying on its surface is never taken as inside. */
const DEEP = 0.003;
/** Per face: normal 3, offset 1, three edge planes 12, box 6. */
const STRIDE = 22;

/** A closed prism: its outline (x, z pairs), floor and lid, in world metres. */
export interface Volume {
  ring: number[];
  y0: number;
  y1: number;
}

function within(x: number, y: number, z: number, v: Volume): boolean {
  if (y <= v.y0 + DEEP || y >= v.y1 - DEEP) return false;
  const r = v.ring;
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ax = r[j]!, az = r[j + 1]!, bx = r[i]!, bz = r[i + 1]!;
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const ex = x - ax - t * dx, ez = z - az - t * dz;
    if (ex * ex + ez * ez < DEEP * DEEP) return false;
  }
  return inside;
}

const key = (gx: number, gz: number): number => (gx + 32768) * 65536 + (gz + 32768);

/** The vertex ranges (each whole triangles) among `candidates` that are certainly hidden. */
export function coveredRanges(out: Buffers, candidates: readonly (readonly [number, number])[],
  volumes: readonly Volume[], solid: readonly (readonly [number, number])[]): [number, number][] {
  const p = out.position;

  // Every solid face: its plane, edge planes and box, in typed arrays; a linked list of faces per ground cell.
  let faces = 0;
  for (const [a, b] of solid) faces += Math.floor((b - a) / 3);
  const data = new Float64Array(faces * STRIDE);
  /** Plane offsets measured from the landmark's first vertex: normals are only good to about 1e-4, so far offsets would drift. */
  const local = new Float64Array(faces);
  const first = (solid[0]?.[0] ?? 0) * 3;
  const ox = p[first] ?? 0, oy = p[first + 1] ?? 0, oz = p[first + 2] ?? 0;
  const gone = new Uint8Array(faces);
  const links: number[] = [];
  const head = new Map<number, number>();
  const indexOf = new Map<number, number>();
  /** Faces are listed per ground cell and per 4 mm of plane offset, so a lookup meets only faces on the same plane. */
  const slot = (cell: number, d: number): number => cell * 1048576 + (Math.round(d / 0.004) & 0xfffff);
  const push = (cell: number, face: number, d: number): void => {
    const at = links.length;
    const k = slot(cell, d);
    links.push(face, head.get(k) ?? -1);
    head.set(k, at);
  };
  let id = 0;
  for (const [a, b] of solid) {
    for (let v = a; v + 2 < b; v += 3, id++) {
      indexOf.set(v, id);
      const i = v * 3;
      const ax = p[i]!, ay = p[i + 1]!, az = p[i + 2]!, bx = p[i + 3]!, by = p[i + 4]!, bz = p[i + 5]!, cx = p[i + 6]!, cy = p[i + 7]!, cz = p[i + 8]!;
      let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
      let ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      let nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= l; ny /= l; nz /= l;
      const o = id * STRIDE;
      data[o] = nx; data[o + 1] = ny; data[o + 2] = nz; data[o + 3] = nx * ax + ny * ay + nz * az;
      local[id] = nx * (ax - ox) + ny * (ay - oy) + nz * (az - oz);
      const ps = [ax, ay, az, bx, by, bz, cx, cy, cz];
      for (let k = 0; k < 3; k++) {
        const sx = ps[k * 3]!, sy = ps[k * 3 + 1]!, sz = ps[k * 3 + 2]!;
        const ex = ps[((k + 1) % 3) * 3]! - sx, ey = ps[((k + 1) % 3) * 3 + 1]! - sy, ez = ps[((k + 1) % 3) * 3 + 2]! - sz;
        // Inward plane of the edge: n x edge, normalised, with the edge slack in.
        let wx = ny * ez - nz * ey, wy = nz * ex - nx * ez, wz = nx * ey - ny * ex;
        const wl = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1;
        wx /= wl; wy /= wl; wz /= wl;
        data[o + 4 + k * 4] = wx; data[o + 5 + k * 4] = wy; data[o + 6 + k * 4] = wz;
        data[o + 7 + k * 4] = -(wx * sx + wy * sy + wz * sz) + EDGE;
      }
      const x0 = Math.min(ax, bx, cx) - EDGE, x1 = Math.max(ax, bx, cx) + EDGE;
      const z0 = Math.min(az, bz, cz) - EDGE, z1 = Math.max(az, bz, cz) + EDGE;
      data[o + 16] = x0; data[o + 17] = x1;
      data[o + 18] = Math.min(ay, by, cy) - PLANE; data[o + 19] = Math.max(ay, by, cy) + PLANE;
      data[o + 20] = z0; data[o + 21] = z1;
      for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) {
        for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) push(key(gx, gz), id, local[id]!);
      }
    }
  }

  const volumeGrid = new Map<number, Volume[]>();
  for (const vol of volumes) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < vol.ring.length; i += 2) {
      x0 = Math.min(x0, vol.ring[i]!); x1 = Math.max(x1, vol.ring[i]!);
      z0 = Math.min(z0, vol.ring[i + 1]!); z1 = Math.max(z1, vol.ring[i + 1]!);
    }
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++) {
      for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) {
        const k = key(gx, gz);
        (volumeGrid.get(k) ?? volumeGrid.set(k, []).get(k)!).push(vol);
      }
    }
  }

  /** Is the point on a live solid face that faces away from (nx, ny, nz)? `d` is the offset of the point's own plane. */
  const covered = (x: number, y: number, z: number, nx: number, ny: number, nz: number, d: number): boolean => {
    const cell = key(Math.floor(x / CELL), Math.floor(z / CELL));
    for (let step = -1; step <= 1; step++) {
      let at = head.get(slot(cell, -d) + step) ?? -1;
      while (at >= 0) {
        const g = links[at]!;
        at = links[at + 1]!;
        if (gone[g]) continue;
        const o = g * STRIDE;
        if (nx * data[o]! + ny * data[o + 1]! + nz * data[o + 2]! >= -0.99) continue;
        if (Math.abs(data[o]! * x + data[o + 1]! * y + data[o + 2]! * z - data[o + 3]!) >= PLANE) continue;
        if (x < data[o + 16]! || x > data[o + 17]! || y < data[o + 18]! || y > data[o + 19]! || z < data[o + 20]! || z > data[o + 21]!) continue;
        if (data[o + 4]! * x + data[o + 5]! * y + data[o + 6]! * z + data[o + 7]! >= 0 &&
          data[o + 8]! * x + data[o + 9]! * y + data[o + 10]! * z + data[o + 11]! >= 0 &&
          data[o + 12]! * x + data[o + 13]! * y + data[o + 14]! * z + data[o + 15]! >= 0) return true;
      }
    }
    return false;
  };

  const removed: [number, number][] = [];
  for (const [start, end] of candidates) {
    for (let v = start; v + 2 < end; v += 3) {
      const f = indexOf.get(v);
      if (f === undefined) continue;
      const o = f * STRIDE;
      const nx = data[o]!, ny = data[o + 1]!, nz = data[o + 2]!, d = local[f]!;
      const i = v * 3;
      const cx = (p[i]! + p[i + 3]! + p[i + 6]!) / 3, cy = (p[i + 1]! + p[i + 4]! + p[i + 7]!) / 3, cz = (p[i + 2]! + p[i + 5]! + p[i + 8]!) / 3;
      // Most faces are plainly in the open: the middle alone says so.
      const hosts = (volumeGrid.get(key(Math.floor(cx / CELL), Math.floor(cz / CELL))) ?? []).filter((h) => within(cx, cy, cz, h));
      if (!hosts.length && !covered(cx, cy, cz, nx, ny, nz, d)) continue;
      // Points over the face, a quarter metre apart at most (twelve across at most), each pulled a hair inward.
      let edge = 0;
      for (let k = 0; k < 3; k++) {
        const a = i + k * 3, b = i + ((k + 1) % 3) * 3;
        edge = Math.max(edge, Math.hypot(p[a]! - p[b]!, p[a + 1]! - p[b + 1]!, p[a + 2]! - p[b + 2]!));
      }
      const n = Math.min(12, Math.max(1, Math.ceil(edge / 0.25)));
      const samples: number[] = [];
      for (let s = 0; s <= n; s++) {
        for (let t = 0; s + t <= n; t++) {
          const w0 = s / n, w1 = t / n, w2 = (n - s - t) / n;
          samples.push(
            (p[i]! * w0 + p[i + 3]! * w1 + p[i + 6]! * w2) * 0.97 + cx * 0.03,
            (p[i + 1]! * w0 + p[i + 4]! * w1 + p[i + 7]! * w2) * 0.97 + cy * 0.03,
            (p[i + 2]! * w0 + p[i + 5]! * w1 + p[i + 8]! * w2) * 0.97 + cz * 0.03);
        }
      }
      const every = (test: (x: number, y: number, z: number) => boolean): boolean => {
        for (let k = 0; k < samples.length; k += 3) if (!test(samples[k]!, samples[k + 1]!, samples[k + 2]!)) return false;
        return true;
      };
      if (hosts.some((h) => every((x, y, z) => within(x, y, z, h))) || every((x, y, z) => covered(x, y, z, nx, ny, nz, d))) {
        removed.push([v, v + 3]);
        gone[f] = 1;
      }
    }
  }
  return removed;
}
