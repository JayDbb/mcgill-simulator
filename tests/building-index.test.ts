import { describe, expect, it } from "vitest";
import { pointInRings } from "../src/core/geometry2d.ts";
import { BuildingIndex } from "../src/render/layers/ground/lookup.ts";
import type { Building } from "../src/world/types.ts";

const solid = (id: string, ...rings: number[][]): Building =>
  ({ id, height: 5, heightSource: "default", solid: true, rings: rings.map((r) => Float32Array.from(r)) });

/** A small deterministic generator, so a failure names the same point every time. */
function random(seed: number): () => number {
  let s = seed;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

describe("BuildingIndex.inside (PERF-505 fine-cell shortcut)", () => {
  const buildings = [
    solid("block", [0, 0, 40, 0, 40, 30, 0, 30]),
    // A courtyard: the hole is outside, the walls round it inside.
    solid("court", [60, 0, 100, 0, 100, 40, 60, 40], [70, 10, 90, 10, 90, 30, 70, 30]),
    // Concave, with a diagonal wall.
    solid("ell", [0, 60, 30, 60, 30, 70, 10, 70, 10, 90, 0, 90], [40, 60, 55, 75, 40, 90]),
    solid("thin", [120, 0, 120.4, 0, 120.4, 50, 120, 50]),
    { ...solid("open", [200, 0, 220, 0, 220, 20, 200, 20]), solid: false },
  ];
  const index = new BuildingIndex(buildings);
  const truth = (x: number, z: number): boolean =>
    buildings.some((b) => b.solid && pointInRings(x, z, b.rings));

  it("answers exactly as the point-in-ring test does, over a dense scatter", () => {
    const next = random(7);
    for (let n = 0; n < 60_000; n++) {
      const x = next() * 240 - 10, z = next() * 110 - 5;
      expect(index.inside(x, z), `${x}, ${z}`).toBe(truth(x, z));
    }
  });

  it("answers exactly on and beside the walls, and at the cell corners", () => {
    const next = random(11);
    for (const b of buildings) {
      for (const ring of b.rings) {
        for (let i = 0; i < ring.length; i += 2) {
          const j = (i + 2) % ring.length;
          for (let t = 0; t <= 1; t += 0.05) {
            const x = ring[i]! + (ring[j]! - ring[i]!) * t, z = ring[i + 1]! + (ring[j + 1]! - ring[i + 1]!) * t;
            for (const d of [0, 1e-7, -1e-7, 0.01, -0.01, 0.3, -0.3, 1, -1]) {
              expect(index.inside(x + d, z), `${x + d}, ${z}`).toBe(truth(x + d, z));
              expect(index.inside(x, z + d * next()), `${x}, ${z}`).toBe(truth(x, z + d * next()));
            }
          }
        }
      }
    }
    for (let x = -2; x <= 230; x++) for (let z = -2; z <= 95; z++) expect(index.inside(x, z), `${x}, ${z}`).toBe(truth(x, z));
  });

  it("does not count a footprint that is not solid", () => {
    expect(index.inside(210, 10)).toBe(false);
  });
});
