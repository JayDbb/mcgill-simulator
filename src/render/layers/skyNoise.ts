/** Seeded randomness for the sky layer, so every load generates the same clouds and backdrop. */

/** mulberry32: a small seeded generator returning values in [0, 1). */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Value noise in [0, 1). With `periodX`, it repeats every `periodX` lattice cells along x. */
export function valueNoise(x: number, y: number, seed: number, periodX = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = smooth(x - ix);
  const ty = smooth(y - iy);
  const wrap = (i: number): number => (periodX > 0 ? ((i % periodX) + periodX) % periodX : i);
  const a = lattice(wrap(ix), iy, seed);
  const b = lattice(wrap(ix + 1), iy, seed);
  const c = lattice(wrap(ix), iy + 1, seed);
  const d = lattice(wrap(ix + 1), iy + 1, seed);
  const top = a + (b - a) * tx;
  return top + (c + (d - c) * tx - top) * ty;
}
