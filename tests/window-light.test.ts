import { describe, expect, it } from "vitest";
import { windowLightFor } from "../src/render/windowLight.ts";

describe("window glow follows the light level", () => {
  it("is near zero on a clear day and full at dusk and night", () => {
    expect(windowLightFor("day", "clear")).toBeLessThan(0.1);
    expect(windowLightFor("dusk", "clear")).toBe(1);
    expect(windowLightFor("night", "rain")).toBe(1);
  });

  it("rises under cloud by day, but stays below dusk", () => {
    expect(windowLightFor("day", "overcast")).toBeGreaterThan(windowLightFor("day", "clear"));
    expect(windowLightFor("day", "rain")).toBeLessThan(1);
  });
});
