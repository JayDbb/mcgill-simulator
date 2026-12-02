import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as ornament from "../src/render/landmarks/ornament.ts";

/**
 * No building carries the university's crest, arms, shield or logo. The only exception is the simplified flag
 * on the Arts Building pole, which is not a building ornament. See docs/art-direction.md.
 */
const DIR = "src/render/landmarks";
const NEUTRAL = ["balusters", "carvedPanel", "cornerTurret", "dentils", "outlineQuoins", "quoins"];

describe("landmark ornaments stay neutral", () => {
  it("exports only the neutral ornament builders", () => {
    expect(Object.keys(ornament).sort()).toEqual(NEUTRAL);
  });

  it("no landmark module defines or calls a crest, arms or shield builder", () => {
    const heraldic = /\b(crest|coatOfArms|arms|shield|heraldic|martlet)\w*\s*\(/i;
    for (const file of readdirSync(DIR).filter((f) => f.endsWith(".ts"))) {
      const code = readFileSync(`${DIR}/${file}`, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      expect(heraldic.test(code), file).toBe(false);
      expect(/\bfunction\s+(crest|shield|arms)\w*/i.test(code), file).toBe(false);
    }
  });
});
