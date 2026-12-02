/** ART-116: the road should read as wet salted asphalt, not speckle. */
import { describe, expect, it } from "vitest";
import { TEXTURE_SIZE, TEXTURES } from "../src/render/layers/ground/textures.ts";

function neighbourGrain(data: Uint8Array): { sharp: number; sparkle: number } {
  const lum = (x: number, y: number): number => {
    const i = (((y + TEXTURE_SIZE) % TEXTURE_SIZE) * TEXTURE_SIZE + ((x + TEXTURE_SIZE) % TEXTURE_SIZE)) * 4;
    return 0.3 * data[i]! + 0.59 * data[i + 1]! + 0.11 * data[i + 2]!;
  };
  let sharp = 0, sparkle = 0;
  for (let y = 0; y < TEXTURE_SIZE; y++) {
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const around = (lum(x - 1, y) + lum(x + 1, y) + lum(x, y - 1) + lum(x, y + 1)) / 4;
      const d = Math.abs(lum(x, y) - around);
      sharp += d;
      if (d > 12) sparkle++;
    }
  }
  return { sharp: sharp / TEXTURE_SIZE ** 2, sparkle: sparkle / TEXTURE_SIZE ** 2 };
}

describe("asphalt texture", () => {
  const data = TEXTURES.asphalt().image.data as Uint8Array;

  it("has little pixel-to-pixel speckle", () => {
    const { sharp, sparkle } = neighbourGrain(data);
    expect(sharp).toBeLessThan(4);
    expect(sparkle).toBeLessThan(0.06);
  });

  it("has wheel tracks: rows across the tile differ in tone while columns barely do", () => {
    const rows: number[] = [];
    const cols: number[] = [];
    for (let a = 0; a < TEXTURE_SIZE; a++) {
      let r = 0, c = 0;
      for (let b = 0; b < TEXTURE_SIZE; b++) {
        r += data[(a * TEXTURE_SIZE + b) * 4 + 1]!;
        c += data[(b * TEXTURE_SIZE + a) * 4 + 1]!;
      }
      rows.push(r / TEXTURE_SIZE);
      cols.push(c / TEXTURE_SIZE);
    }
    const spread = (v: number[]): number => Math.max(...v) - Math.min(...v);
    expect(spread(rows)).toBeGreaterThan(2.5 * spread(cols));
  });
});
