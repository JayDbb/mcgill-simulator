/**
 * Snow angels left in the snow. A pure store of where they are and how old, and the stencil of the
 * shape the layer draws. No rendering here: imprintLayer.ts draws them, and the emotes add to them.
 */
import { ANGEL_STILL_SPREAD } from "../render/character/emotePose.ts";

export const IMPRINTS = {
  /** The oldest is dropped past this many. */
  max: 12,
  /** Seconds before the snow has drifted back over one. */
  life: 240,
  /** A new one this close to an old one replaces it, so lying twice in one place leaves one. */
  merge: 1.2,
  /** Metres across and along the stencil, and its size in texels. */
  extent: 2,
  texels: 20,
} as const;

export interface Imprint {
  x: number;
  z: number;
  /** The walker's facing when lying down: the head ends up behind it. */
  facing: number;
  age: number;
}

export class ImprintStore {
  readonly items: Imprint[] = [];

  add(x: number, z: number, facing: number): void {
    const near = this.items.findIndex((item) => Math.hypot(item.x - x, item.z - z) < IMPRINTS.merge);
    if (near >= 0) this.items.splice(near, 1);
    this.items.push({ x, z, facing, age: 0 });
    while (this.items.length > IMPRINTS.max) this.items.shift();
  }

  /** Ages them and drops the old ones. With no snow lying, they are cleared. */
  step(dt: number, snowy: boolean): void {
    if (!snowy) {
      this.items.length = 0;
      return;
    }
    for (const item of this.items) item.age += dt;
    while (this.items.length && this.items[0]!.age >= IMPRINTS.life) this.items.shift();
  }

  clear(): void {
    this.items.length = 0;
  }
}

/** One store per scene, found by the layer and the emotes alike. */
export function imprintStoreOf(scene: { userData: Record<string, unknown> }): ImprintStore {
  const found = scene.userData.snowImprints as ImprintStore | undefined;
  if (found) return found;
  const made = new ImprintStore();
  scene.userData.snowImprints = made;
  return made;
}

/**
 * Whether (u, v) is in the angel's outline: u across, v along the body toward the feet, in metres
 * from the middle of the body. The head, the torso, the fan the legs swept and the two wings the
 * arms swept, as the pose ends: the hips at v = 0.02, the shoulders at v = -0.45.
 */
export function insideAngel(u: number, v: number, spread = ANGEL_STILL_SPREAD): boolean {
  const across = Math.abs(u);
  if (Math.hypot(u, v + 0.7) < 0.15) return true;
  if (across < 0.2 && v > -0.55 && v < 0.08) return true;
  // Legs: a fan from the hips toward the feet.
  const hip = v - 0.02;
  if (hip > 0 && Math.hypot(across, hip) < 0.88 && Math.atan2(across, hip) < 0.03 + 0.5 * spread) return true;
  // Arms: a fan from each shoulder, from beside the body to above the head.
  const reach = v + 0.45;
  const arm = Math.hypot(across - 0.245, reach);
  const angle = Math.atan2(across - 0.245, reach);
  return across > 0.2 && arm < 0.64 && angle > 0.1 && angle < 0.12 + 2.7 * spread;
}

/**
 * RGBA texels of the stencil, row 0 at the head end: a dent with a darker rim. The colour channels
 * only scale the layer's tint (vertex colours are in linear light, like the footprints'); the alpha
 * is the shape.
 */
export function angelTexels(): Uint8Array {
  const n = IMPRINTS.texels;
  const half = IMPRINTS.extent / 2;
  const cell = IMPRINTS.extent / n;
  const inside = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < n && y < n && insideAngel(-half + (x + 0.5) * cell, -half + (y + 0.5) * cell);
  const out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!inside(x, y)) continue;
      const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      out.set(rim ? [60, 60, 60, 240] : [150, 150, 150, 200], (y * n + x) * 4);
    }
  }
  return out;
}
