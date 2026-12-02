import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { POSES } from "../src/render/poses.ts";
import { ceilingOf, measureLandmarks, type Measure } from "../tools/landmark-budget.ts";
import { loadRealWorld } from "./helpers.ts";

/**
 * PERF-503: triangle ceilings for the hand-built landmarks. The Intel integrated GPU is bound by
 * triangles (the facade mesh is about half its frame time, landmarks two thirds of that mesh), so
 * fidelity may grow only inside these numbers. The reasons, the tiers and how to stay inside are in
 * `docs/performance-budgets.md`; the table comes from `npm run landmarks:tris`.
 *
 * Ceilings are set just above the measured values after the PERF-503 reductions. Raise one only with
 * a measurement and a reason in the docs, never to make a failing run pass (AGENT.md: no faking).
 */
/** All landmarks together. */
const LANDMARK_SET_CEILING = 262_000;
/**
 * The whole scene at each fixed pose: the buildings mesh counted now (cells drawn, exact) plus the rest
 * of the scene as drawn in headless Chrome by `SCENE=1 npm run landmarks:tris` (tests/golden/scene-triangles.json).
 */
const SCENE_CEILING: Record<string, number> = {
  vista: 1_735_000, gates: 1_880_000, path: 1_460_000, mountain: 1_660_000, downtown: 1_225_000,
};

let measure: Measure;
beforeAll(async () => {
  measure = measureLandmarks(await loadRealWorld());
}, 120_000);

describe("landmark triangle budget", () => {
  it("keeps every landmark under the ceiling of its tier", () => {
    const over = measure.rows
      .filter((r) => r.triangles > ceilingOf(r.name))
      .map((r) => `${r.name} (${r.tier}): ${r.triangles} triangles, ceiling ${ceilingOf(r.name)}, over by ${r.triangles - ceilingOf(r.name)}`);
    expect(over, `landmarks over their ceiling:\n${over.join("\n")}`).toEqual([]);
  });

  it("keeps all landmarks together under the set ceiling", () => {
    const biggest = [...measure.rows].sort((a, b) => b.triangles - a.triangles).slice(0, 5)
      .map((r) => `${r.name} ${r.triangles}`).join(", ");
    expect(measure.total, `landmarks total ${measure.total}, ceiling ${LANDMARK_SET_CEILING}; biggest: ${biggest}`)
      .toBeLessThanOrEqual(LANDMARK_SET_CEILING);
  });

  it("keeps the whole scene under its ceiling at the five fixed poses", () => {
    const recorded = JSON.parse(readFileSync("tests/golden/scene-triangles.json", "utf8")) as
      Record<string, { triangles: number; buildings: number }>;
    const over: string[] = [];
    for (const pose of Object.keys(POSES)) {
      // The rest of the scene (ground, trees, props) as recorded; the buildings mesh as built now.
      const scene = recorded[pose]!.triangles - recorded[pose]!.buildings + measure.poses[pose]!.buildings;
      if (scene > SCENE_CEILING[pose]!) over.push(`${pose}: ${scene} triangles, ceiling ${SCENE_CEILING[pose]}, over by ${scene - SCENE_CEILING[pose]!}`);
    }
    expect(over, `poses over the scene ceiling:\n${over.join("\n")}`).toEqual([]);
  });

  it("adds no draw calls: every landmark is part of the one buildings mesh", () => {
    expect(measure.rows.filter((r) => r.addedDraws > 0).map((r) => `${r.name}: ${r.addedDraws}`)).toEqual([]);
  });
});
