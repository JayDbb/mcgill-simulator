/**
 * TEST-101.1: prove the unit suites covering terrain edges, coordinates,
 * bindings, and movement states are present and importable.
 */
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const required = [
  "tests/coords.test.ts",
  "tests/ground.test.ts",
  "tests/ui-bindings.test.ts",
  "tests/player-movement.test.ts",
  "tests/physics.test.ts",
] as const;

describe("TEST-101.1 unit coverage inventory", () => {
  it("keeps the required unit test files on disk", () => {
    for (const path of required) {
      expect(existsSync(path), path).toBe(true);
    }
  });

  it("loads coordinate, binding and movement modules used by those suites", async () => {
    const coords = await import("../src/core/coords.ts");
    const input = await import("../src/player/input.ts");
    const player = await import("../src/player/controller.ts");
    expect(coords.ORIGIN.lat).toBeTypeOf("number");
    expect(input.DEFAULT_BINDINGS.jump).toContain("Space");
    expect(typeof player.stepPlayer).toBe("function");
  });
});
