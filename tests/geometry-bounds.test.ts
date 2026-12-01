import { describe, expect, it } from "vitest";
import { pointInRings, pointInRingsBounded } from "../src/core/geometry2d.ts";

describe("pointInRingsBounded", () => {
  const square = new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]);
  const hole = new Float32Array([4, 4, 6, 4, 6, 6, 4, 6]);
  const l = new Float32Array([0, 0, 20, 0, 20, 5, 5, 5, 5, 20, 0, 20]);

  it("answers as pointInRings does, inside, outside, in holes and in concave shapes", () => {
    let seed = 7;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const rings of [[square], [square, hole], [l]]) {
      for (let i = 0; i < 2000; i++) {
        const x = random() * 40 - 10;
        const z = random() * 40 - 10;
        expect(pointInRingsBounded(x, z, rings)).toBe(pointInRings(x, z, rings));
      }
    }
  });

  it("skips the ring walk for a point outside the bounds", () => {
    let reads = 0;
    const counting = new Proxy([0, 0, 10, 0, 10, 10, 0, 10], {
      get: (target, key, receiver) => {
        if (typeof key === "string" && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key, receiver);
      },
    });
    const rings = [counting];
    pointInRingsBounded(5, 5, rings);
    const afterBuild = reads;
    pointInRingsBounded(50, 50, rings);
    pointInRingsBounded(60, -3, rings);
    expect(reads).toBe(afterBuild);
  });
});
