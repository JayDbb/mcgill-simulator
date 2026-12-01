/** FEAT-102.7: mapped walls, fences and railings become barrier runs with openings. */
import { describe, expect, it } from "vitest";
import { ORIGIN, toLocal } from "../src/core/coords.ts";
import type { Building, Way } from "../src/world/types.ts";
import { barriersFrom, DEFAULT_HEIGHT, OPENING, type WallElement } from "../tools/pipeline/barriers.ts";
import { box } from "./helpers.ts";

/** A point `x` metres east and `z` metres south of the origin, as the OSM geometry would give it. */
function at(x: number, z: number) {
  const metresPerDegree = 111_320;
  const lat = ORIGIN.lat - z / metresPerDegree;
  const lon = ORIGIN.lon + x / (metresPerDegree * Math.cos((ORIGIN.lat * Math.PI) / 180));
  return { lat, lon };
}
const line = (id: number, tags: Record<string, string>, points: [number, number][]): WallElement =>
  ({ type: "way", id, tags, geometry: points.map(([x, z]) => at(x, z)) });
const gate = (id: number, x: number, z: number, barrier = "gate"): WallElement =>
  ({ type: "node", id, tags: { barrier }, ...at(x, z) });
const way = (id: string, kind: Way["kind"], ...points: number[]): Way => ({ id, kind, points: Float32Array.from(points) });
const build = (elements: WallElement[], ways: Way[] = [], buildings: Building[] = []) => barriersFrom(elements, ways, buildings);
const length = (p: Float32Array): number => {
  let sum = 0;
  for (let i = 2; i < p.length; i += 2) sum += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
  return sum;
};

describe("barriers from OSM", () => {
  it("keeps a plain fence whole, with a default height recorded as a default", () => {
    const { barriers } = build([line(1, { barrier: "fence" }, [[0, 0], [20, 0]])]);
    expect(barriers).toHaveLength(1);
    expect(barriers[0]).toMatchObject({ id: "way/1#0", kind: "fence", heightSource: "default", height: DEFAULT_HEIGHT.fence });
    expect(length(barriers[0]!.points)).toBeCloseTo(20, 1);
  });

  it("takes the height from the tag, and falls back to the default for nonsense", () => {
    const { barriers } = build([
      line(1, { barrier: "retaining_wall", height: "2" }, [[0, 0], [10, 0]]),
      line(2, { barrier: "wall", height: "tall" }, [[0, 5], [10, 5]]),
      line(3, { barrier: "wall", height: "400" }, [[0, 9], [10, 9]]),
    ]);
    expect(barriers.map((b) => [b.kind, b.height, b.heightSource])).toEqual([
      ["retaining", 2, "tag"], ["wall", DEFAULT_HEIGHT.wall, "default"], ["wall", DEFAULT_HEIGHT.wall, "default"],
    ]);
  });

  it("calls a metal railing fence a railing and a guard rail one too", () => {
    const { barriers } = build([
      line(1, { barrier: "fence", fence_type: "railing" }, [[0, 0], [5, 0]]),
      line(2, { barrier: "guard_rail" }, [[0, 4], [5, 4]]),
    ]);
    expect(barriers.map((b) => b.kind)).toEqual(["railing", "railing"]);
  });

  it("leaves out underground walls and anything that is not a barrier", () => {
    const { barriers } = build([
      line(1, { barrier: "wall", layer: "-1" }, [[0, 0], [5, 0]]),
      line(2, { barrier: "hedge" }, [[0, 4], [5, 4]]),
      line(3, { natural: "cliff" }, [[0, 8], [5, 8]]),
    ]);
    expect(barriers).toEqual([]);
  });

  it("opens the wall where a path crosses it, wide enough for the player", () => {
    const { barriers } = build([line(1, { barrier: "wall" }, [[0, 0], [30, 0]])], [way("way/9", "path", 15, -10, 15, 10)]);
    expect(barriers).toHaveLength(2);
    const [a, b] = barriers.map((r) => r.points);
    const gap = b![0]! - a![a!.length - 2]!;
    expect(gap).toBeGreaterThanOrEqual(2 * OPENING.path - 0.01);
    expect(gap).toBeLessThan(2 * OPENING.path + 0.1);
    expect(barriers.map((r) => r.id)).toEqual(["way/1#0", "way/1#1"]);
  });

  it("opens it where steps cross, and for gates, entrances and lift gates", () => {
    const wall = line(1, { barrier: "wall" }, [[0, 0], [60, 0]]);
    const { barriers } = build([wall, gate(2, 20, 0), gate(3, 40, 0.3, "lift_gate")], [way("way/9", "steps", 50, -10, 50, 10)]);
    expect(barriers).toHaveLength(4);
    for (const x of [20, 40, 50]) {
      expect(barriers.some((r) => r.points.some((v, i) => i % 2 === 0 && Math.abs(v - x) < 1))).toBe(false);
    }
  });

  it("opens it along a gate that is itself a line", () => {
    const { barriers } = build([
      line(1, { barrier: "fence" }, [[0, 0], [40, 0]]),
      line(2, { barrier: "gate" }, [[18, 0], [22, 0]]),
    ]);
    expect(barriers).toHaveLength(2);
    expect(barriers[0]!.points.at(-2)).toBeLessThan(18);
    expect(barriers[1]!.points[0]).toBeGreaterThan(22);
  });

  it("drops the part inside a building and any sliver left", () => {
    const { barriers } = build([line(1, { barrier: "wall" }, [[-10, 0], [30, 0]])], [], [box("b", 0, -5, 20, 5)]);
    expect(barriers).toHaveLength(2);
    expect(barriers[0]!.points.at(-2)).toBeLessThan(0.1);
    expect(barriers[1]!.points[0]).toBeGreaterThan(19.9);
  });

  it("puts rails along both sides of steps tagged handrail=yes, outside the treads, and one side for left", () => {
    const steps = (id: number, handrail: string): WallElement =>
      line(id, { highway: "steps", handrail }, [[0, 0], [10, 0]]);
    const ways = [way("way/5", "steps", 0, 0, 10, 0), way("way/6", "steps", 0, 20, 10, 20)];
    const both = build([steps(5, "yes")], ways).barriers;
    expect(both).toHaveLength(2);
    expect(both.every((b) => b.kind === "railing")).toBe(true);
    const sides = both.map((b) => b.points[1]!).sort((a, b) => a - b);
    expect(sides[0]).toBeCloseTo(-1.3, 4);
    expect(sides[1]).toBeCloseTo(1.3, 4);
    const left = build([line(6, { highway: "steps", handrail: "left" }, [[0, 20], [10, 20]])], ways).barriers;
    expect(left).toHaveLength(1);
    // Facing east, left is north, which is -z.
    expect(left[0]!.points[1]).toBeCloseTo(toLocal(at(0, 20)).z - 1.3, 2);
    expect(build([steps(5, "no")], ways).barriers).toEqual([]);
    expect(build([steps(7, "yes")], ways).barriers).toEqual([]);
  });

  it("rounds to a millimetre and is deterministic", () => {
    const elements = [line(1, { barrier: "wall" }, [[0.123456, 0.654321], [20.111111, 3.333333]])];
    const one = build(elements).barriers;
    expect(build(elements).barriers).toEqual(one);
    for (const v of one[0]!.points) expect(Math.abs(v * 1000 - Math.round(v * 1000))).toBeLessThan(2e-3);
  });

  it("reports what it counted", () => {
    const { report } = build([line(1, { barrier: "wall" }, [[0, 0], [30, 0]]), line(2, { barrier: "fence" }, [[0, 9], [10, 9]])],
      [way("way/9", "path", 15, -10, 15, 10)]);
    expect(report.sourceLines).toBe(2);
    expect(report.runs).toBe(3);
  });
});
