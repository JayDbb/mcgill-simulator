/** PERF-101.2: load-stage performance marks. */
import { describe, expect, it } from "vitest";
import { startStage, stageDurations, type Stage } from "../src/core/perf.ts";

const MVP_STAGES: Stage[] = ["fetch", "decode", "terrain", "buildings", "first-frame"];

describe("PERF-101.2 load stages", () => {
  it("records Performance measures for every MVP load stage", () => {
    for (const stage of MVP_STAGES) {
      const end = startStage(stage);
      end();
    }
    const durations = stageDurations();
    for (const stage of MVP_STAGES) {
      expect(durations[stage]).toBeTypeOf("number");
      expect(durations[stage]!).toBeGreaterThanOrEqual(0);
    }
  });
});
