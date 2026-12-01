/**
 * Integer hashes. `windowHash` is repeated in GLSL (material.ts) with the same
 * uint arithmetic, so every GPU lights the same windows as the tests see.
 */

/** FNV-1a of a stable id, as an unsigned 32-bit integer. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

export function mix32(value: number): number {
  let h = value >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** A number in [0, 1) from a seed and a purpose label. */
export const unit = (seed: number, label: string): number => mix32(seed ^ hashString(label)) / 4294967296;

/** `seed` must fit in 24 bits so that it survives a float vertex attribute exactly. */
export function windowHash(seed: number, bay: number, floor: number): number {
  return mix32((seed ^ Math.imul(bay + 1024, 0x9e3779b1) ^ Math.imul(floor + 1024, 0x85ebca77)) >>> 0);
}

/** Whether the window in this bay and floor is lit at dusk. */
export const windowLit = (seed: number, bay: number, floor: number, fraction: number): boolean =>
  (windowHash(seed, bay, floor) & 0xffff) < fraction * 65536;
