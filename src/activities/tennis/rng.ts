/** A small seeded generator, so the AI and the tests are repeatable. */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roughly normal, mean 0, spread 1 (sum of three uniforms). */
export const gauss = (rng: Rng): number => ((rng() + rng() + rng()) / 3 - 0.5) * 3.46;
