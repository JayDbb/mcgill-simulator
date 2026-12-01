/** FEAT-106.3 / FEAT-106.4: quality presets, Auto, pixel budgets, shadow cadence. */
import { describe, expect, it } from "vitest";
import {
  pixelRatioForQuality,
  qualityUsesPostProcess,
  resolveQuality,
  shadowCadenceForQuality,
  type QualityLevel,
} from "../src/ui/displaySettings.ts";

describe("FEAT-106.3 quality post-process gate", () => {
  it("enables post-processing on Medium and High only", () => {
    const cases: Record<QualityLevel, boolean> = {
      low: false,
      medium: true,
      high: true,
    };
    for (const [quality, expected] of Object.entries(cases) as [QualityLevel, boolean][]) {
      expect(qualityUsesPostProcess(quality)).toBe(expected);
    }
  });
});

describe("FEAT-106.4 Auto selection and budgets", () => {
  it("resolves Auto from device memory and cores", () => {
    expect(resolveQuality("auto", { deviceMemory: 4, hardwareConcurrency: 8 })).toBe("low");
    expect(resolveQuality("auto", { deviceMemory: 8, hardwareConcurrency: 4 })).toBe("low");
    expect(resolveQuality("auto", { deviceMemory: 8, hardwareConcurrency: 8 })).toBe("high");
    expect(resolveQuality("auto", { deviceMemory: 6, hardwareConcurrency: 6 })).toBe("medium");
    expect(resolveQuality("high", { deviceMemory: 2, hardwareConcurrency: 2 })).toBe("high");
  });

  it("caps pixel ratio and slows shadow cadence on Low", () => {
    expect(pixelRatioForQuality("low", 3)).toBe(1);
    expect(pixelRatioForQuality("medium", 3)).toBe(1.5);
    expect(pixelRatioForQuality("high", 3)).toBe(2);
    expect(shadowCadenceForQuality("low")).toBe(4);
    expect(shadowCadenceForQuality("medium")).toBe(2);
    expect(shadowCadenceForQuality("high")).toBe(1);
  });
});
