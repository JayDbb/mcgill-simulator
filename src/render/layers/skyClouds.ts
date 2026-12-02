/**
 * Original procedural cloud map for the sky shader. u wraps once around the horizon and
 * v runs from the horizon up to CLOUD_MAP.maxElevation, so texels have a near-constant
 * angular size and stay chunky under nearest filtering.
 */
import { finish, type Steps } from "../../core/slice.ts";
import { smooth, valueNoise } from "./skyNoise.ts";

export const CLOUD_MAP = {
  width: 1024,
  height: 160,
  /** Radians above the horizon covered by the map. */
  maxElevation: (50 * Math.PI) / 180,
  seed: 1034,
} as const;

/**
 * RGBA texels, row 0 at the horizon. R is the cloud body in three flat levels
 * (0 clear, 128 thin, 255 dense). G marks undersides that catch the low sun.
 */
export function cloudMap(seed: number = CLOUD_MAP.seed): Uint8Array<ArrayBuffer> {
  return finish(cloudMapSteps(seed));
}

/** The same map in turns of a few rows, for `sliced`: in one go it is a task of 100 ms and more. */
export function* cloudMapSteps(seed: number = CLOUD_MAP.seed): Steps<Uint8Array<ArrayBuffer>> {
  const { width, height } = CLOUD_MAP;
  const level = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const v = y / height;
    // Clouds gather in the lower sky and leave the zenith clear.
    const envelope = smooth((v - 0.02) / 0.1) * (1 - smooth((v - 0.5) / 0.42));
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const octave = (cellsX: number, cellsY: number, salt: number): number =>
        valueNoise(u * cellsX, v * cellsY, seed + salt, cellsX);
      // Somewhat wider than tall: broken winter stratocumulus rather than streaks.
      const shape = 0.52 * octave(15, 7, 0) + 0.27 * octave(34, 17, 1) +
        0.14 * octave(72, 38, 2) + 0.07 * octave(150, 80, 3);
      const density = shape - (1 - envelope) * 0.24;
      level[y * width + x] = density > 0.585 ? 2 : density > 0.525 ? 1 : 0;
    }
    if (y % 8 === 7) yield;
  }
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const here = level[i]!;
      const lit = here > 0 && y >= 2 && level[i - 2 * width]! < here;
      data.set([here === 2 ? 255 : here === 1 ? 128 : 0, lit ? 255 : 0, 0, 255], i * 4);
    }
  }
  return data;
}
