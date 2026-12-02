/** FEAT-215.11: Rue McTavish corridor uses stone pavers, not asphalt. */
import { describe, expect, it } from "vitest";
import { ribbonOf } from "../src/render/layers/ground/ways.ts";

describe("FEAT-215.11 McTavish paving", () => {
  it("forces known McTavish pedestrian segments to pavers", () => {
    for (const id of ["way/19912779", "way/34227404", "way/34227405"]) {
      const ribbon = ribbonOf({ id, kind: "path", points: new Float32Array([0, 0, 0, -40]) });
      expect(ribbon.surface).toBe("pavers");
      expect(ribbon.halfWidth).toBeGreaterThanOrEqual(3.5);
    }
  });
});
