/** FEAT-105.3 / UX-102.2: full map zoom range and keyboard helpers. */
import { describe, expect, it } from "vitest";
import { FullMap } from "../src/ui/fullMap.ts";

describe("FEAT-105.3 full map", () => {
  it("clamps zoom to the SPEC 1×–8× range", () => {
    expect(FullMap.clampZoom(0.2)).toBe(1);
    expect(FullMap.clampZoom(3)).toBe(3);
    expect(FullMap.clampZoom(12)).toBe(8);
  });

  it("keeps keyboard zoom steps inside the same clamp", () => {
    expect(FullMap.clampZoom(8 * 1.15)).toBe(8);
    expect(FullMap.clampZoom(1 / 1.15)).toBe(1);
  });
});
