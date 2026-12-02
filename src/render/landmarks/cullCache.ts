/**
 * PERF-505: the face culling of `flush.ts` is a pure function of the landmark's vertices, its candidate
 * and solid face ranges and its volumes. Running it in the browser cost 1.0-1.2 s of the load, so
 * `npm run build` runs it once (`tools/build-cull-cache.ts`) and writes the removed ranges to
 * `data/cull-cache.json`, keyed by a hash of exactly those inputs. At load a landmark whose inputs hash
 * to a known key takes the stored ranges; any other (a landmark edited since, a missing file, the dev
 * server) is culled at runtime as before, so the result never depends on the cache being fresh.
 */
import type { Volume } from "./flush.ts";

/** Key to the removed vertex runs of one landmark, flat `[from, to, ...]` and relative to its first vertex. */
export type CullCache = Record<string, number[]>;

type Ranges = readonly (readonly [number, number])[];

let active: CullCache | null = null;
let recording: CullCache | null = null;
let hits = 0;
let misses = 0;

/** Lookups use `cache` until it is set to null. Resets the counters. */
export function useCullCache(cache: CullCache | null): void {
  active = cache;
  hits = 0;
  misses = 0;
}

/** Culls that had to run are written into `into` until it is set to null. */
export function recordCulls(into: CullCache | null): void {
  recording = into;
}

export function cullStats(): { hits: number; misses: number } {
  return { hits, misses };
}

const scratch = new Float64Array(1);
const bits = new Uint32Array(scratch.buffer);

/** Two 32-bit FNV-1a style hashes (different seeds) over 32-bit words, as one hex string. */
class Hash {
  private a = 0x811c9dc5;
  private b = 0x9747b28c;
  words(w: Uint32Array): void {
    for (let i = 0; i < w.length; i++) {
      const v = w[i]!;
      this.a = Math.imul(this.a ^ v, 0x01000193);
      this.b = Math.imul(this.b ^ (v + i), 0x85ebca6b) ^ (this.b >>> 15);
    }
  }
  /** The bits of `values[from, to)`, read in place (no copy: a landmark is up to a million numbers). */
  numbers(values: readonly number[], from = 0, to = values.length): void {
    let a = this.a, b = this.b;
    for (let i = from; i < to; i++) {
      scratch[0] = values[i]!;
      const lo = bits[0]!, hi = bits[1]!;
      a = Math.imul(Math.imul(a ^ lo, 0x01000193) ^ hi, 0x01000193);
      b = Math.imul(Math.imul(b ^ (lo + i - from), 0x85ebca6b) ^ hi, 0x85ebca6b) ^ (b >>> 15);
    }
    this.a = a;
    this.b = b;
  }
  /** A separator so that `[1],[2]` and `[1,2]` differ. */
  mark(n: number): void {
    this.words(Uint32Array.of(0xdeadbeef, n));
  }
  hex(): string {
    return (this.a >>> 0).toString(16).padStart(8, "0") + (this.b >>> 0).toString(16).padStart(8, "0");
  }
}

/**
 * The key for the vertices `[from, to)` of `position` (xyz triples), with the ranges given in absolute
 * vertex numbers and the volumes. Positions are doubles: any change of a landmark changes the key.
 */
export function cullKey(position: readonly number[], from: number, to: number, candidates: Ranges, solid: Ranges,
  volumes: readonly Volume[]): string {
  const h = new Hash();
  h.mark(to - from);
  h.numbers(position, from * 3, to * 3);
  h.mark(candidates.length);
  h.numbers(candidates.flatMap(([a, b]) => [a - from, b - from]));
  h.mark(solid.length);
  h.numbers(solid.flatMap(([a, b]) => [a - from, b - from]));
  h.mark(volumes.length);
  for (const v of volumes) {
    h.mark(v.ring.length);
    h.numbers(v.ring);
    h.numbers([v.y0, v.y1]);
  }
  return h.hex();
}

/** Runs of the removed ranges, joined where they touch, relative to `from`. */
function runs(removed: Ranges, from: number): number[] {
  const out: number[] = [];
  for (const [a, b] of [...removed].sort((x, y) => x[0] - y[0])) {
    if (out.length && out[out.length - 1] === a - from) out[out.length - 1] = b - from;
    else out.push(a - from, b - from);
  }
  return out;
}

/** Fetches the cache the build wrote. Null when it is not there (dev server, old build) or is not valid JSON. */
export async function fetchCullCache(url: string): Promise<CullCache | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const cache = (await response.json()) as unknown;
    return cache && typeof cache === "object" && !Array.isArray(cache) ? (cache as CullCache) : null;
  } catch {
    return null;
  }
}

/**
 * The removed ranges of one landmark: from the cache if its inputs hash to a known key, else from
 * `compute`, which is then recorded when a recording is on.
 */
export function culled(position: readonly number[], from: number, to: number, candidates: Ranges, solid: Ranges,
  volumes: readonly Volume[], compute: () => [number, number][]): readonly (readonly [number, number])[] {
  if (!active && !recording) return compute();
  const key = cullKey(position, from, to, candidates, solid, volumes);
  const stored = active?.[key];
  if (stored) {
    hits++;
    const out: [number, number][] = [];
    for (let i = 0; i < stored.length; i += 2) out.push([from + stored[i]!, from + stored[i + 1]!]);
    return out;
  }
  if (active) misses++;
  const removed = compute();
  if (recording) recording[key] = runs(removed, from);
  return removed;
}
