/** PERF-506: the steep-ground clearing of the paving mask reads back only the tiles that hold paint. */
import { describe, expect, it } from "vitest";
import { FORECOURT_MARGIN, MASK_TILE, paintedTiles, type Paving } from "../src/render/layers/ground/paving.ts";

const TEXEL = 0.5;
const BAND = 48;
const [W, H] = [4000, 3000];

/** Seeded numbers, so a failure repeats. */
function random(seed: number): () => number {
  let s = seed;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

const flagged = (tiles: Map<number, Uint8Array>, x: number, z: number): boolean => {
  const col = Math.floor(x / TEXEL);
  const row = Math.floor(z / TEXEL);
  return col < 0 || row < 0 || col >= W || row >= H || tiles.get(Math.floor(row / BAND))?.[Math.floor(col / MASK_TILE)] === 1;
};

describe("paintedTiles", () => {
  it("flags every tile a stroke, disc or filled ring can paint", () => {
    const rand = random(7);
    const paving: Paving = { lines: [], discs: [], polys: [] };
    for (let i = 0; i < 40; i++) {
      const ax = rand() * 1900;
      const az = rand() * 1400;
      paving.lines.push({ points: [ax, az, ax + (rand() - 0.5) * 300, az + (rand() - 0.5) * 300, ax + rand() * 40, az + rand() * 40], width: 1 + rand() * 12 });
      paving.discs.push({ x: rand() * 1900, z: rand() * 1400, radius: 2 + rand() * 12 });
      const [cx, cz] = [rand() * 1900, rand() * 1400];
      paving.polys.push([cx, cz, cx + 20 + rand() * 60, cz + rand() * 10, cx + 30, cz + 50 + rand() * 30]);
    }
    const tiles = paintedTiles(paving, 0, 0, TEXEL, W, H, BAND);
    for (const line of paving.lines) {
      for (let k = 0; k + 3 < line.points.length; k += 2) {
        for (let t = 0; t <= 1; t += 0.01) {
          const x = line.points[k]! + (line.points[k + 2]! - line.points[k]!) * t;
          const z = line.points[k + 1]! + (line.points[k + 3]! - line.points[k + 1]!) * t;
          for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            expect(flagged(tiles, x + dx * line.width / 2, z + dz * line.width / 2)).toBe(true);
          }
        }
      }
    }
    for (const disc of paving.discs) {
      for (let a = 0; a < 6.3; a += 0.1) expect(flagged(tiles, disc.x + Math.cos(a) * disc.radius, disc.z + Math.sin(a) * disc.radius)).toBe(true);
    }
    for (const poly of paving.polys) {
      for (let i = 0; i < poly.length; i += 2) {
        expect(flagged(tiles, poly[i]! - FORECOURT_MARGIN, poly[i + 1]! - FORECOURT_MARGIN)).toBe(true);
        expect(flagged(tiles, poly[i]! + FORECOURT_MARGIN, poly[i + 1]! + FORECOURT_MARGIN)).toBe(true);
      }
    }
  });

  it("leaves most of an empty mask unread", () => {
    const tiles = paintedTiles({ lines: [{ points: [100, 100, 130, 100], width: 3 }], discs: [], polys: [] }, 0, 0, TEXEL, W, H, BAND);
    const read = [...tiles.values()].reduce((sum, flags) => sum + flags.reduce((a, b) => a + b, 0), 0);
    expect(read).toBeGreaterThan(0);
    expect(read).toBeLessThan(6);
  });
});
