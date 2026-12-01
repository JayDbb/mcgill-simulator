/** FEAT-105.6: named area lookup for banners. */
import { describe, expect, it } from "vitest";
import { areasAt } from "../src/ui/areas.ts";
import { flatWorld } from "./helpers.ts";

describe("FEAT-105.6 area banners", () => {
  it("returns named areas containing the point", () => {
    const world = flatWorld();
    world.areas.push({
      id: "way/field",
      name: "Lower Field",
      kind: "green",
      rings: [new Float32Array([-20, -20, 20, -20, 20, 20, -20, 20])],
    });
    world.areas.push({
      id: "way/anon",
      kind: "pitch",
      rings: [new Float32Array([-5, -5, 5, -5, 5, 5, -5, 5])],
    });
    expect(areasAt(world, 0, 0).map((a) => a.name)).toEqual(["Lower Field"]);
    expect(areasAt(world, 50, 50)).toEqual([]);
  });
});
