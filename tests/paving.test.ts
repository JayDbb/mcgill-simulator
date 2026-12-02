/** Which unmapped ground beside a building is paved rather than lawn (see ground/paving.ts). */
import { describe, expect, it } from "vitest";
import { ENTRANCE_RADIUS, MAX_SLOPE, pavingOf, slopeAt } from "../src/render/layers/ground/paving.ts";
import { box, flatWorld } from "./helpers.ts";

describe("pavingOf", () => {
  it("paves a forecourt where a path ends at a building, and beside paths near it only", () => {
    const hall = box("way/1", 0, 0, 20, 20);
    const world = flatWorld([hall]);
    world.ways.push(
      { id: "way/10", kind: "path", points: new Float32Array([40, 10, 21, 10]) },
      { id: "way/11", kind: "path", points: new Float32Array([200, 200, 260, 200]) },
    );
    const { lines, discs } = pavingOf(world, hall.rings);
    expect(discs).toEqual([{ x: 21, z: 10, radius: ENTRANCE_RADIUS }]);
    expect(lines.length).toBe(1);
  });

  it("takes forecourts a landmark marks, and slopes are not plazas", () => {
    const world = flatWorld([box("way/1", 0, 0, 20, 20)]);
    expect(pavingOf(world, [], [[0, 0, 5, 0, 5, 5]]).polys.length).toBe(1);
    expect(slopeAt(world.terrain, 10, 10)).toBe(0);
    const hill = flatWorld([], (x) => x * 0.5);
    expect(slopeAt(hill.terrain, 10, 10)).toBeGreaterThan(MAX_SLOPE);
  });
});
