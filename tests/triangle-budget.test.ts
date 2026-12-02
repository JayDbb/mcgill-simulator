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
const LANDMARK_SET_CEILING = 236_000;
/**
 * The whole scene at each fixed pose: the buildings mesh counted now (cells drawn, exact) plus the rest
 * of the scene as drawn in headless Chrome by `SCENE=1 npm run landmarks:tris` (tests/golden/scene-triangles.json).
 */
const SCENE_CEILING: Record<string, number> = {
  vista: 1_695_000, gates: 1_835_000, path: 1_420_000, mountain: 1_615_000, downtown: 1_190_000,
};

/** What to try, in order of how much it usually saves, shown with every failure. */
const TRY = [
  "Reductions to try (docs/performance-budgets.md):",
  "  1. Faces nobody sees: undersides on the ground, faces against a wall or inside another prism (kit.prism/slab already cull these; check you build solids with kit.prism/box/slab, not loose quads).",
  "  2. One panel instead of many: dentil teeth, balusters, mullions and window frames below 0.2 m read as texture at 427x240; widen the step or draw one quad.",
  "  3. Window surrounds (kit.window default) on facades seen only from afar: pass surround: null.",
  "  4. Cap repeated bays to what reads: a 40-bay run needs the bays near doors and corners, not all of them.",
  "  5. If the building is a backdrop, move it to a lower tier by prominence, not by count; if it truly is a destination, say so in HERO/MEDIUM in tools/landmark-budget.ts with the reason.",
  "Run `npm run landmarks:tris` for the table. Do not raise a ceiling to pass.",
].join("\n");

let measure: Measure;
beforeAll(async () => {
  measure = measureLandmarks(await loadRealWorld());
}, 120_000);

describe("landmark triangle budget", () => {
  it("keeps every landmark under the ceiling of its tier", () => {
    const over = measure.rows
      .filter((r) => r.triangles > ceilingOf(r.name))
      .map((r) => `${r.name} (${r.tier}): ${r.triangles} triangles, ceiling ${ceilingOf(r.name)}, over by ${r.triangles - ceilingOf(r.name)}`);
    expect(over, `landmarks over their ceiling:\n${over.join("\n")}\n${TRY}`).toEqual([]);
  });

  it("keeps all landmarks together under the set ceiling", () => {
    const biggest = [...measure.rows].sort((a, b) => b.triangles - a.triangles).slice(0, 5)
      .map((r) => `${r.name} ${r.triangles}`).join(", ");
    expect(measure.total, `landmarks total ${measure.total}, ceiling ${LANDMARK_SET_CEILING}; biggest: ${biggest}\n${TRY}`)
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
    expect(over, `poses over the scene ceiling:\n${over.join("\n")}\n${TRY}`).toEqual([]);
  });

  it("adds no draw calls: every landmark is part of the one buildings mesh", () => {
    expect(measure.rows.filter((r) => r.addedDraws > 0).map((r) => `${r.name}: ${r.addedDraws}`)).toEqual([]);
  });
});
