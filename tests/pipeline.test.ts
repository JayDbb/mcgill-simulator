import { describe, expect, it } from "vitest";
import { ringSelfIntersects } from "../src/core/geometry2d.ts";
import { heightOf, normalize, stitchRings, type OsmElement } from "../tools/pipeline/normalize.ts";

const p = (lat: number, lon: number) => ({ lat: 45.5 + lat / 1000, lon: -73.57 + lon / 1000 });
const square = [p(0, 0), p(0, 1), p(1, 1), p(1, 0), p(0, 0)];
const way = (id: number, tags: Record<string, string>, geometry = square): OsmElement => ({ type: "way", id, tags, geometry });

describe("OSM normalization", () => {
  it("stitches split multipolygon members, including reversed ones", () => {
    const rings = stitchRings([[p(0, 0), p(0, 1)], [p(1, 1), p(0, 1)], [p(1, 1), p(1, 0), p(0, 0)]]);
    expect(rings).toHaveLength(1);
    expect(rings![0]).toHaveLength(5);
    expect(stitchRings([[p(0, 0), p(0, 1)]])).toBeNull();
  });

  it("derives heights from tags, then levels, then a default", () => {
    expect(heightOf({ height: "7 m" })).toEqual({ height: 7, source: "height-tag" });
    expect(heightOf({ "building:levels": "4" })).toEqual({ height: 14, source: "levels-tag" });
    expect(heightOf({ height: "tall" })).toEqual({ height: 10, source: "default" });
  });

  it("excludes underground, roof-only and indoor features and applies overrides", () => {
    const { buildings, ways, report } = normalize(
      [
        way(1, { building: "yes" }),
        way(2, { building: "yes", location: "underground" }),
        way(3, { building: "roof" }),
        way(4, { building: "yes" }, square.slice(0, 3)),
        way(5, { highway: "corridor" }),
        way(6, { highway: "steps" }),
        way(7, { highway: "footway", tunnel: "yes" }),
      ],
      { "way/1": { solid: false, reason: "test" } },
    );
    expect(buildings.map((b) => [b.id, b.solid, b.rings[0]!.length / 2])).toEqual([["way/1", false, 4]]);
    expect(ways.map((w) => [w.id, w.kind])).toEqual([["way/6", "steps"]]);
    expect(report.brokenRings).toEqual(["way/4"]);
    expect(Object.values(report.excluded).reduce((a, b) => a + b)).toBe(4);
  });

  it("detects self-intersecting rings", () => {
    expect(ringSelfIntersects([0, 0, 2, 2, 2, 0, 0, 2])).toBe(true);
    expect(ringSelfIntersects([0, 0, 2, 0, 2, 2, 0, 2])).toBe(false);
  });
});
