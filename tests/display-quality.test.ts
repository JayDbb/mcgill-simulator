/** FEAT-106.3: quality presets gate post-processing. */
import { describe, expect, it } from "vitest";
import {
  qualityUsesPostProcess,
  type QualityPreset,
} from "../src/ui/displaySettings.ts";

describe("FEAT-106.3 quality post-process gate", () => {
  it("enables post-processing on Medium and High only", () => {
    const cases: Record<QualityPreset, boolean> = {
      low: false,
      medium: true,
      high: true,
    };
    for (const [quality, expected] of Object.entries(cases) as [QualityPreset, boolean][]) {
      expect(qualityUsesPostProcess(quality)).toBe(expected);
    }
  });
});
