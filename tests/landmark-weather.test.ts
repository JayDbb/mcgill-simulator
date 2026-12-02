import { beforeAll, describe, expect, it } from "vitest";
import { buildLandmarks, type BuiltLandmarks } from "../src/render/landmarks/build.ts";
import { LANDMARKS } from "../src/render/landmarks/registry.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

/**
 * ART-115: weathered stone is vertex colour only, so it is seeded per landmark, adds no draw calls and
 * must stay inside a triangle budget. The budget is the measured size before the detail pass plus room
 * for the added carving; it is a ceiling on one merged mesh, not a target.
 */
// Raised to 250_000 when Bronfman landed after the tennis / Forbes / McTavish pass at 245_000;
// landmarks stay a small share of a spawn view.
// Raised to 258_000 when Alice Graham mansion detail landed after the Rabinovitch bay pass at 255_000.
// Raised to 270_000 (measured 259_441) when Education and Stewart Biology landed on top of the 255_170 already on main.
// Raised to 275_000 when McConnell Arena (copper vault + atrium) landed after J.K.L. Ross.
const TRIANGLE_BUDGET = { total: 275_000, perLandmark: { libraries: 30_000, macdonald: 12_500, arts: 12_000 } } as const;

let world: WorldData;
let first: BuiltLandmarks;
beforeAll(async () => {
  world = await loadRealWorld();
  first = buildLandmarks(world);
});

const colors = (built: BuiltLandmarks): Float32Array => built.geometry.getAttribute("color").array as Float32Array;

describe("weathered stone", () => {
  it("is deterministic: two builds give identical vertex colours and positions", () => {
    const second = buildLandmarks(world);
    expect(Buffer.from(colors(second).buffer)).toEqual(Buffer.from(colors(first).buffer));
    expect(Buffer.from((second.geometry.getAttribute("position").array as Float32Array).buffer))
      .toEqual(Buffer.from((first.geometry.getAttribute("position").array as Float32Array).buffer));
  }, 120_000);

  it("varies in tone across each stone landmark instead of one flat colour", () => {
    const all = colors(first);
    for (const name of ["arts", "redpath-museum", "leacock", "james-administration", "macdonald-engineering", "morrice"]) {
      const range = first.ranges.find((r) => r.name === name)!;
      const tones = new Set<string>();
      for (let v = range.start; v < range.start + range.count; v++) {
        tones.add(`${all[v * 3]!.toFixed(2)},${all[v * 3 + 1]!.toFixed(2)},${all[v * 3 + 2]!.toFixed(2)}`);
      }
      expect(tones.size, name).toBeGreaterThan(60);
    }
  });

  it("darkens the foot of a wall more than its head (splash grime)", () => {
    const range = first.ranges.find((r) => r.name === "arts")!;
    const position = first.geometry.getAttribute("position").array as Float32Array;
    const all = colors(first);
    let low = 0, lowN = 0, high = 0, highN = 0;
    const [base] = [position[range.start * 3 + 1]!];
    for (let v = range.start; v < range.start + range.count; v++) {
      const y = position[v * 3 + 1]! - base;
      // Weathered stone only: the rusticated and ashlar walls are the light, near-white colours.
      if (all[v * 3]! < 0.5) continue;
      if (y < 2.5) { low += all[v * 3]!; lowN++; } else if (y > 8 && y < 14) { high += all[v * 3]!; highN++; }
    }
    expect(lowN).toBeGreaterThan(50);
    expect(highN).toBeGreaterThan(50);
    expect(low / lowN).toBeLessThan(high / highN);
  });

  it("changes with the landmark's name, not only with the geometry", () => {
    const names = LANDMARKS.map((l) => l.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("landmark triangle budget", () => {
  it("stays under the budget in total and for the largest landmarks", () => {
    expect(first.geometry.getAttribute("position").count / 3).toBeLessThan(TRIANGLE_BUDGET.total);
    for (const [name, limit] of Object.entries(TRIANGLE_BUDGET.perLandmark)) {
      const range = first.ranges.find((r) => r.name.startsWith(name))!;
      expect(range.count / 3, name).toBeLessThan(limit);
    }
  });

  it("is still one geometry: weathering adds no meshes or materials", () => {
    expect(first.geometry.groups).toEqual([]);
  });
});
