/** FEAT-105.4: map place name lookup. */
import { describe, expect, it } from "vitest";
import { placeNameAt } from "../src/ui/placeLookup.ts";
import { flatWorld } from "./helpers.ts";

describe("FEAT-105.4 place lookup", () => {
  it("returns a building name when the point is inside a named footprint", () => {
    const world = flatWorld();
    world.buildings.push({
      id: "way/test",
      name: "Arts Building",
      height: 10,
      heightSource: "default",
      solid: true,
      rings: [new Float32Array([-10, -10, 10, -10, 10, 10, -10, 10])],
    });
    expect(placeNameAt(world, 0, 0)).toBe("Arts Building");
    expect(placeNameAt(world, 50, 50)).toBeNull();
  });

  it("ignores unnamed buildings and returns area names", () => {
    const world = flatWorld();
    world.buildings.push({
      id: "way/99",
      height: 8,
      heightSource: "default",
      solid: true,
      rings: [new Float32Array([0, 0, 4, 0, 4, 4, 0, 4])],
    });
    expect(placeNameAt(world, 1, 1)).toBeNull();
    world.areas.push({
      id: "way/green",
      name: "Lower Field",
      kind: "green",
      rings: [new Float32Array([-5, -5, 5, -5, 5, 5, -5, 5])],
    });
    expect(placeNameAt(world, 0, 0)).toBe("Lower Field");
  });
});
