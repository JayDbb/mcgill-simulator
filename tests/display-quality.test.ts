/** FEAT-106.3 / FEAT-106.4: quality presets, Auto, pixel budgets, shadow cadence. */
import { describe, expect, it } from "vitest";
import {
  pixelRatioForQuality,
  qualityProfile,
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

describe("PERF-501.3 quality profiles", () => {
  const levels: QualityLevel[] = ["low", "medium", "high"];

  it("keeps High exactly as the game always looked", () => {
    expect(qualityProfile("high")).toEqual({
      shadows: true, shadowCadence: 1, maxLines: 480, samples: 4, drawDistance: 1, detailDistance: 420,
      propReach: 1, snowShare: 1,
    });
  });

  it("only ever reduces cost from High to Medium to Low", () => {
    const [low, medium, high] = levels.map((level) => qualityProfile(level));
    for (const key of ["maxLines", "samples", "drawDistance", "detailDistance", "propReach", "snowShare"] as const) {
      expect(low![key]).toBeLessThanOrEqual(medium![key]);
      expect(medium![key]).toBeLessThanOrEqual(high![key]);
    }
    expect(low!.shadowCadence).toBeGreaterThanOrEqual(medium!.shadowCadence);
    expect(medium!.shadowCadence).toBeGreaterThanOrEqual(high!.shadowCadence);
  });

  it("makes Medium multisample less than High, which an integrated GPU pays for (PERF-501.3)", () => {
    expect(qualityProfile("medium").samples).toBe(2);
    expect(qualityProfile("medium").samples).toBeLessThan(qualityProfile("high").samples);
  });

  it("makes Low cut the sun shadows, the pixel count, the far view, the props and the snow", () => {
    const low = qualityProfile("low");
    expect(low.shadows).toBe(false);
    expect(low.maxLines).toBeLessThan(qualityProfile("high").maxLines);
    expect(low.drawDistance).toBeLessThan(1);
    expect(low.propReach).toBeLessThan(1);
    expect(low.snowShare).toBeLessThan(1);
  });

  it("keeps the shadow cadence function and the profile in step", () => {
    for (const level of levels) expect(qualityProfile(level).shadowCadence).toBe(shadowCadenceForQuality(level));
  });
});
