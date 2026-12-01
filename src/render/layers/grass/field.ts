/**
 * Where grass grows (FEAT-204.6). Pure: no DOM and no Three.js. Clumps stand on a jittered
 * world grid, so a spot has the same grass whenever and from wherever it is looked at.
 */
import { pointInRings } from "../../../core/geometry2d.ts";
import type { Area } from "../../../world/types.ts";

export const GRASS = {
  /** Side of a cached square of ground, in metres. */
  tile: 8,
  /** `from`..`until` is the band each layer covers around the player; `fade` its soft edges. */
  near: { spacing: 0.36, from: 0, until: 26, fade: 8 },
  far: { spacing: 1.2, from: 18, until: 70, fade: 10 },
  /** The player moves this far before the instances are gathered again. */
  regather: 4,
  /** Bare edge kept beside every drawn path, road and stair, in metres. */
  margin: 0.3,
} as const;

export type GrassBand = "near" | "far";

/** [x, z, seed in 0..1, height scale]. */
export const CLUMP_STRIDE = 4;

/** Ground that stays bare although a green area covers it: paving, buildings, water. */
export type Occupied = (x: number, z: number) => boolean;

function hash(x: number, z: number, salt: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise for patches several metres across. */
function patchNoise(x: number, z: number, size: number, salt: number): number {
  const [gx, gz] = [x / size, z / size];
  const [x0, z0] = [Math.floor(gx), Math.floor(gz)];
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const [fx, fz] = [ease(gx - x0), ease(gz - z0)];
  const top = hash(x0, z0, salt) + (hash(x0 + 1, z0, salt) - hash(x0, z0, salt)) * fx;
  const bottom = hash(x0, z0 + 1, salt) + (hash(x0 + 1, z0 + 1, salt) - hash(x0, z0 + 1, salt)) * fx;
  return top + (bottom - top) * fz;
}

export class GrassField {
  private readonly cache = new Map<string, Float32Array>();
  private readonly areas: { rings: Float32Array[]; short: boolean; box: [number, number, number, number] }[];

  private readonly occupied: Occupied;

  constructor(areas: readonly Area[], occupied: Occupied) {
    this.occupied = occupied;
    this.areas = areas.map((area) => {
      const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const ring of area.rings) {
        for (let i = 0; i < ring.length; i += 2) {
          box[0] = Math.min(box[0], ring[i]!);
          box[1] = Math.min(box[1], ring[i + 1]!);
          box[2] = Math.max(box[2], ring[i]!);
          box[3] = Math.max(box[3], ring[i + 1]!);
        }
      }
      return { rings: area.rings, short: area.kind === "pitch", box };
    });
  }

  /** The clumps whose grid cell starts in tile (i, j). */
  tile(band: GrassBand, i: number, j: number): Float32Array {
    const key = `${band},${i},${j}`;
    let found = this.cache.get(key);
    if (found) return found;
    const { spacing } = GRASS[band];
    const salt = band === "near" ? 11 : 23;
    const [x0, z0] = [i * GRASS.tile, j * GRASS.tile];
    const [x1, z1] = [x0 + GRASS.tile, z0 + GRASS.tile];
    const here = this.areas.filter(({ box }) => box[0] < x1 + spacing && box[2] > x0 && box[1] < z1 + spacing && box[3] > z0);
    const out: number[] = [];
    if (here.length) {
      for (let c = Math.ceil(x0 / spacing); c * spacing < x1; c++) {
        for (let r = Math.ceil(z0 / spacing); r * spacing < z1; r++) {
          // Rounded as stored, so a clump is tested exactly where it is drawn.
          const x = Math.fround((c + hash(c, r, salt) - 0.5) * spacing);
          const z = Math.fround((r + hash(c, r, salt + 1) - 0.5) * spacing);
          const area = here.find(({ rings }) => pointInRings(x, z, rings));
          if (!area) continue;
          // Clumped growth with the odd bare patch.
          const lush = patchNoise(x, z, 5.5, 5) * 0.7 + patchNoise(x, z, 1.8, 6) * 0.3;
          if (lush < 0.25) continue;
          if (this.occupied(x, z)) continue;
          // Pitches are mown short.
          const height = (0.62 + lush * 0.75) * (area.short ? 0.5 : 1);
          out.push(x, z, hash(c, r, salt + 2), height);
        }
      }
    }
    this.cache.set(key, (found = Float32Array.from(out)));
    return found;
  }

  /**
   * Copies every clump within the band around (x, z), plus the walk allowed before the next
   * gathering, into `target`. Nearest tiles come first, so a full buffer drops the farthest.
   * Returns the number of clumps.
   */
  gather(band: GrassBand, x: number, z: number, target: Float32Array): number {
    const { from, until } = GRASS[band];
    const outer = until + GRASS.regather;
    const inner = Math.max(0, from - GRASS.regather);
    const capacity = target.length / CLUMP_STRIDE;
    const tiles: { i: number; j: number; distance: number }[] = [];
    const reach = GRASS.tile * Math.SQRT1_2;
    for (let i = Math.floor((x - outer) / GRASS.tile); i <= Math.floor((x + outer) / GRASS.tile); i++) {
      for (let j = Math.floor((z - outer) / GRASS.tile); j <= Math.floor((z + outer) / GRASS.tile); j++) {
        const distance = Math.hypot((i + 0.5) * GRASS.tile - x, (j + 0.5) * GRASS.tile - z);
        if (distance - reach < outer && distance + reach > inner) tiles.push({ i, j, distance });
      }
    }
    tiles.sort((a, b) => a.distance - b.distance);
    let count = 0;
    for (const { i, j } of tiles) {
      const clumps = this.tile(band, i, j);
      for (let k = 0; k < clumps.length && count < capacity; k += CLUMP_STRIDE) {
        const d = Math.hypot(clumps[k]! - x, clumps[k + 1]! - z);
        if (d >= outer || d < inner) continue;
        target.set(clumps.subarray(k, k + CLUMP_STRIDE), count * CLUMP_STRIDE);
        count++;
      }
    }
    return count;
  }
}
