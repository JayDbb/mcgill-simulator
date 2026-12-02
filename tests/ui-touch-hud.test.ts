/** FEAT-206.3: mobile minimap sizes and safe-area touch layout tokens. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../src/ui/style.css", import.meta.url), "utf8");

describe("FEAT-206.3 mobile HUD", () => {
  it("scales the minimap to SPEC mobile sizes under touch-hud", () => {
    expect(css).toMatch(/body\.touch-hud \{[^}]*--touch-minimap:\s*132px/);
    expect(css).toMatch(/@media \(max-width: 420px\)[\s\S]*?--touch-minimap:\s*108px/);
    expect(css).toMatch(/body\.touch-hud #minimap \{[^}]*width:\s*var\(--touch-minimap\)/);
  });

  it("anchors touch controls with safe-area edges", () => {
    expect(css).toMatch(/\.touch-stick[\s\S]*?var\(--edge-left\)/);
    expect(css).toMatch(/#touch-dock[\s\S]*?var\(--edge-right\)/);
    expect(css).toMatch(/--touch-bike-bottom: calc\(var\(--edge-bottom\)/);
  });
});
