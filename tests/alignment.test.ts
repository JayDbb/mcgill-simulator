import { describe, expect, it } from "vitest";
import { elevatedMask, sampleFootprint, search, type Footprint } from "../tools/analysis/alignment.ts";
import type { RasterWindow } from "../tools/pipeline/terrain/raster.ts";

const SIZE = 80;
const window = (data: Float32Array): RasterWindow => ({
  left: 0, top: SIZE, resX: 1, resY: 1, cols: SIZE, rows: SIZE, noData: null, data,
});

describe("footprint alignment search (synthetic raster)", () => {
  it("recovers a known offset, with positive north meaning up the raster", () => {
    // A 20 x 12 m roof whose pixels span x 33..53 and y (south) 26..38.
    const surface = new Float32Array(SIZE * SIZE);
    for (let r = 26; r < 38; r++) for (let c = 33; c < 53; c++) surface[r * SIZE + c] = 10;
    const mask = elevatedMask(window(surface), window(new Float32Array(SIZE * SIZE)), 2.5);
    // The footprint sits 3 m west of the roof and 4 m south of it.
    const footprint: Footprint = { id: "a", rings: [[30, 30, 50, 30, 50, 42, 30, 42]] };
    const estimate = search(mask, SIZE, SIZE, [sampleFootprint(footprint, [footprint], 5)]);
    expect(Math.abs(estimate.east - 3)).toBeLessThanOrEqual(0.25);
    expect(Math.abs(estimate.north - 4)).toBeLessThanOrEqual(0.25);
    expect(estimate.best).toBeGreaterThan(0.9);
    expect(estimate.onEdge).toBe(false);
  });

  it.each([[1.4, 0], [0.3, -0.7], [1.6, 0.4], [-1.5, 0.9]] as const)(
    "recovers a non-integer offset (%f, %f) from many buildings within 0.25 m",
    (east, north) => {
      const size = 300;
      const surface = new Float32Array(size * size);
      const footprints: Footprint[] = [];
      for (let k = 0; k < 36; k++) {
        const x = 25 + (k % 6) * 44 + ((k * 0.618) % 1);
        const y = 25 + Math.floor(k / 6) * 44 + ((k * 0.414) % 1);
        const w = 14 + ((k * 3.7) % 11);
        const h = 10 + ((k * 5.3) % 13);
        // The true roof is the footprint moved by (east, north); raster y grows southward.
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            const px = c + 0.5 - east;
            const py = r + 0.5 + north;
            if (px >= x && px < x + w && py >= y && py < y + h) surface[r * size + c] = 10;
          }
        }
        footprints.push({ id: String(k), rings: [[x, y, x + w, y, x + w, y + h, x, y + h]] });
      }
      const full = (data: Float32Array): RasterWindow => ({ ...window(data), cols: size, rows: size, top: size });
      const mask = elevatedMask(full(surface), full(new Float32Array(size * size)), 2.5);
      const estimate = search(mask, size, size, footprints.map((f) => sampleFootprint(f, footprints, 5)));
      expect(Math.abs(estimate.east - east)).toBeLessThanOrEqual(0.25);
      expect(Math.abs(estimate.north - north)).toBeLessThanOrEqual(0.25);
    },
    60_000,
  );
});
